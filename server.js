/**
 * ==========================================================================
 * FILE: server.js
 * Backend Node.js + Express kết nối trực tiếp Cơ sở dữ liệu PostgreSQL (pg)
 * Đã nâng cấp bảo mật:
 *  - Chặn truy cập tĩnh tới mã nguồn Backend, SQL, .env, package.json
 *  - Băm mật khẩu bằng scrypt + salt (không lưu plaintext)
 *  - Xác thực phiên & phân quyền qua JWT (HMAC-SHA256 Bearer Token)
 *  - Tính giá, mã giảm giá, VAT 8% & kiểm tra/hoàn tồn kho hoàn toàn phía Server
 * ==========================================================================
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { Pool } = require('pg');
const createChatbotRouter = require('./chatbot-router');
const {
  hashPassword,
  verifyPassword,
  isHashedPassword,
  signAuthToken,
  verifyAuthToken,
  extractBearerToken,
  generateOrderCode,
  generateLicenseKey
} = require('./auth-security');

const PORT = process.env.PORT || 3000;
const VAT_RATE = 0.08; // Thống nhất Thuế GTGT 8% trên toàn hệ thống

const BLOCKED_STATIC_PATHS = new Set([
  '/server.js',
  '/auth-security.js',
  '/chatbot-router.js',
  '/database.sql',
  '/package.json',
  '/package-lock.json',
  '/readme.md',
  '/chay_web.bat',
  '/api/index.js',
  '/vercel.json'
]);

function isBlockedStaticRequest(reqPath) {
  let decoded = String(reqPath || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch (e) {
    return true;
  }
  const lower = decoded.toLowerCase();
  if (BLOCKED_STATIC_PATHS.has(lower)) return true;
  if (lower.startsWith('/.env') || lower.includes('/.git') || lower.startsWith('/node_modules') || lower.startsWith('/tests')) {
    return true;
  }
  if (/\.(sql|bat|env|bak|log)$/i.test(lower)) return true;
  return false;
}

function validateRegisterInput({ username, pass, fullName, phone, email }) {
  const cleanUser = String(username || '').trim();
  const cleanName = String(fullName || '').trim();
  const cleanPhone = String(phone || '').trim();
  const cleanEmail = String(email || '').trim();
  const rawPass = String(pass || '');

  if (!cleanUser || !rawPass || !cleanName || !cleanPhone || !cleanEmail) {
    return { error: 'Vui lòng điền đầy đủ thông tin bắt buộc!' };
  }
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(cleanUser)) {
    return { error: 'Tên đăng nhập phải từ 3–50 ký tự (chỉ gồm chữ, số, dấu . _ -)!' };
  }
  if (rawPass.length < 6) {
    return { error: 'Mật khẩu phải có ít nhất 6 ký tự!' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Địa chỉ Email không đúng định dạng!' };
  }
  if (!/^[0-9+.\-\s]{8,20}$/.test(cleanPhone)) {
    return { error: 'Số điện thoại không hợp lệ (8–20 chữ số)!' };
  }
  return {
    value: {
      username: cleanUser,
      pass: rawPass,
      fullName: cleanName.slice(0, 150),
      phone: cleanPhone.slice(0, 20),
      email: cleanEmail.slice(0, 100)
    }
  };
}

function createApp(customPool = null) {
  const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/onebs_db';
  const isRemoteDb = Boolean(process.env.DATABASE_URL) && !/localhost|127\.0\.0\.1/i.test(dbUrl);
  const pool =
    customPool ||
    new Pool({
      connectionString: dbUrl,
      connectionTimeoutMillis: 2500,
      ...(isRemoteDb ? { ssl: { rejectUnauthorized: false } } : {})
    });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  // Chặn truy cập trực tiếp các file Backend / CSDL / cấu hình qua HTTP
  app.use((req, res, next) => {
    if (isBlockedStaticRequest(req.path)) {
      return res.status(403).json({ error: 'Truy cập tệp hệ thống bị từ chối!' });
    }
    return next();
  });

  // Nếu chạy trên Vercel mà chưa cấu hình DATABASE_URL đám mây, trả 503 ngay để Frontend tự chuyển Demo Offline
  if (!customPool && process.env.VERCEL && !process.env.DATABASE_URL) {
    app.use('/api', (req, res) => {
      return res.status(503).json({
        error: 'Máy chủ Vercel chưa cấu hình DATABASE_URL PostgreSQL (đang chạy chế độ Demo Frontend).'
      });
    });
  }

  app.use(express.static(__dirname, { extensions: ['html'], dotfiles: 'deny' }));
  app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

  // Gắn API Chatbot Tư vấn & Hỗ trợ Tự động OneBS (kết nối trực tiếp PostgreSQL)
  app.use('/api/chatbot', createChatbotRouter({ pool }));

  /* ==========================================================================
     MIDDLEWARE XÁC THỰC JWT & PHÂN QUYỀN (KHÔNG TIN actorUserId TỪ CLIENT)
     ========================================================================== */
  async function loadUserById(userId) {
    const id = Number(userId);
    if (!id) return null;
    const r = await pool.query(
      'SELECT id, username, name AS "fullName", phone, email, role FROM users WHERE id = $1',
      [id]
    );
    return r.rows[0] || null;
  }

  async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    const decoded = verifyAuthToken(token);
    if (!decoded) {
      return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại!' });
    }
    try {
      const user = await loadUserById(decoded.sub);
      if (!user) {
        return res.status(401).json({ error: 'Tài khoản không tồn tại trên hệ thống!' });
      }
      req.authUser = { ...user, role: String(user.role || 'customer').toLowerCase() };
      return next();
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi xác thực tài khoản: ' + err.message });
    }
  }

  function requireRole(allowedRoles) {
    return [
      requireAuth,
      (req, res, next) => {
        if (!allowedRoles.includes(req.authUser.role)) {
          return res.status(403).json({ error: 'Tài khoản của bạn không có quyền thực hiện thao tác này!' });
        }
        return next();
      }
    ];
  }

  /* ==========================================================================
     0. API DANH MỤC SẢN PHẨM TRỰC TIẾP TỪ POSTGRESQL (ĐỒNG BỘ VỚI ADMIN)
     ========================================================================== */
  app.get('/api/products', async (req, res) => {
    try {
      const result = await pool.query(
        'SELECT id, app_type AS "appType", name, category, price, stock FROM products ORDER BY id ASC'
      );
      return res.json({ products: result.rows });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi tải danh mục sản phẩm PostgreSQL: ' + err.message });
    }
  });

  /* ==========================================================================
     1. API ĐĂNG KÝ TÀI KHOẢN (BĂM MẬT KHẨU SCRYPT + CẤP JWT TOKEN)
     ========================================================================== */
  app.post('/api/auth/register', async (req, res) => {
    const validated = validateRegisterInput(req.body || {});
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }
    const { username, pass, fullName, phone, email } = validated.value;

    try {
      const check = await pool.query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)',
        [username, email]
      );
      if (check.rows.length > 0) {
        return res.status(409).json({ error: 'Tên đăng nhập hoặc Email đã tồn tại!' });
      }

      const passwordHash = hashPassword(pass);
      const result = await pool.query(
        `INSERT INTO users (username, password_hash, name, phone, email, role)
         VALUES ($1, $2, $3, $4, $5, 'customer')
         RETURNING id, username, name AS "fullName", phone, email, role`,
        [username, passwordHash, fullName, phone, email]
      );

      const user = result.rows[0];
      const token = signAuthToken(user);
      return res.status(201).json({ user, token });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi PostgreSQL: ' + err.message });
    }
  });

  /* ==========================================================================
     2. API ĐĂNG NHẬP (XÁC THỰC SCRYPT HASH + TỰ NÂNG CẤP HASH CŨ + CẤP JWT)
     ========================================================================== */
  app.post('/api/auth/login', async (req, res) => {
    const { username, pass, portal } = req.body || {};
    if (!String(username || '').trim() || !String(pass || '')) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!' });
    }

    try {
      const result = await pool.query(
        `SELECT id, username, password_hash, name AS "fullName", phone, email, role
         FROM users
         WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1) OR phone = $1`,
        [String(username).trim()]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác!' });
      }

      const row = result.rows[0];
      const check = verifyPassword(pass, row.password_hash);
      if (!check.ok) {
        return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác!' });
      }

      // Tự động băm lại nếu gặp mật khẩu cũ dạng plaintext
      if (check.needsUpgrade) {
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashPassword(pass), row.id]);
      }

      const actualRole = String(row.role || 'customer').toLowerCase();
      const expectedPortal = ['staff', 'admin'].includes(String(portal || '').toLowerCase())
        ? String(portal).toLowerCase()
        : '';

      if (expectedPortal && actualRole !== expectedPortal) {
        const denyMessages = {
          staff: 'Chỉ tài khoản Nhân viên mới có quyền truy cập hệ thống này!',
          admin: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập hệ thống này!'
        };
        return res.status(403).json({
          error: denyMessages[expectedPortal] || 'Tài khoản không có quyền truy cập!',
          actualRole
        });
      }

      const user = {
        id: row.id,
        username: row.username,
        fullName: row.fullName,
        phone: row.phone,
        email: row.email,
        role: actualRole
      };
      const token = signAuthToken(user);
      return res.json({ user, token });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi PostgreSQL: ' + err.message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    return res.json({ user: req.authUser });
  });

  /* ==========================================================================
     3. API TẠO ĐƠN HÀNG (SERVER TỰ TÍNH GIÁ, MÃ ƯU ĐÃI, VAT 8% & KIỂM TRA KHO)
     ========================================================================== */
  app.post('/api/orders', requireAuth, async (req, res) => {
    const {
      paymentMethod,
      items,
      promoCode = '',
      referralCode = '',
      giftRecipient = '',
      checkoutEmail = '',
      einvoiceEnabled = false,
      einvoiceTaxCode = '',
      einvoiceCompany = ''
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Giỏ hàng trống hoặc dữ liệu đơn hàng không hợp lệ!' });
    }

    const safePayment = ['VIETQR', 'CARD', 'CASH'].includes(String(paymentMethod || '').toUpperCase())
      ? String(paymentMethod).toUpperCase()
      : 'VIETQR';
    const cleanPromo = String(promoCode || '').trim().toUpperCase();
    const cleanRef = String(referralCode || '').trim().slice(0, 80);
    const cleanGift = String(giftRecipient || '').trim().slice(0, 200);
    const cleanEmail = String(checkoutEmail || req.authUser.email || '').trim().slice(0, 150);
    const cleanTax = Boolean(einvoiceEnabled) ? String(einvoiceTaxCode || '').trim().slice(0, 50) : '';
    const cleanComp = Boolean(einvoiceEnabled) ? String(einvoiceCompany || '').trim().slice(0, 200) : '';

    if (einvoiceEnabled && !cleanTax) {
      return res.status(400).json({ error: 'Vui lòng nhập Mã số thuế doanh nghiệp khi chọn Xuất hóa đơn điện tử!' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const actor = req.authUser;
      const isOperator = actor.role === 'staff' || actor.role === 'admin';
      const orderStatus = isOperator ? 'paid' : 'pending_approval';
      const itemStatus = isOperator ? 'active' : 'pending';

      // Khóa & lấy giá + tồn kho chuẩn từ bảng products trên PostgreSQL (không tin giá từ client)
      const resolvedItems = [];
      let subtotal = 0;

      for (const reqItem of items) {
        const pid = String(reqItem?.id || '').trim();
        const qty = parseInt(reqItem?.qty, 10);
        if (!pid || !Number.isInteger(qty) || qty < 1 || qty > 999) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: `Số lượng hoặc mã sản phẩm (${pid || 'trống'}) không hợp lệ!` });
        }

        const prodRes = await client.query(
          'SELECT id, name, price, stock FROM products WHERE id = $1 FOR UPDATE',
          [pid]
        );
        if (prodRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: `Không tìm thấy sản phẩm mã "${pid}" trên hệ thống!` });
        }

        const prod = prodRes.rows[0];
        if (Number(prod.stock) < qty) {
          await client.query('ROLLBACK');
          return res.status(409).json({
            error: `Sản phẩm "${prod.name}" chỉ còn ${prod.stock} gói/bộ trong kho, không đủ cho số lượng ${qty}!`
          });
        }

        const unitPrice = Number(prod.price);
        subtotal += unitPrice * qty;
        resolvedItems.push({ id: prod.id, name: prod.name, qty, unitPrice });
      }

      // Tự tính chiết khấu & Thuế GTGT 8% phía Server
      let appliedPromo = '';
      let discountAmount = 0;
      if (cleanPromo === 'ONEBS10') {
        appliedPromo = 'ONEBS10';
        discountAmount = Math.round(subtotal * 0.1);
      } else if (cleanPromo === 'VIP500') {
        appliedPromo = 'VIP500';
        discountAmount = Math.min(subtotal, 500000);
      }

      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const vatAmount = Math.round(afterDiscount * VAT_RATE);
      const grandTotal = afterDiscount + vatAmount;

      const orderCode = generateOrderCode();

      const orderRes = await client.query(
        `INSERT INTO orders (
           order_code, user_id, total, payment_method, status, reviewed_by, reviewed_at,
           promo_code, discount_amount, vat_amount, referral_code, gift_recipient,
           checkout_email, einvoice_enabled, einvoice_tax_code, einvoice_company
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id, order_code, created_at`,
        [
          orderCode,
          actor.id,
          grandTotal,
          safePayment,
          orderStatus,
          isOperator ? actor.id : null,
          isOperator ? new Date() : null,
          appliedPromo,
          discountAmount,
          vatAmount,
          cleanRef,
          cleanGift,
          cleanEmail,
          Boolean(einvoiceEnabled),
          cleanTax,
          cleanComp
        ]
      );
      const orderId = orderRes.rows[0].id;

      const licensesCreated = [];
      for (const item of resolvedItems) {
        const licenseKey = generateLicenseKey();
        const insRes = await client.query(
          `INSERT INTO order_items (order_id, product_id, qty, unit_price, license_key, workspace_name, note, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [orderId, item.id, item.qty, item.unitPrice, licenseKey, item.name, cleanGift ? `Bàn giao: ${cleanGift}` : '', itemStatus]
        );

        if (isOperator) {
          await client.query('UPDATE products SET stock = GREATEST(0, stock - $1) WHERE id = $2', [
            item.qty,
            item.id
          ]);
        }

        licensesCreated.push({
          itemId: insRes.rows[0].id,
          orderId: orderCode,
          orderStatus,
          productId: item.id,
          name: item.name,
          workspaceName: item.name,
          qty: item.qty,
          unitPrice: item.unitPrice,
          note: cleanGift ? `Bàn giao: ${cleanGift}` : '',
          status: itemStatus,
          licenseKey
        });
      }

      await client.query(
        `INSERT INTO order_history (order_id, actor_user_id, old_status, new_status)
         VALUES ($1, $2, 'new', $3)`,
        [orderId, actor.id, orderStatus]
      );

      await client.query('COMMIT');
      return res.status(201).json({
        orderCode,
        orderStatus,
        subtotal,
        promoCode: appliedPromo,
        discountAmount,
        vatAmount,
        total: grandTotal,
        licenses: licensesCreated
      });
    } catch (err) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: 'Giao dịch PostgreSQL thất bại: ' + err.message });
    } finally {
      client.release();
    }
  });

  /* ==========================================================================
     4. API KHO LƯU TRỮ SẢN PHẨM ĐÃ MUA CỦA TÀI KHOẢN (CHỐNG IDOR BẰNG JWT)
     ========================================================================== */
  app.get('/api/my-products/:userId', requireAuth, async (req, res) => {
    const requestedId = Number(req.params.userId);
    const isOperator = req.authUser.role === 'staff' || req.authUser.role === 'admin';
    if (!isOperator && requestedId !== req.authUser.id) {
      return res.status(403).json({ error: 'Bạn không có quyền xem đơn hàng của tài khoản khác!' });
    }
    const targetUserId = isOperator && requestedId ? requestedId : req.authUser.id;

    try {
      const result = await pool.query(
        `SELECT 
            oi.id AS "itemId",
            o.order_code AS "orderId",
            o.status AS "orderStatus",
            oi.product_id AS "productId",
            p.name,
            p.category,
            oi.qty,
            oi.unit_price AS "unitPrice",
            oi.license_key AS "licenseKey",
            COALESCE(NULLIF(oi.workspace_name, ''), p.name) AS "workspaceName",
            COALESCE(oi.note, '') AS "note",
            COALESCE(oi.status, 'active') AS "status",
            TO_CHAR(o.created_at, 'DD/MM/YYYY HH24:MI') AS "time"
         FROM order_items oi
         JOIN orders o ON oi.order_id = o.id
         JOIN products p ON oi.product_id = p.id
         WHERE o.user_id = $1
           AND o.deleted_at IS NULL
           AND oi.deleted_at IS NULL
         ORDER BY o.created_at DESC, oi.id DESC`,
        [targetUserId]
      );
      return res.json({ items: result.rows });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi truy vấn JOIN PostgreSQL: ' + err.message });
    }
  });

  app.patch('/api/my-products/:itemId', requireAuth, async (req, res) => {
    const itemId = Number(req.params.itemId);
    const userId = req.authUser.id;
    const { workspaceName, qty, note, status } = req.body || {};
    if (!itemId) {
      return res.status(400).json({ error: 'Thiếu mã sản phẩm!' });
    }
    const safeQty = Math.max(1, Math.min(999, parseInt(qty, 10) || 1));
    const safeWorkspace = String(workspaceName || '').trim().slice(0, 150);
    const safeNote = String(note || '').trim().slice(0, 500);

    try {
      const curRes = await pool.query(
        `SELECT oi.status
         FROM order_items oi
         JOIN orders o ON oi.order_id = o.id
         WHERE oi.id = $1 AND o.user_id = $2 AND oi.deleted_at IS NULL AND o.deleted_at IS NULL`,
        [itemId, userId]
      );
      if (curRes.rows.length === 0) {
        return res.status(404).json({ error: 'Không tìm thấy sản phẩm thuộc tài khoản của bạn!' });
      }
      const curStatus = curRes.rows[0].status || 'active';
      const nextStatus =
        curStatus === 'pending' || curStatus === 'rejected'
          ? curStatus
          : status === 'paused'
          ? 'paused'
          : 'active';

      const result = await pool.query(
        `UPDATE order_items oi
         SET workspace_name = COALESCE(NULLIF($1, ''), workspace_name),
             qty = $2,
             note = $3,
             status = $4
         FROM orders o
         WHERE oi.id = $5
           AND oi.order_id = o.id
           AND o.user_id = $6
           AND oi.deleted_at IS NULL
           AND o.deleted_at IS NULL
         RETURNING oi.id AS "itemId", oi.qty, oi.workspace_name AS "workspaceName", oi.note, oi.status`,
        [safeWorkspace, safeQty, safeNote, nextStatus, itemId, userId]
      );
      return res.json({ updated: result.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi cập nhật PostgreSQL: ' + err.message });
    }
  });

  app.delete('/api/my-products/:itemId', requireAuth, async (req, res) => {
    const itemId = Number(req.params.itemId);
    const userId = req.authUser.id;
    if (!itemId) {
      return res.status(400).json({ error: 'Thiếu itemId!' });
    }

    try {
      const result = await pool.query(
        `UPDATE order_items oi
         SET deleted_at = NOW()
         FROM orders o
         WHERE oi.id = $1
           AND oi.order_id = o.id
           AND o.user_id = $2
           AND oi.deleted_at IS NULL
         RETURNING oi.id AS "itemId"`,
        [itemId, userId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Không tìm thấy sản phẩm để xóa!' });
      }
      return res.json({ deletedItemId: result.rows[0].itemId });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi xóa dữ liệu PostgreSQL: ' + err.message });
    }
  });

  app.post('/api/my-products/dedupe', requireAuth, async (req, res) => {
    const userId = req.authUser.id;
    try {
      const result = await pool.query(
        `WITH ranked AS (
           SELECT oi.id,
                  ROW_NUMBER() OVER (PARTITION BY oi.product_id ORDER BY o.created_at DESC, oi.id DESC) AS rn
           FROM order_items oi
           JOIN orders o ON oi.order_id = o.id
           WHERE o.user_id = $1
             AND o.deleted_at IS NULL
             AND oi.deleted_at IS NULL
         )
         UPDATE order_items oi
         SET deleted_at = NOW()
         FROM ranked r
         WHERE oi.id = r.id AND r.rn > 1
         RETURNING oi.id`,
        [userId]
      );
      return res.json({ removedCount: result.rowCount });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi dọn bản trùng PostgreSQL: ' + err.message });
    }
  });

  app.post('/api/contact', async (req, res) => {
    const { channel, fullName, contactInfo, topic, message } = req.body || {};
    if (!String(fullName || '').trim() || !String(contactInfo || '').trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập Họ tên và Số điện thoại / Email!' });
    }
    const decoded = verifyAuthToken(extractBearerToken(req));
    const verifiedUserId = decoded ? Number(decoded.sub) : null;
    try {
      const result = await pool.query(
        `INSERT INTO support_requests (user_id, channel, full_name, contact_info, topic, message)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, channel, topic, TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') AS "time"`,
        [
          verifiedUserId,
          String(channel || 'EMAIL').slice(0, 30),
          String(fullName).trim().slice(0, 150),
          String(contactInfo).trim().slice(0, 150),
          String(topic || 'Tư vấn giải pháp').slice(0, 150),
          String(message || '').trim().slice(0, 1000)
        ]
      );
      return res.status(201).json({ ticket: result.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi lưu yêu cầu tư vấn: ' + err.message });
    }
  });

  /* ==========================================================================
     5. API NHÂN VIÊN & ADMIN: DUYỆT ĐƠN HÀNG (CÓ KIỂM TRA & HOÀN KHO) + PHIẾU TƯ VẤN
     ========================================================================== */
  app.get('/api/staff/orders', ...requireRole(['staff', 'admin']), async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
            o.id,
            o.order_code AS "orderCode",
            o.total,
            o.payment_method AS "paymentMethod",
            o.status,
            COALESCE(o.promo_code, '') AS "promoCode",
            COALESCE(o.discount_amount, 0) AS "discountAmount",
            COALESCE(o.vat_amount, 0) AS "vatAmount",
            COALESCE(o.referral_code, '') AS "referralCode",
            COALESCE(o.gift_recipient, '') AS "giftRecipient",
            COALESCE(o.checkout_email, '') AS "checkoutEmail",
            COALESCE(o.einvoice_enabled, FALSE) AS "einvoiceEnabled",
            COALESCE(o.einvoice_tax_code, '') AS "einvoiceTaxCode",
            COALESCE(o.einvoice_company, '') AS "einvoiceCompany",
            TO_CHAR(o.created_at, 'DD/MM/YYYY HH24:MI') AS "time",
            u.name AS "buyerName",
            u.username AS "buyerUsername",
            u.phone AS "buyerPhone",
            u.email AS "buyerEmail",
            rv.name AS "reviewerName",
            COALESCE(
              JSON_AGG(
                JSON_BUILD_OBJECT(
                  'itemId', oi.id,
                  'productId', oi.product_id,
                  'name', p.name,
                  'qty', oi.qty,
                  'licenseKey', oi.license_key,
                  'status', oi.status
                )
              ) FILTER (WHERE oi.id IS NOT NULL),
              '[]'
            ) AS items
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN users rv ON o.reviewed_by = rv.id
         LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.deleted_at IS NULL
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE o.deleted_at IS NULL
         GROUP BY o.id, u.id, rv.id
         ORDER BY
           CASE WHEN o.status = 'pending_approval' THEN 0 ELSE 1 END,
           o.created_at DESC,
           o.id DESC`
      );
      return res.json({ orders: result.rows });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi tải danh sách đơn Nhân viên: ' + err.message });
    }
  });

  app.patch('/api/staff/orders/:orderCode/decision', ...requireRole(['staff', 'admin']), async (req, res) => {
    const actor = req.authUser;
    const { orderCode } = req.params;
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const nextOrderStatus = decision === 'approve' ? 'paid' : 'rejected';
    const nextItemStatus = decision === 'approve' ? 'active' : 'rejected';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ordRes = await client.query(
        'SELECT id, status FROM orders WHERE order_code = $1 AND deleted_at IS NULL FOR UPDATE',
        [orderCode]
      );
      if (ordRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Không tìm thấy đơn hàng!' });
      }

      const ord = ordRes.rows[0];
      const oldStatus = ord.status;

      const itemsRes = await client.query(
        'SELECT product_id, qty FROM order_items WHERE order_id = $1 AND deleted_at IS NULL',
        [ord.id]
      );

      // Duyệt đơn (chưa paid -> paid): kiểm tra đủ tồn kho rồi mới trừ
      if (decision === 'approve' && oldStatus !== 'paid') {
        for (const row of itemsRes.rows) {
          const pRes = await client.query('SELECT name, stock FROM products WHERE id = $1 FOR UPDATE', [row.product_id]);
          const currentStock = Number(pRes.rows[0]?.stock || 0);
          if (currentStock < Number(row.qty)) {
            await client.query('ROLLBACK');
            return res.status(409).json({
              error: `Không đủ tồn kho cho "${pRes.rows[0]?.name || row.product_id}" (còn ${currentStock}, cần ${row.qty})!`
            });
          }
        }
        for (const row of itemsRes.rows) {
          await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [row.qty, row.product_id]);
        }
      }

      // Từ chối đơn đã duyệt trước đó (paid -> rejected): tự động hoàn tồn kho
      if (decision === 'reject' && oldStatus === 'paid') {
        for (const row of itemsRes.rows) {
          await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [row.qty, row.product_id]);
        }
      }

      await client.query(
        `UPDATE orders
         SET status = $1, reviewed_by = $2, reviewed_at = NOW()
         WHERE id = $3`,
        [nextOrderStatus, actor.id, ord.id]
      );

      await client.query(
        `UPDATE order_items SET status = $1 WHERE order_id = $2 AND deleted_at IS NULL`,
        [nextItemStatus, ord.id]
      );

      await client.query(
        `INSERT INTO order_history (order_id, actor_user_id, old_status, new_status)
         VALUES ($1, $2, $3, $4)`,
        [ord.id, actor.id, oldStatus, nextOrderStatus]
      );

      await client.query('COMMIT');
      return res.json({ orderCode, status: nextOrderStatus, itemStatus: nextItemStatus, reviewer: actor.fullName });
    } catch (err) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: 'Lỗi duyệt đơn hàng: ' + err.message });
    } finally {
      client.release();
    }
  });

  app.get('/api/staff/contacts', ...requireRole(['staff', 'admin']), async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, channel, full_name AS "fullName", contact_info AS "contactInfo",
                topic, message, COALESCE(status, 'new') AS status,
                TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') AS "time"
         FROM support_requests
         ORDER BY id DESC
         LIMIT 50`
      );
      return res.json({ tickets: result.rows });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi tải phiếu tư vấn: ' + err.message });
    }
  });

  app.patch('/api/staff/contacts/:id', ...requireRole(['staff', 'admin']), async (req, res) => {
    const id = Number(req.params.id);
    const status = ['new', 'processing', 'done'].includes(req.body?.status) ? req.body.status : 'done';
    try {
      const result = await pool.query(
        'UPDATE support_requests SET status = $1 WHERE id = $2 RETURNING id, status',
        [status, id]
      );
      if (result.rows.length === 0) return res.status(404).json({ error: 'Không tìm thấy phiếu!' });
      return res.json({ ticket: result.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi cập nhật phiếu tư vấn: ' + err.message });
    }
  });

  /* ==========================================================================
     6. API ADMIN: QUẢN TRỊ TÀI KHOẢN 3 VAI TRÒ, SẢN PHẨM & NHẬT KÝ ĐỐI SOÁT
     ========================================================================== */
  app.get('/api/admin/overview', ...requireRole(['admin']), async (req, res) => {
    try {
      const [usersRes, productsRes, auditRes, statsRes] = await Promise.all([
        pool.query(
          `SELECT id, username, name AS "fullName", phone, email, role,
                  TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') AS "createdAt"
           FROM users ORDER BY id ASC`
        ),
        pool.query('SELECT id, app_type AS "appType", name, category, price, stock FROM products ORDER BY id ASC'),
        pool.query(
          `SELECT h.id, o.order_code AS "orderCode", u.name AS "actorName", u.role AS "actorRole",
                  h.old_status AS "oldStatus", h.new_status AS "newStatus",
                  TO_CHAR(h.changed_at, 'DD/MM/YYYY HH24:MI') AS "time"
           FROM order_history h
           JOIN orders o ON h.order_id = o.id
           JOIN users u ON h.actor_user_id = u.id
           ORDER BY h.id DESC LIMIT 40`
        ),
        pool.query(
          `SELECT
             COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0) AS "paidRevenue",
             COUNT(*) FILTER (WHERE status = 'pending_approval') AS "pendingCount",
             COUNT(*) FILTER (WHERE status = 'paid') AS "paidCount"
           FROM orders WHERE deleted_at IS NULL`
        )
      ]);

      return res.json({
        users: usersRes.rows,
        products: productsRes.rows,
        auditHistory: auditRes.rows,
        stats: statsRes.rows[0]
      });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi tải dữ liệu Admin: ' + err.message });
    }
  });

  app.post('/api/admin/users', ...requireRole(['admin']), async (req, res) => {
    const validated = validateRegisterInput(req.body || {});
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }
    const { username, pass, fullName, phone, email } = validated.value;
    const safeRole = ['customer', 'staff', 'admin'].includes(req.body?.role) ? req.body.role : 'staff';

    try {
      const passwordHash = hashPassword(pass);
      const ins = await pool.query(
        `INSERT INTO users (username, password_hash, name, phone, email, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, username, name AS "fullName", phone, email, role`,
        [username, passwordHash, fullName, phone, email, safeRole]
      );
      return res.status(201).json({ user: ins.rows[0] });
    } catch (err) {
      return res.status(400).json({ error: 'Không thể tạo tài khoản (trùng username/email): ' + err.message });
    }
  });

  app.patch('/api/admin/users/:targetId/role', ...requireRole(['admin']), async (req, res) => {
    const actor = req.authUser;
    const targetId = Number(req.params.targetId);
    const safeRole = req.body?.role;
    if (!['customer', 'staff', 'admin'].includes(safeRole)) {
      return res.status(400).json({ error: 'Vai trò không hợp lệ (customer / staff / admin)!' });
    }
    if (targetId === actor.id && safeRole !== 'admin') {
      return res.status(400).json({ error: 'Không thể tự hạ quyền tài khoản Admin đang đăng nhập!' });
    }
    try {
      const upd = await pool.query(
        `UPDATE users SET role = $1 WHERE id = $2
         RETURNING id, username, name AS "fullName", role`,
        [safeRole, targetId]
      );
      if (upd.rows.length === 0) return res.status(404).json({ error: 'Không tìm thấy tài khoản!' });
      return res.json({ user: upd.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi cập nhật quyền: ' + err.message });
    }
  });

  app.patch('/api/admin/products/:productId', ...requireRole(['admin']), async (req, res) => {
    const { productId } = req.params;
    const price = Math.max(0, Number(req.body?.price) || 0);
    const stock = Math.max(0, parseInt(req.body?.stock, 10) || 0);
    try {
      const upd = await pool.query(
        'UPDATE products SET price = $1, stock = $2 WHERE id = $3 RETURNING id, name, price, stock',
        [price, stock, productId]
      );
      if (upd.rows.length === 0) return res.status(404).json({ error: 'Không tìm thấy sản phẩm!' });
      return res.json({ product: upd.rows[0] });
    } catch (err) {
      return res.status(500).json({ error: 'Lỗi cập nhật sản phẩm: ' + err.message });
    }
  });

  async function initPostgresDatabase() {
    try {
      const sqlPath = path.join(__dirname, 'database.sql');
      if (fs.existsSync(sqlPath)) {
        const schemaSql = fs.readFileSync(sqlPath, 'utf8');
        await pool.query(schemaSql);
      }

      // Tự động băm mật khẩu cho mọi tài khoản cũ chưa chuyển sang scrypt$
      const usersRes = await pool.query('SELECT id, password_hash FROM users');
      let upgradedCount = 0;
      for (const u of usersRes.rows) {
        if (!isHashedPassword(u.password_hash)) {
          await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
            hashPassword(u.password_hash),
            u.id
          ]);
          upgradedCount++;
        }
      }
      console.log(
        `✅ Đã kết nối và đồng bộ bảng PostgreSQL thành công!${
          upgradedCount ? ` (Đã tự động mã hóa ${upgradedCount} mật khẩu cũ sang scrypt)` : ''
        }`
      );
    } catch (err) {
      console.warn('⚠️ Lưu ý kết nối PostgreSQL:', err.message);
    }
  }

  return { app, pool, initPostgresDatabase };
}

const defaultBundle = createApp();
const defaultApp = defaultBundle.app;
defaultApp.createApp = createApp;
defaultApp.isBlockedStaticRequest = isBlockedStaticRequest;
defaultApp.validateRegisterInput = validateRegisterInput;

if (require.main === module) {
  defaultApp.listen(PORT, async () => {
    await defaultBundle.initPostgresDatabase();
    console.log(`🚀 Server OneBS (PostgreSQL + JWT + scrypt) đang chạy tại http://localhost:${PORT}`);
  });
}

module.exports = defaultApp;
