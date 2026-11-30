/**
 * ==========================================================================
 * FILE: tests/api.test.js
 * Bộ kiểm thử tự động (Unit + Integration Test không cần mở port TCP)
 * Chạy bằng lệnh: npm test
 * ==========================================================================
 */

const assert = require('assert');
const { EventEmitter } = require('events');
const {
  hashPassword,
  verifyPassword,
  signAuthToken,
  verifyAuthToken,
  generateOrderCode,
  generateLicenseKey
} = require('../auth-security');
const { createApp, isBlockedStaticRequest, validateRegisterInput } = require('../server');

function invokeApp(app, { method = 'GET', url = '/', headers = {}, body = undefined }) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    req.body = body;
    req.ip = '127.0.0.1';
    req.hostname = 'localhost';
    req.socket = { remoteAddress: '127.0.0.1' };
    req.connection = req.socket;

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.headersSent = false;
    res.writableEnded = false;
    let raw = '';

    res.setHeader = (k, v) => {
      res.headers[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => res.headers[k.toLowerCase()];
    res.removeHeader = (k) => delete res.headers[k.toLowerCase()];
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.set = res.setHeader;
    res.write = (chunk) => {
      raw += String(chunk);
      return true;
    };
    res.json = (obj) => {
      res.headersSent = true;
      res.writableEnded = true;
      resolve({ status: res.statusCode, headers: res.headers, json: obj, text: JSON.stringify(obj) });
      return res;
    };
    res.send = (data) => {
      res.headersSent = true;
      res.writableEnded = true;
      const text = typeof data === 'string' ? data : JSON.stringify(data);
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {}
      resolve({ status: res.statusCode, headers: res.headers, json, text });
      return res;
    };
    res.end = (chunk) => {
      if (chunk) raw += String(chunk);
      res.headersSent = true;
      res.writableEnded = true;
      let json = null;
      try {
        json = JSON.parse(raw);
      } catch {}
      resolve({ status: res.statusCode, headers: res.headers, json, text: raw });
      return res;
    };

    app.handle(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: 404, headers: {}, json: null, text: 'Not Found' });
    });
  });
}

function createInMemoryPool() {
  const db = {
    users: [
      { id: 1, username: 'admin', password_hash: hashPassword('123456'), name: 'Quản trị OneBS', phone: '0982300211', email: 'admin@onebs.vn', role: 'admin' },
      { id: 2, username: 'thungan01', password_hash: hashPassword('OnePos@2025'), name: 'Lê Thu Ngân', phone: '0912381828', email: 'khach@onebs.vn', role: 'customer' },
      { id: 3, username: 'nhanvien01', password_hash: hashPassword('Staff@2025'), name: 'Nhân viên OneBS', phone: '0912381999', email: 'staff@onebs.vn', role: 'staff' }
    ],
    products: [
      { id: 'PKG01', app_type: 'POS', name: 'One.POS Pro', category: 'Phần mềm OneBS', price: 3600000, stock: 5 },
      { id: 'PKG03', app_type: 'CRM', name: 'One.CRM', category: 'Phần mềm OneBS', price: 4800000, stock: 2 }
    ],
    orders: [],
    orderItems: [],
    orderHistory: [],
    supportRequests: []
  };

  async function runQuery(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q === 'BEGIN' || q === 'COMMIT' || q === 'ROLLBACK') return { rows: [], rowCount: 0 };

    if (q.startsWith('SELECT id, username, name AS "fullName", phone, email, role FROM users WHERE id = $1')) {
      const u = db.users.find((x) => x.id === Number(params[0]));
      return {
        rows: u ? [{ id: u.id, username: u.username, fullName: u.name, phone: u.phone, email: u.email, role: u.role }] : []
      };
    }

    if (q.startsWith('SELECT id, username, password_hash, name AS "fullName"')) {
      const key = String(params[0] || '').toLowerCase();
      const u = db.users.find(
        (x) => x.username.toLowerCase() === key || x.email.toLowerCase() === key || x.phone === params[0]
      );
      return {
        rows: u
          ? [{ id: u.id, username: u.username, password_hash: u.password_hash, fullName: u.name, phone: u.phone, email: u.email, role: u.role }]
          : []
      };
    }

    if (q.startsWith('SELECT id, app_type AS "appType", name, category, price, stock FROM products')) {
      return {
        rows: db.products.map((p) => ({
          id: p.id,
          appType: p.app_type,
          name: p.name,
          category: p.category,
          price: p.price,
          stock: p.stock
        }))
      };
    }

    if (q.startsWith('SELECT id, name, price, stock FROM products WHERE id = $1')) {
      const p = db.products.find((x) => x.id === params[0]);
      return { rows: p ? [{ id: p.id, name: p.name, price: p.price, stock: p.stock }] : [] };
    }

    if (q.startsWith('SELECT name, stock FROM products WHERE id = $1')) {
      const p = db.products.find((x) => x.id === params[0]);
      return { rows: p ? [{ name: p.name, stock: p.stock }] : [] };
    }

    if (q.startsWith('UPDATE products SET stock = stock - $1 WHERE id = $2')) {
      const p = db.products.find((x) => x.id === params[1]);
      if (p) p.stock -= Number(params[0]);
      return { rows: [], rowCount: 1 };
    }

    if (q.startsWith('UPDATE products SET stock = stock + $1 WHERE id = $2')) {
      const p = db.products.find((x) => x.id === params[1]);
      if (p) p.stock += Number(params[0]);
      return { rows: [], rowCount: 1 };
    }

    if (q.startsWith('UPDATE products SET stock = GREATEST(0, stock - $1) WHERE id = $2')) {
      const p = db.products.find((x) => x.id === params[1]);
      if (p) p.stock = Math.max(0, p.stock - Number(params[0]));
      return { rows: [], rowCount: 1 };
    }

    if (q.startsWith('INSERT INTO orders')) {
      const id = db.orders.length + 1;
      const row = {
        id,
        order_code: params[0],
        user_id: params[1],
        total: params[2],
        payment_method: params[3],
        status: params[4],
        promo_code: params[7],
        discount_amount: params[8],
        vat_amount: params[9],
        referral_code: params[10],
        gift_recipient: params[11],
        checkout_email: params[12],
        einvoice_enabled: params[13],
        einvoice_tax_code: params[14],
        einvoice_company: params[15]
      };
      db.orders.push(row);
      return { rows: [{ id, order_code: row.order_code, created_at: new Date() }] };
    }

    if (q.startsWith('INSERT INTO order_items')) {
      const id = db.orderItems.length + 1;
      db.orderItems.push({
        id,
        order_id: params[0],
        product_id: params[1],
        qty: params[2],
        unit_price: params[3],
        license_key: params[4],
        status: params[7]
      });
      return { rows: [{ id }] };
    }

    if (q.startsWith('INSERT INTO order_history')) {
      db.orderHistory.push({ order_id: params[0], actor: params[1], old: params[2], next: params[3] });
      return { rows: [] };
    }

    if (q.startsWith('SELECT id, status FROM orders WHERE order_code = $1')) {
      const o = db.orders.find((x) => x.order_code === params[0]);
      return { rows: o ? [{ id: o.id, status: o.status }] : [] };
    }

    if (q.startsWith('SELECT product_id, qty FROM order_items WHERE order_id = $1')) {
      return { rows: db.orderItems.filter((x) => x.order_id === params[0]) };
    }

    if (q.startsWith('UPDATE orders SET status = $1')) {
      const o = db.orders.find((x) => x.id === params[2]);
      if (o) o.status = params[0];
      return { rows: [] };
    }

    if (q.startsWith('UPDATE order_items SET status = $1')) {
      db.orderItems.filter((x) => x.order_id === params[1]).forEach((it) => (it.status = params[0]));
      return { rows: [] };
    }

    if (q.startsWith('INSERT INTO support_requests')) {
      const id = db.supportRequests.length + 1;
      db.supportRequests.push({ id, contact: params[2], message: params[3] });
      return { rows: [{ id }] };
    }

    return { rows: [], rowCount: 0 };
  }

  return {
    db,
    query: runQuery,
    connect: async () => ({ query: runQuery, release: () => {} })
  };
}

async function runSuite() {
  let passed = 0;
  const check = (name, fn) =>
    Promise.resolve()
      .then(fn)
      .then(() => {
        passed++;
        console.log(`✅ [${passed}] ${name}`);
      });

  const pool = createInMemoryPool();
  const { app } = createApp(pool);

  await check('Băm mật khẩu scrypt + xác thực đúng/sai (không lưu plaintext)', () => {
    const h = hashPassword('MatKhau@2026');
    assert(h.startsWith('scrypt$'));
    assert(!h.includes('MatKhau@2026'));
    assert.strictEqual(verifyPassword('MatKhau@2026', h).ok, true);
    assert.strictEqual(verifyPassword('SaiMatKhau', h).ok, false);
  });

  await check('Ký & xác thực JWT (chặn token giả mạo)', () => {
    const tok = signAuthToken({ id: 1, username: 'admin', role: 'admin' });
    const decoded = verifyAuthToken(tok);
    assert.strictEqual(decoded.sub, 1);
    assert.strictEqual(decoded.role, 'admin');
    assert.strictEqual(verifyAuthToken(tok + 'tampered'), null);
    assert(generateOrderCode().startsWith('ONEBS-'));
    assert(generateLicenseKey().startsWith('ONEBS-KEY-'));
  });

  await check('Chặn truy cập HTTP tới file Backend / SQL / .env / package.json', async () => {
    for (const sensitive of ['/server.js', '/database.sql', '/package.json', '/.env', '/chatbot-router.js', '/auth-security.js']) {
      assert.strictEqual(isBlockedStaticRequest(sensitive), true, `Must block ${sensitive}`);
      const res = await invokeApp(app, { method: 'GET', url: sensitive });
      assert.strictEqual(res.status, 403, `Expected 403 for ${sensitive}, got ${res.status}`);
    }
  });

  await check('Validate dữ liệu đăng ký phía Server (mật khẩu ngắn / email sai)', () => {
    assert(validateRegisterInput({ username: 'ab', pass: '123456', fullName: 'A', phone: '0912345678', email: 'a@b.vn' }).error);
    assert(validateRegisterInput({ username: 'user01', pass: '123', fullName: 'A', phone: '0912345678', email: 'a@b.vn' }).error);
    assert(validateRegisterInput({ username: 'user01', pass: '123456', fullName: 'A', phone: '0912345678', email: 'sai-email' }).error);
    assert(!validateRegisterInput({ username: 'user01', pass: '123456', fullName: 'A', phone: '0912345678', email: 'a@b.vn' }).error);
  });

  let customerToken = '';
  let staffToken = '';

  await check('Đăng nhập trả về JWT Token & từ chối sai cổng vai trò (403)', async () => {
    const loginCust = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { username: 'thungan01', pass: 'OnePos@2025' }
    });
    assert.strictEqual(loginCust.status, 200);
    assert(loginCust.json.token);
    customerToken = loginCust.json.token;

    const wrongPortal = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { username: 'thungan01', pass: 'OnePos@2025', portal: 'admin' }
    });
    assert.strictEqual(wrongPortal.status, 403);

    const loginStaff = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { username: 'nhanvien01', pass: 'Staff@2025', portal: 'staff' }
    });
    assert.strictEqual(loginStaff.status, 200);
    staffToken = loginStaff.json.token;
  });

  await check('Chống lỗ hổng IDOR: Chặn gọi Admin/Staff/User khác không có JWT hoặc sai quyền', async () => {
    const noTokenAdmin = await invokeApp(app, { method: 'GET', url: '/api/admin/overview?actorUserId=1' });
    assert.strictEqual(noTokenAdmin.status, 401);

    const custToAdmin = await invokeApp(app, {
      method: 'GET',
      url: '/api/admin/overview',
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    assert.strictEqual(custToAdmin.status, 403);

    const custOtherProducts = await invokeApp(app, {
      method: 'GET',
      url: '/api/my-products/1',
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    assert.strictEqual(custOtherProducts.status, 403);
  });

  await check('GET /api/products trả danh mục giá & tồn kho trực tiếp từ PostgreSQL', async () => {
    const res = await invokeApp(app, { method: 'GET', url: '/api/products' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.products.length, 2);
    assert.strictEqual(res.json.products[0].price, 3600000);
  });

  let createdOrderCode = '';

  await check('POST /api/orders tự tính giá phía Server (bỏ qua total=0 giả mạo) + áp ONEBS10 + VAT 8% + lưu Hóa đơn điện tử', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/orders',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        total: 0, // Client cố tình giả mạo 0đ -> Server phải bỏ qua
        paymentMethod: 'VIETQR',
        promoCode: 'ONEBS10',
        referralCode: 'SALE-HN01',
        einvoiceEnabled: true,
        einvoiceTaxCode: '0109888777',
        einvoiceCompany: 'Công ty TNHH Minh Phát',
        items: [{ id: 'PKG01', qty: 2, price: 1 }] // Giá giả 1đ -> Server lấy 3.600.000 từ DB
      }
    });
    assert.strictEqual(res.status, 201);
    // 2 * 3,600,000 = 7,200,000 | ONEBS10 -720,000 = 6,480,000 | VAT 8% = 518,400 | Total = 6,998,400
    assert.strictEqual(res.json.subtotal, 7200000);
    assert.strictEqual(res.json.discountAmount, 720000);
    assert.strictEqual(res.json.vatAmount, 518400);
    assert.strictEqual(res.json.total, 6998400);
    assert.strictEqual(res.json.orderStatus, 'pending_approval');
    assert.strictEqual(pool.db.orders[0].einvoice_tax_code, '0109888777');
    assert.strictEqual(pool.db.orders[0].referral_code, 'SALE-HN01');
    createdOrderCode = res.json.orderCode;
  });

  await check('Chặn đặt hàng vượt quá tồn kho (HTTP 409 Conflict)', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/orders',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        paymentMethod: 'VIETQR',
        items: [{ id: 'PKG03', qty: 10 }] // Kho chỉ còn 2
      }
    });
    assert.strictEqual(res.status, 409);
  });

  await check('Nhân viên duyệt đơn trừ tồn kho (5 → 3) và từ chối đơn đã duyệt sẽ hoàn tồn kho (3 → 5)', async () => {
    const approve = await invokeApp(app, {
      method: 'PATCH',
      url: `/api/staff/orders/${createdOrderCode}/decision`,
      headers: { Authorization: `Bearer ${staffToken}` },
      body: { decision: 'approve' }
    });
    assert.strictEqual(approve.status, 200);
    assert.strictEqual(pool.db.products[0].stock, 3);

    const reject = await invokeApp(app, {
      method: 'PATCH',
      url: `/api/staff/orders/${createdOrderCode}/decision`,
      headers: { Authorization: `Bearer ${staffToken}` },
      body: { decision: 'reject' }
    });
    assert.strictEqual(reject.status, 200);
    assert.strictEqual(pool.db.products[0].stock, 5);
  });

  await check('Chatbot nội bộ tính dự toán thống nhất VAT 8% khớp 100% với Giỏ hàng', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/chatbot/message',
      body: { message: 'Tính giá 2 gói One.POS áp mã ONEBS10' }
    });
    assert.strictEqual(res.status, 200);
    assert(res.json.reply.includes('VAT 8%'), 'Must display VAT 8%');
    assert(res.json.reply.includes('6.998.400'), 'Must match 6.998.400 ₫');
  });

  console.log(`\n🎉 HOÀN TẤT KIỂM THỬ: ${passed}/${passed} bài kiểm thử đạt chuẩn!`);
}

runSuite().catch((err) => {
  console.error('\n❌ KIỂM THỬ THẤT BẠI:', err);
  process.exit(1);
});
