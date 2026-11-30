/**
 * ==========================================================================
 * FILE: chatbot-router.js
 * Backend Chatbot nội bộ OneBS (tự vận hành 100%, không cần API bên thứ 3)
 * Kết nối trực tiếp PostgreSQL: bảng giá trực tiếp, tính báo giá & mã ưu đãi,
 * tra cứu đơn hàng/License và tạo phiếu đặt lịch Demo.
 * ==========================================================================
 */

const express = require('express');
const { extractBearerToken, verifyAuthToken } = require('./auth-security');

const FALLBACK_PRODUCTS = [
  { id: 'PKG01', appType: 'POS', name: 'Phần mềm Bán lẻ tại quầy One.POS (Gói Pro 12 Tháng)', category: 'Phần mềm OneBS', price: 3600000, stock: 100 },
  { id: 'PKG02', appType: 'DMS', name: 'Hệ thống Quản lý Kênh phân phối One.DMS (Cloud)', category: 'Phần mềm OneBS', price: 8500000, stock: 100 },
  { id: 'PKG03', appType: 'CRM', name: 'Hệ thống Quản lý & Chăm sóc Khách hàng One.CRM', category: 'Phần mềm OneBS', price: 4800000, stock: 100 },
  { id: 'PKG04', appType: 'EAM', name: 'Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM', category: 'Phần mềm OneBS', price: 9200000, stock: 100 },
  { id: 'PKG05', appType: 'ECOM', name: 'Hệ thống Thương mại Điện tử Đa kênh One.Ecommerce', category: 'Phần mềm OneBS', price: 6500000, stock: 100 },
  { id: 'HW01', appType: 'POS', name: 'Trọn bộ Máy POS Cảm ứng 2 Màn hình + Phần mềm One.POS', category: 'Thiết bị POS', price: 7900000, stock: 50 },
  { id: 'ERP01', appType: 'ERP', name: 'Dịch vụ Tư vấn Chuyển đổi số & Triển khai SAP / Oracle ERP', category: 'Dịch vụ ERP', price: 15000000, stock: 50 },
  { id: 'ERP02', appType: 'ERP', name: 'Dịch vụ Kiểm tra, Đánh giá & Bảo trì Vận hành Hệ thống ERP', category: 'Dịch vụ ERP', price: 9500000, stock: 50 }
];

const PRODUCT_FEATURES = {
  PKG01: {
    shortName: 'One.POS',
    unit: 'năm',
    audience: 'Chuỗi cửa hàng bán lẻ, siêu thị mini, F&B, thời trang, nhà thuốc',
    highlights: [
      'Bán hàng & tính tiền nhanh tại quầy, quét mã vạch, in hóa đơn & thanh toán VietQR',
      'Quản lý tồn kho đa chi nhánh theo thời gian thực, cảnh báo sắp hết hàng',
      'Báo cáo doanh thu theo ca làm việc, nhân viên thu ngân và lợi nhuận tức thì',
      'Mua bản quyền xong mở chạy ngay trên Web POS trong Kho ứng dụng'
    ]
  },
  PKG02: {
    shortName: 'One.DMS',
    unit: 'gói',
    audience: 'Nhà sản xuất, Nhà phân phối (NPP), Tổng đại lý ngành FMCG, dược phẩm, vật liệu',
    highlights: [
      'Điều hành xuyên suốt chuỗi cung ứng từ Nhà sản xuất → NPP → Đại lý → Điểm bán',
      'Giám sát tuyến bán hàng (MCP) và check-in định vị GPS của đội ngũ Salesman',
      'Duyệt đơn đặt hàng NPP tự động, quản lý công nợ, khuyến mãi trưng bày & KPI tuyến'
    ]
  },
  PKG03: {
    shortName: 'One.CRM',
    unit: 'năm',
    audience: 'Doanh nghiệp bán lẻ, dịch vụ, B2B/B2C muốn tăng tỷ lệ khách quay lại',
    highlights: [
      'Quản lý hồ sơ khách hàng 360 độ, lịch sử mua hàng và phân hạng thành viên VIP',
      'Tích điểm đổi quà Loyalty, quản lý voucher & nhắc lịch chăm sóc tự động',
      'Gửi chiến dịch CSKH đa kênh qua Zalo ZNS, SMS Brandname và Email'
    ]
  },
  PKG04: {
    shortName: 'One.EAM',
    unit: 'gói',
    audience: 'Nhà máy sản xuất, chuỗi bệnh viện, tòa nhà, doanh nghiệp hạ tầng & logistics',
    highlights: [
      'Quản lý vòng đời tài sản, thiết bị, mã QR kiểm kê & khấu hao tự động',
      'Lập lịch bảo trì phòng ngừa (PM), theo dõi lệnh công việc & vật tư thay thế',
      'Đạt giải thưởng Sao Khuê, tối ưu chi phí vận hành & giảm thời gian dừng máy'
    ]
  },
  PKG05: {
    shortName: 'One.Ecommerce',
    unit: 'gói',
    audience: 'Doanh nghiệp bán hàng online B2B/B2C & đa kênh Omnichannel',
    highlights: [
      'Website thương mại điện tử đồng bộ tồn kho & đơn hàng trực tiếp với One.POS / ERP',
      'Tích hợp cổng thanh toán trực tuyến VietQR, thẻ ngân hàng và đơn vị vận chuyển',
      'Hỗ trợ chương trình flash sale, mã giảm giá và quản lý đại lý đặt hàng online'
    ]
  },
  HW01: {
    shortName: 'Combo Máy POS + One.POS',
    unit: 'bộ',
    audience: 'Cửa hàng mở mới cần trọn gói phần cứng + phần mềm dùng ngay',
    highlights: [
      'Máy POS cảm ứng 2 màn hình chuyên dụng (màn hình thu ngân + màn hình phụ hiển thị QR cho khách)',
      'Tặng kèm bản quyền phần mềm One.POS sẵn sàng bán hàng ngay khi bàn giao',
      'Hỗ trợ cài đặt, kết nối máy in bill, két tiền & máy quét mã vạch tận nơi'
    ]
  },
  ERP01: {
    shortName: 'Tư vấn & Triển khai SAP / Oracle ERP',
    unit: 'gói',
    audience: 'Doanh nghiệp quy mô vừa và lớn cần chuẩn hóa quản trị tổng thể',
    highlights: [
      'Khảo sát hiện trạng, thiết kế Blueprint quy trình chuẩn quốc tế (SAP S/4HANA, Oracle EBS)',
      'Đội ngũ 50+ chuyên gia nghiệp vụ (30%) & kỹ sư kỹ thuật (70%) giàu kinh nghiệm thực chiến',
      'Quy trình triển khai 5 bước minh bạch, đào tạo chuyển giao & Go-Live an toàn'
    ]
  },
  ERP02: {
    shortName: 'Kiểm tra & Bảo trì Hệ thống ERP (SLA 24/7)',
    unit: 'gói',
    audience: 'Doanh nghiệp đang vận hành SAP / Oracle / ERP cần tối ưu hiệu năng & ổn định',
    highlights: [
      'Đánh giá sức khỏe hệ thống, tối ưu tốc độ CSDL và rà soát lỗ hổng phân quyền',
      'Cam kết SLA hỗ trợ kỹ thuật 24/7, xử lý sự cố khẩn cấp nhanh chóng',
      'Nâng cấp phiên bản, vá lỗi định kỳ và hỗ trợ khóa sổ tài chính cuối tháng/quý'
    ]
  }
};

function normalizeVi(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9.\-/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatVnd(n) {
  return Number(n || 0).toLocaleString('vi-VN') + ' ₫';
}

async function getLiveProducts(pool) {
  if (!pool) return FALLBACK_PRODUCTS;
  try {
    const r = await pool.query(
      'SELECT id, app_type AS "appType", name, category, price, stock FROM products ORDER BY id ASC'
    );
    if (r.rows && r.rows.length > 0) return r.rows;
  } catch {
    // Fallback khi chưa bật PostgreSQL
  }
  return FALLBACK_PRODUCTS;
}

function detectMentionedProducts(normText, products) {
  const matchers = [
    { id: 'HW01', re: /\b(hw01|may pos|phan cung|thiet bi pos|cam ung|2 man hinh|combo pos)\b/ },
    { id: 'PKG01', re: /\b(pkg01|one\.?pos|ban le|thu ngan|pos)\b/ },
    { id: 'PKG02', re: /\b(pkg02|one\.?dms|dms|phan phoi|dai ly|npp|salesman|gps)\b/ },
    { id: 'PKG03', re: /\b(pkg03|one\.?crm|crm|cskh|cham soc khach|tich diem|loyalty|zns)\b/ },
    { id: 'PKG04', re: /\b(pkg04|one\.?eam|eam|tai san|bao tri thiet bi)\b/ },
    { id: 'PKG05', re: /\b(pkg05|one\.?ecommerce|ecommerce|thuong mai dien tu|web ban hang|ban hang online)\b/ },
    { id: 'ERP02', re: /\b(erp02|bao tri erp|van hanh erp|kiem tra erp|danh gia erp|sla)\b/ },
    { id: 'ERP01', re: /\b(erp01|sap|oracle|s\/4hana|ebs|chuyen doi so|trien khai erp|\berp\b)\b/ }
  ];

  const foundIds = [];
  for (const m of matchers) {
    if (m.re.test(normText)) {
      // Nếu nhắc cụ thể HW01 (máy POS) và không nhắc riêng phần mềm PKG01 -> tránh đếm trùng cả 2 trừ khi nhắc cả 2
      if (m.id === 'PKG01' && foundIds.includes('HW01') && !/\b(pkg01|phan mem one\.?pos|goi pro)\b/.test(normText)) {
        continue;
      }
      foundIds.push(m.id);
    }
  }

  return foundIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
}

function extractQuantity(normText) {
  const m = normText.match(/\b(\d{1,2})\s*(goi|bo|may|chi nhanh|cua hang|nam|license|tai khoan|sp|san pham)\b/);
  if (m) {
    const q = parseInt(m[1], 10);
    if (q >= 1 && q <= 99) return q;
  }
  return 1;
}

function buildQuoteReply(matchedProducts, normText) {
  const qty = extractQuantity(normText);
  const hasOnebs10 = /\bonebs10\b/.test(normText) || /\b10%/.test(normText);
  const hasVip500 = /\bvip500\b/.test(normText) || /\b500k\b/.test(normText);

  let subtotal = 0;
  const rows = matchedProducts.map((p) => {
    const lineTotal = Number(p.price) * qty;
    subtotal += lineTotal;
    return `| **${p.id}** | ${p.name} | ${qty} | ${formatVnd(p.price)} | **${formatVnd(lineTotal)}** |`;
  });

  // Tự chọn mã ưu đãi lợi nhất nếu khách nhắc "mã giảm giá" mà không chỉ định rõ
  let promoLabel = '';
  let discount = 0;
  if (hasOnebs10) {
    discount = Math.round(subtotal * 0.1);
    promoLabel = 'ONEBS10 (-10%)';
  } else if (hasVip500) {
    discount = Math.min(500000, subtotal);
    promoLabel = 'VIP500 (-500.000 ₫)';
  } else if (/(giam gia|ma uu dai|khuyen mai|voucher)/.test(normText)) {
    const d10 = Math.round(subtotal * 0.1);
    if (d10 >= 500000) {
      discount = d10;
      promoLabel = 'ONEBS10 (-10%, lợi nhất)';
    } else {
      discount = Math.min(500000, subtotal);
      promoLabel = 'VIP500 (-500.000 ₫, lợi nhất)';
    }
  }

  const afterDiscount = Math.max(0, subtotal - discount);
  const vat = Math.round(afterDiscount * 0.08);
  const grandTotal = afterDiscount + vat;

  const lines = [
    `### 🧾 Bảng dự toán chi phí OneBS`,
    '',
    '| Mã | Sản phẩm / Dịch vụ | SL | Đơn giá | Thành tiền |',
    '| :--- | :--- | :---: | ---: | ---: |',
    ...rows,
    '',
    `- **Tạm tính:** ${formatVnd(subtotal)}`
  ];

  if (discount > 0) {
    lines.push(`- **Ưu đãi áp dụng (${promoLabel}):** -${formatVnd(discount)}`);
  } else {
    const bestPromo = Math.round(subtotal * 0.1) >= 500000 ? '`ONEBS10` (giảm 10%)' : '`VIP500` (giảm 500.000 ₫)';
    lines.push(`- **Gợi ý tiết kiệm:** Nhập mã ${bestPromo} tại Giỏ hàng để giảm ngay chi phí!`);
  }
  lines.push(`- **Thuế GTGT (VAT 8%):** ${formatVnd(vat)}`);
  lines.push(`- **Tổng thanh toán dự kiến:** **${formatVnd(grandTotal)}**`);

  const actions = matchedProducts.slice(0, 2).map((p) => ({
    label: `🛒 Mua ${PRODUCT_FEATURES[p.id]?.shortName || p.id}`,
    type: 'order',
    productId: p.id
  }));
  actions.push({ label: '🧾 Mở Giỏ hàng', type: 'navigate', url: '/giohang' });

  return {
    reply: lines.join('\n'),
    actions,
    suggestions: [
      `Tính giá ${PRODUCT_FEATURES[matchedProducts[0].id]?.shortName || 'One.POS'} áp mã ONEBS10`,
      'Hướng dẫn thanh toán VietQR',
      'Đặt lịch Demo tư vấn 1-1'
    ]
  };
}

function buildProductDetailReply(product) {
  const feat = PRODUCT_FEATURES[product.id] || {
    shortName: product.name,
    unit: 'gói',
    audience: 'Doanh nghiệp chuyển đổi số',
    highlights: ['Giải pháp chính hãng từ Công ty Cổ phần OneBS, hỗ trợ kỹ thuật 24/7.']
  };

  const reply = [
    `### 💡 ${feat.shortName} (${product.id})`,
    `**${product.name}**`,
    '',
    `- **Giá niêm yết:** **${formatVnd(product.price)}** / ${feat.unit}`,
    `- **Tình trạng kho:** Còn **${product.stock}** bản quyền / bộ sẵn sàng kích hoạt`,
    `- **Phù hợp cho:** ${feat.audience}`,
    '',
    '**Tính năng nổi bật:**',
    ...feat.highlights.map((h) => `- ${h}`),
    '',
    `> 🎁 Áp mã **\`ONEBS10\`** (giảm 10%) hoặc **\`VIP500\`** (giảm 500.000 ₫) ngay tại trang Giỏ hàng!`
  ].join('\n');

  return {
    reply,
    actions: [
      { label: `🔍 Xem chi tiết ${feat.shortName}`, type: 'detail', productId: product.id },
      { label: `🛒 Đặt mua ngay`, type: 'order', productId: product.id },
      { label: '💬 Tư vấn triển khai', type: 'contact', channel: 'ZALO', topic: product.name }
    ],
    suggestions: [
      `Tính giá 2 gói ${feat.shortName} áp mã ONEBS10`,
      'Xem toàn bộ bảng giá OneBS',
      'So sánh One.POS, One.DMS và One.CRM'
    ]
  };
}

async function handleOrderLookup(normText, rawMessage, userId, pool) {
  const codeMatch = String(rawMessage || '').toUpperCase().match(/ONEBS-[A-Z0-9]{4,12}/);
  const statusMap = {
    paid: '✅ Đã thanh toán & kích hoạt',
    pending_approval: '🟡 Đang chờ nhân viên duyệt',
    rejected: '❌ Đã từ chối'
  };

  if (codeMatch && pool) {
    const orderCode = codeMatch[0];
    try {
      const r = await pool.query(
        `SELECT o.order_code AS "orderCode", o.total, o.payment_method AS "paymentMethod",
                o.status, TO_CHAR(o.created_at, 'DD/MM/YYYY HH24:MI') AS "time",
                COALESCE(JSON_AGG(JSON_BUILD_OBJECT('name', p.name, 'qty', oi.qty, 'status', oi.status))
                  FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
         FROM orders o
         LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.deleted_at IS NULL
         LEFT JOIN products p ON oi.product_id = p.id
         WHERE UPPER(o.order_code) = UPPER($1) AND o.deleted_at IS NULL
         GROUP BY o.id`,
        [orderCode]
      );
      if (r.rows.length > 0) {
        const ord = r.rows[0];
        const itemsText = (ord.items || [])
          .map((it) => `- ${it.name} (SL: **${it.qty}**, trạng thái: \`${it.status}\`)`)
          .join('\n');
        return {
          reply: [
            `### 📦 Kết quả tra cứu đơn hàng \`${ord.orderCode}\``,
            `- **Trạng thái:** ${statusMap[ord.status] || ord.status}`,
            `- **Tổng thanh toán:** **${formatVnd(ord.total)}** (${ord.paymentMethod})`,
            `- **Thời gian đặt:** ${ord.time}`,
            '',
            '**Sản phẩm trong đơn:**',
            itemsText || '- (Không có sản phẩm)'
          ].join('\n'),
          actions: [
            { label: '📦 Mở trang Đơn hàng & Kho Ứng dụng', type: 'navigate', url: '/donhang' },
            { label: '📞 Hỗ trợ đơn hàng', type: 'contact', channel: 'PHONE', topic: `Hỗ trợ đơn ${ord.orderCode}` }
          ],
          suggestions: ['Xem bảng giá OneBS', 'Hướng dẫn kích hoạt ứng dụng', 'Liên hệ nhân viên hỗ trợ']
        };
      }
      return {
        reply: `Không tìm thấy đơn hàng có mã **\`${orderCode}\`** trên hệ thống PostgreSQL. Bạn vui lòng kiểm tra lại mã đơn hoặc vào trang **Đơn hàng của tôi** để xem đầy đủ danh sách.`,
        actions: [{ label: '📦 Mở trang Đơn hàng', type: 'navigate', url: '/donhang' }],
        suggestions: ['Kiểm tra đơn hàng của tôi', 'Liên hệ Hotline 0912.381.828']
      };
    } catch {
      // fallback nếu DB không kết nối
    }
  }

  if (userId && pool) {
    try {
      const r = await pool.query(
        `SELECT order_code AS "orderCode", total, status, TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') AS "time"
         FROM orders
         WHERE user_id = $1 AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 5`,
        [Number(userId)]
      );
      if (r.rows.length > 0) {
        const rows = r.rows
          .map((o) => `| \`${o.orderCode}\` | ${formatVnd(o.total)} | ${statusMap[o.status] || o.status} | ${o.time} |`)
          .join('\n');
        return {
          reply: [
            `### 📦 5 đơn hàng gần nhất của tài khoản bạn`,
            '',
            '| Mã đơn | Tổng tiền | Trạng thái | Thời gian |',
            '| :--- | ---: | :--- | :--- |',
            rows,
            '',
            'Bạn có thể gửi mã đơn cụ thể (VD: `ONEBS-123456`) để xem chi tiết từng sản phẩm.'
          ].join('\n'),
          actions: [{ label: '📦 Quản lý Đơn hàng & License', type: 'navigate', url: '/donhang' }],
          suggestions: ['Xem bảng giá sản phẩm', 'Mã khuyến mãi OneBS', 'Đặt lịch Demo hỗ trợ']
        };
      }
      return {
        reply: 'Tài khoản của bạn hiện chưa có đơn hàng nào trên hệ thống. Bạn muốn khám phá bảng giá sản phẩm OneBS không?',
        actions: [{ label: '🛒 Khám phá Sản phẩm', type: 'navigate', url: '/sanpham' }],
        suggestions: ['Xem bảng giá OneBS', 'Tư vấn gói cho cửa hàng bán lẻ']
      };
    } catch {
      // fallback
    }
  }

  return {
    reply: [
      '### 📦 Tra cứu Đơn hàng & Kho Bản quyền OneBS',
      'Bạn có thể tra cứu theo 2 cách:',
      '1. **Nhập trực tiếp mã đơn** vào khung chat này (VD: `ONEBS-123456`).',
      '2. **Đăng nhập tài khoản** rồi mở mục **Đơn hàng của tôi (`/donhang`)** để xem toàn bộ License Key và khởi chạy trực tiếp One.POS / One.DMS / One.CRM.',
      '',
      '*Lưu ý: Đơn hàng do Khách hàng đặt sẽ có trạng thái **Chờ duyệt** và được Nhân viên kích hoạt bản quyền ngay sau khi xác nhận thanh toán.*'
    ].join('\n'),
    actions: [
      { label: '📦 Mở trang Đơn hàng', type: 'navigate', url: '/donhang' },
      { label: '🔐 Đăng nhập tài khoản', type: 'auth' }
    ],
    suggestions: ['Tài khoản dùng thử là gì?', 'Hướng dẫn thanh toán VietQR', 'Xem bảng giá OneBS']
  };
}

async function handleDemoBooking(rawMessage, normText, userId, userName, pool) {
  const phoneMatch = String(rawMessage || '').match(/(0|\+84)\d{8,10}/);
  const emailMatch = String(rawMessage || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const contactInfo = phoneMatch?.[0] || emailMatch?.[0] || '';

  if (contactInfo) {
    let ticketId = null;
    if (pool) {
      try {
        const ins = await pool.query(
          `INSERT INTO support_requests (user_id, channel, full_name, contact_info, topic, message)
           VALUES ($1, 'CHATBOT', $2, $3, 'Đặt lịch Demo qua Chatbot', $4)
           RETURNING id`,
          [userId || null, userName || 'Khách hàng Chatbot', contactInfo, String(rawMessage).slice(0, 500)]
        );
        ticketId = ins.rows[0]?.id || null;
      } catch {
        // Fallback nếu DB chưa kết nối
      }
    }

    return {
      reply: [
        `### ✅ Đã tiếp nhận yêu cầu Tư vấn & Demo${ticketId ? ` (#${ticketId})` : ''}!`,
        `- **Thông tin liên hệ:** \`${contactInfo}\``,
        `- **Nội dung:** ${String(rawMessage).trim()}`,
        '',
        'Đội ngũ chuyên gia OneBS sẽ liên hệ với bạn trong vòng **15 phút** (hoặc bạn có thể gọi trực tiếp Hotline **0912.381.828**).'
      ].join('\n'),
      actions: [
        { label: '💬 Chat Zalo ngay', type: 'contact', channel: 'ZALO', topic: 'Đặt lịch Demo 1-1' },
        { label: '📄 Mở trang Liên hệ', type: 'navigate', url: '/lienhe' }
      ],
      suggestions: ['Xem bảng giá OneBS', 'Mã giảm giá hiện có', 'Giới thiệu về công ty OneBS']
    };
  }

  return {
    reply: [
      '### 📅 Đặt lịch Demo & Tư vấn 1-1 miễn phí',
      'Bạn chỉ cần nhắn **Số điện thoại hoặc Email** kèm giải pháp quan tâm ngay tại đây (VD: *`Đặt lịch demo One.POS - 0912345678`*), Chatbot sẽ tự động tạo phiếu tư vấn gửi tới đội ngũ kỹ sư OneBS!',
      '',
      'Hoặc bấm nút bên dưới để mở biểu mẫu liên hệ nhanh:'
    ].join('\n'),
    actions: [
      { label: '📨 Mở Form Tư vấn Nhanh', type: 'contact', channel: 'EMAIL', topic: 'Tư vấn Giải pháp & Báo giá ERP' },
      { label: '💬 Kết nối Zalo OA', type: 'contact', channel: 'ZALO', topic: 'Hệ thống Bán lẻ One.POS' }
    ],
    suggestions: ['Đặt lịch demo One.POS - 0912345678', 'Xem bảng giá OneBS', 'Số hotline của OneBS']
  };
}

async function generateChatbotReply({ message, userId, userName, pool }) {
  const raw = String(message || '').trim();
  const norm = normalizeVi(raw);
  const products = await getLiveProducts(pool);

  // 1. Lời chào / Mở đầu
  if (/^(xin chao|chao|hello|hi|hey|alo|chao ban|chao bot|start|bat dau|help|tro giup|huong dan)$/.test(norm)) {
    return {
      reply: [
        `Xin chào${userName ? ` **${userName}**` : ''}! 👋 Tôi là **Chatbot Tư vấn Tự động OneBS** (hoạt động 24/7).`,
        '',
        'Tôi có thể hỗ trợ bạn ngay lập tức:',
        '- 💰 **Xem bảng giá & tính dự toán** (tự động áp mã giảm giá `ONEBS10`, `VIP500`)',
        '- 💻 **Tư vấn chọn phần mềm** (`One.POS`, `One.DMS`, `One.CRM`, `One.EAM`, `One.Ecommerce`, `SAP/Oracle ERP`)',
        '- 📦 **Tra cứu đơn hàng & bản quyền** (nhập mã `ONEBS-xxxxxx` hoặc xem đơn của bạn)',
        '- 📅 **Đặt lịch Demo 1-1** & kết nối kỹ sư hỗ trợ 24/7',
        '',
        'Bạn đang quan tâm tới nội dung nào?'
      ].join('\n'),
      actions: [
        { label: '💰 Xem Bảng giá', type: 'prompt', text: 'Xem toàn bộ bảng giá OneBS' },
        { label: '🛒 Khám phá Sản phẩm', type: 'navigate', url: '/sanpham' },
        { label: '📅 Đặt lịch Demo', type: 'contact', channel: 'ZALO', topic: 'Tư vấn Giải pháp OneBS' }
      ],
      suggestions: [
        'Xem toàn bộ bảng giá OneBS',
        'So sánh One.POS, One.DMS và One.CRM',
        'Mã giảm giá OneBS hiện có',
        'Kiểm tra đơn hàng của tôi'
      ]
    };
  }

  // 2. Tra cứu đơn hàng (có mã ONEBS-xxxx hoặc hỏi đơn hàng/license)
  if (/ONEBS-[A-Z0-9]{4,12}/i.test(raw) || /(tra cuu don|kiem tra don|don hang cua toi|tinh trang don|trang thai don|license key|kho ung dung|duyet don)/.test(norm)) {
    return handleOrderLookup(norm, raw, userId, pool);
  }

  // 3. Đặt lịch demo / để lại SĐT
  if (/(dat lich|demo|hen tu van|goi lai cho toi|lien he lai)/.test(norm) || /(0|\+84)\d{8,10}/.test(raw)) {
    return handleDemoBooking(raw, norm, userId, userName, pool);
  }

  // 4. Phát hiện các sản phẩm cụ thể được nhắc tới
  const mentioned = detectMentionedProducts(norm, products);

  // 4a. So sánh nhiều sản phẩm
  if (/so sanh/.test(norm) && (mentioned.length >= 2 || /(san pham|phan mem|goi)/.test(norm))) {
    const list = mentioned.length >= 2 ? mentioned : products.filter((p) => ['PKG01', 'PKG02', 'PKG03'].includes(p.id));
    const tableRows = list
      .map((p) => {
        const f = PRODUCT_FEATURES[p.id];
        return `| **${f?.shortName || p.id}** | ${formatVnd(p.price)} | ${f?.audience || p.category} |`;
      })
      .join('\n');

    return {
      reply: [
        '### 📊 So sánh nhanh các Giải pháp OneBS',
        '',
        '| Giải pháp | Giá niêm yết | Đối tượng phù hợp nhất |',
        '| :--- | ---: | :--- |',
        tableRows,
        '',
        '**Lời khuyên chọn nhanh:**',
        '- Có cửa hàng bán lẻ / thu ngân tại quầy → chọn **One.POS** (hoặc **Combo Máy POS**).',
        '- Có đội sales đi tuyến, quản lý NPP / đại lý → chọn **One.DMS**.',
        '- Muốn tích điểm thành viên VIP, gửi Zalo ZNS chăm sóc khách → kết hợp **One.CRM**.'
      ].join('\n'),
      actions: [
        { label: '🛒 Xem trang Sản phẩm', type: 'navigate', url: '/sanpham' },
        { label: '🧮 Tính giá One.POS + One.CRM', type: 'prompt', text: 'Tính giá One.POS và One.CRM áp mã ONEBS10' }
      ],
      suggestions: ['Chi tiết One.POS', 'Chi tiết One.DMS', 'Chi tiết One.CRM', 'Xem toàn bộ bảng giá OneBS']
    };
  }

  // 4b. Tính báo giá / dự toán (nhắc số lượng, nhiều sản phẩm, hoặc hỏi tính giá + mã giảm)
  const asksQuote =
    /(tinh gia|du toan|tong chi phi|tong tien|bao nhieu tien|ap ma|sau giam|sau ma|onebs10|vip500)/.test(norm) ||
    extractQuantity(norm) > 1 ||
    mentioned.length >= 2;

  if (mentioned.length > 0 && asksQuote) {
    return buildQuoteReply(mentioned, norm);
  }

  // 4c. Xem chi tiết 1 sản phẩm cụ thể
  if (mentioned.length === 1) {
    return buildProductDetailReply(mentioned[0]);
  }

  // 5. Xem toàn bộ bảng giá / danh mục sản phẩm
  if (/(bang gia|bao gia|gia ca|san pham|danh muc|cac goi|co nhung phan mem nao|dich vu gi)/.test(norm)) {
    const rows = products
      .map((p) => `| \`${p.id}\` | **${p.name}** | ${formatVnd(p.price)} | ${p.stock} |`)
      .join('\n');

    return {
      reply: [
        '### 💰 Bảng giá Hệ sinh thái Phần mềm & Dịch vụ OneBS',
        '',
        '| Mã | Sản phẩm / Dịch vụ | Giá niêm yết | Sẵn có |',
        '| :--- | :--- | ---: | :---: |',
        rows,
        '',
        '> 🎁 **Ưu đãi:** Nhập mã **`ONEBS10`** (giảm 10%) hoặc **`VIP500`** (giảm 500.000 ₫) tại trang Giỏ hàng. Bạn có thể nhắn *"Tính giá 2 gói One.POS áp mã ONEBS10"* để xem dự toán chi tiết!'
      ].join('\n'),
      actions: [
        { label: '🛒 Mở trang Sản phẩm', type: 'navigate', url: '/sanpham' },
        { label: '💼 Xem Dịch vụ ERP', type: 'navigate', url: '/dichvu' },
        { label: '🧾 Mở Giỏ hàng', type: 'navigate', url: '/giohang' }
      ],
      suggestions: [
        'Chi tiết phần mềm One.POS',
        'Tính giá One.POS và One.CRM áp mã ONEBS10',
        'Tư vấn chọn gói phù hợp',
        'Hướng dẫn thanh toán VietQR'
      ]
    };
  }

  // 6. Tư vấn chọn gói theo mô hình kinh doanh
  if (/(tu van|nen chon|phu hop|mo hinh|cua hang|sieu thi|quan cafe|nha hang|doanh nghiep|f&b|nha may)/.test(norm)) {
    let focus = '';
    let recIds = ['PKG01', 'PKG03'];
    if (/(sieu thi|cua hang|quan|cafe|f&b|nha hang|ban le|shop)/.test(norm)) {
      focus = 'Mô hình **Cửa hàng bán lẻ / Siêu thị mini / F&B**';
      recIds = ['PKG01', 'HW01', 'PKG03'];
    } else if (/(nha may|san xuat|thiet bi|may moc|kho bai|tai san)/.test(norm)) {
      focus = 'Mô hình **Nhà máy / Sản xuất / Quản trị tài sản**';
      recIds = ['PKG04', 'ERP01'];
    } else if (/(phan phoi|dai ly|npp|fmcg|ban buon)/.test(norm)) {
      focus = 'Mô hình **Phân phối / Tổng đại lý / Bán buôn**';
      recIds = ['PKG02', 'PKG03'];
    } else {
      focus = 'Doanh nghiệp đang **Chuyển đổi số toàn diện**';
      recIds = ['PKG01', 'PKG02', 'ERP01'];
    }

    const recList = recIds
      .map((id) => products.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => `- **${PRODUCT_FEATURES[p.id]?.shortName || p.name}** (\`${p.id}\`): **${formatVnd(p.price)}** — ${PRODUCT_FEATURES[p.id]?.highlights?.[0] || ''}`)
      .join('\n');

    return {
      reply: [
        `### 🎯 Gợi ý giải pháp tối ưu cho ${focus}`,
        '',
        recList,
        '',
        'Bạn có thể cho tôi biết **số lượng chi nhánh/người dùng** để tôi tính báo giá chính xác kèm ưu đãi nhé!'
      ].join('\n'),
      actions: [
        ...recIds.slice(0, 2).map((id) => ({
          label: `🔍 Chi tiết ${PRODUCT_FEATURES[id]?.shortName || id}`,
          type: 'detail',
          productId: id
        })),
        { label: '📅 Đặt lịch Demo', type: 'contact', channel: 'ZALO', topic: 'Tư vấn giải pháp OneBS' }
      ],
      suggestions: ['Xem toàn bộ bảng giá OneBS', 'Mã giảm giá hiện có', 'Đặt lịch Demo miễn phí']
    };
  }

  // 7. Khuyến mãi / Mã giảm giá
  if (/(khuyen mai|giam gia|ma uu dai|voucher|coupon|code giam)/.test(norm)) {
    return {
      reply: [
        '### 🎁 Mã ưu đãi & Khuyến mãi OneBS đang áp dụng',
        '',
        '| Mã ưu đãi | Mức giảm | Gợi ý áp dụng |',
        '| :--- | :--- | :--- |',
        '| **`ONEBS10`** | **Giảm 10%** tổng đơn hàng | Lợi nhất cho đơn từ **5.000.000 ₫** trở lên (VD: One.DMS, One.EAM, Combo POS, ERP) |',
        '| **`VIP500`** | **Giảm thẳng 500.000 ₫** | Lợi nhất cho đơn dưới **5.000.000 ₫** (VD: One.POS 3.6tr, One.CRM 4.8tr) |',
        '',
        'Chỉ cần thêm sản phẩm vào **Giỏ hàng** và nhập mã tại ô *Mã khuyến mãi* để áp dụng ngay!'
      ].join('\n'),
      actions: [
        { label: '🧾 Mở Giỏ hàng áp mã ngay', type: 'navigate', url: '/giohang' },
        { label: '🛒 Chọn sản phẩm', type: 'navigate', url: '/sanpham' }
      ],
      suggestions: ['Tính giá One.POS áp mã VIP500', 'Tính giá One.DMS áp mã ONEBS10', 'Hướng dẫn thanh toán VietQR']
    };
  }

  // 8. Thanh toán & VietQR
  if (/(thanh toan|vietqr|chuyen khoan|ngan hang|mb bank|quet ma|the ngan hang|tien mat|vat|hoa don)/.test(norm)) {
    return {
      reply: [
        '### 💳 Phương thức Thanh toán tại OneBS',
        'Hệ thống hỗ trợ **3 hình thức thanh toán trực tuyến & linh hoạt**:',
        '1. **📱 Quét mã VietQR (NAPAS 24/7):** Chuyển khoản trực tiếp tới **CÔNG TY CỔ PHẦN ONEBS — MB Bank (STK: `0909888999`)**, tự động đối soát nhanh.',
        '2. **💳 Thẻ Ngân hàng:** Hỗ trợ Visa / MasterCard / Napas nội địa.',
        '3. **💵 Tiền mặt:** Thanh toán trực tiếp tại văn phòng hoặc khi bàn giao thiết bị POS.',
        '',
        '- Giá tại Giỏ hàng áp dụng **Thuế GTGT (VAT 8%)** và hỗ trợ xuất hóa đơn điện tử đầy đủ cho doanh nghiệp.',
        '- Sau khi hoàn tất, đơn hàng của khách hàng sẽ được Nhân viên xác nhận và kích hoạt **License Key** ngay tại mục `/donhang`.'
      ].join('\n'),
      actions: [
        { label: '🧾 Tới trang Giỏ hàng & Thanh toán', type: 'navigate', url: '/giohang' },
        { label: '📦 Xem Đơn hàng của tôi', type: 'navigate', url: '/donhang' }
      ],
      suggestions: ['Mã giảm giá OneBS hiện có', 'Kiểm tra đơn hàng của tôi', 'Liên hệ Hotline hỗ trợ']
    };
  }

  // 9. Thông tin Công ty OneBS / Sao Khuê / Quy trình
  if (/(gioi thieu|ve onebs|cong ty|tru so|dia chi|o dau|sao khue|doi ngu|quy mo|quy trinh|uy tin)/.test(norm)) {
    return {
      reply: [
        '### 🏢 Giới thiệu Công ty Cổ phần OneBS',
        '*"Your innovative companion"* — Đồng hành chuyển đổi số toàn diện cho doanh nghiệp Việt.',
        '',
        '- **📍 Trụ sở chính:** Số 2 Nguyễn Hoàng, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội.',
        '- **👥 Đội ngũ:** **50+ chuyên gia & kỹ sư** (30% chuyên gia tư vấn nghiệp vụ ERP/quản trị, 70% kỹ sư phát triển & triển khai hệ thống).',
        '- **🏆 Thành tựu:** Giải thưởng **Sao Khuê 2025** cho hệ sinh thái giải pháp quản trị doanh nghiệp.',
        '- **⚙️ Năng lực cốt lõi:** Triển khai SAP S/4HANA, Oracle EBS và hệ sinh thái phần mềm Make-in-Vietnam (`One.POS`, `One.DMS`, `One.CRM`, `One.EAM`, `One.Ecommerce`) theo quy trình 5 bước bài bản.'
      ].join('\n'),
      actions: [
        { label: '🏢 Xem trang Giới thiệu', type: 'navigate', url: '/gioithieu' },
        { label: '💼 Xem Dịch vụ ERP', type: 'navigate', url: '/dichvu' }
      ],
      suggestions: ['Xem toàn bộ bảng giá OneBS', 'Số hotline & Zalo của OneBS', 'Đặt lịch Demo miễn phí']
    };
  }

  // 10. Liên hệ / Hotline / Zalo / Email
  if (/(lien he|hotline|so dien thoai|sdt|zalo|email|ho tro|tong dai|gap nhan vien|cham soc)/.test(norm)) {
    return {
      reply: [
        '### 📞 Kênh Liên hệ & Hỗ trợ 24/7 OneBS',
        '- **☎️ Hotline:** `0912.381.828` / `0982.300.211`',
        '- **💬 Zalo OA / Kỹ thuật 24/7:** `0912.381.828`',
        '- **✉️ Email:** `Hongth@onebs.vn`',
        '- **📍 Địa chỉ:** Số 2 Nguyễn Hoàng, Mỹ Đình 2, Nam Từ Liêm, Hà Nội',
        '',
        'Bạn cũng có thể bấm nút bên dưới để mở hộp thoại liên hệ nhanh hoặc nhắn thẳng SĐT tại đây để kỹ sư gọi lại!'
      ].join('\n'),
      actions: [
        { label: '💬 Mở Zalo / Form Liên hệ', type: 'contact', channel: 'ZALO', topic: 'Hỗ trợ Kỹ thuật & Tư vấn 24/7' },
        { label: '📞 Gọi Hotline', type: 'contact', channel: 'PHONE', topic: 'Hỗ trợ Trực tiếp' },
        { label: '📄 Trang Liên hệ', type: 'navigate', url: '/lienhe' }
      ],
      suggestions: ['Đặt lịch Demo miễn phí', 'Xem bảng giá OneBS', 'Giới thiệu về công ty OneBS']
    };
  }

  // 11. Tài khoản / Đăng nhập / Đăng ký / Phân quyền
  if (/(dang nhap|dang ky|tai khoan|mat khau|dung thu|nhan vien|admin|phan quyen|login|account)/.test(norm)) {
    return {
      reply: [
        '### 🔐 Hệ thống Tài khoản & Phân quyền 3 Vai trò OneBS',
        'Website phân tách rõ 3 cổng làm việc:',
        '- **👤 Khách hàng (`/`):** Đăng ký/đăng nhập trực tiếp trên Header để mua sản phẩm, quản lý License Key và chạy ứng dụng tại `/donhang`. *(Tài khoản mẫu: `thungan01` / `OnePos@2025`)*',
        '- **🧑‍💼 Nhân viên (`/nhanvien`):** Duyệt đơn hàng chờ kích hoạt & xử lý phiếu yêu cầu tư vấn.',
        '- **🛡️ Quản trị viên (`/admin`):** Quản trị doanh thu, bảng giá tồn kho, phân quyền và nhật ký đối soát `order_history`.',
        '',
        'Bạn cần đăng nhập ngay chứ?'
      ].join('\n'),
      actions: [
        { label: '🔐 Mở cửa sổ Đăng nhập', type: 'auth' },
        { label: '📦 Xem Đơn hàng của tôi', type: 'navigate', url: '/donhang' }
      ],
      suggestions: ['Kiểm tra đơn hàng của tôi', 'Xem bảng giá OneBS', 'Hướng dẫn thanh toán VietQR']
    };
  }

  // 12. Cảm ơn / Tạm biệt
  if (/(cam on|thank|ok|tuyet voi|tam biet|bye)/.test(norm) && norm.length <= 36) {
    return {
      reply: 'Rất vui được hỗ trợ bạn! 😊 Nếu cần báo giá, tra cứu đơn hàng hoặc đặt lịch Demo bất cứ lúc nào, bạn cứ nhắn cho tôi nhé.',
      actions: [
        { label: '🛒 Khám phá Sản phẩm', type: 'navigate', url: '/sanpham' },
        { label: '💬 Liên hệ Kỹ sư 24/7', type: 'contact', channel: 'ZALO', topic: 'Tư vấn giải pháp OneBS' }
      ],
      suggestions: ['Xem toàn bộ bảng giá OneBS', 'Mã giảm giá hiện có', 'Đặt lịch Demo miễn phí']
    };
  }

  // 13. Fallback thông minh: gợi ý đúng các chủ đề chatbot hỗ trợ
  return {
    reply: [
      `Tôi đã ghi nhận câu hỏi: *"${raw.slice(0, 120)}"*.`,
      '',
      'Hiện tôi là **Chatbot hỗ trợ chuyên biệt của hệ thống OneBS**, bạn có thể hỏi nhanh các chủ đề sau hoặc bấm nút gợi ý bên dưới:',
      '- 💰 **Bảng giá & Tính dự toán** (VD: *"Tính giá 2 gói One.POS áp mã ONEBS10"*)',
      '- 💻 **Chi tiết sản phẩm:** `One.POS`, `One.DMS`, `One.CRM`, `One.EAM`, `One.Ecommerce`, `Máy POS`, `SAP/Oracle ERP`',
      '- 🎁 **Mã khuyến mãi & Thanh toán VietQR**',
      '- 📦 **Tra cứu đơn hàng** (VD: nhập mã `ONEBS-123456`)',
      '- 📅 **Đặt lịch Demo** (nhắn SĐT/Email để chuyên viên gọi lại trong 15 phút)'
    ].join('\n'),
    actions: [
      { label: '💰 Xem Bảng giá', type: 'prompt', text: 'Xem toàn bộ bảng giá OneBS' },
      { label: '🎁 Mã ưu đãi', type: 'prompt', text: 'Mã giảm giá OneBS hiện có' },
      { label: '📞 Kết nối Tư vấn viên', type: 'contact', channel: 'ZALO', topic: 'Tư vấn giải pháp OneBS' }
    ],
    suggestions: [
      'Xem toàn bộ bảng giá OneBS',
      'So sánh One.POS, One.DMS và One.CRM',
      'Hướng dẫn thanh toán VietQR',
      'Đặt lịch Demo miễn phí'
    ]
  };
}

function createChatbotRouter({ pool }) {
  const router = express.Router();

  // Lấy thông tin khởi tạo + danh sách sản phẩm trực tiếp
  router.get('/init', async (req, res) => {
    const products = await getLiveProducts(pool);
    return res.json({
      botName: 'Trợ lý OneBS',
      status: 'online',
      productsCount: products.length,
      products
    });
  });

  // Xử lý tin nhắn chatbot (xác thực JWT nếu người dùng đang đăng nhập)
  router.post('/message', async (req, res) => {
    const { message, userName } = req.body || {};
    if (!String(message || '').trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung tin nhắn!' });
    }
    const token = extractBearerToken(req);
    const decoded = verifyAuthToken(token);
    const verifiedUserId = decoded ? Number(decoded.sub) : null;
    try {
      const result = await generateChatbotReply({
        message,
        userId: verifiedUserId,
        userName: decoded?.username ? userName || decoded.username : userName || '',
        pool
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: 'Chatbot tạm thời bận: ' + err.message
      });
    }
  });

  return router;
}

module.exports = createChatbotRouter;
