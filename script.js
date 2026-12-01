/**
 * ==========================================================================
 * FILE 2/3: script.js
 * Xử lý Đăng nhập/Đăng ký, Mua hàng, Trả sản phẩm về "Kho Sản phẩm đã mua"
 * và Khởi chạy Trực tiếp các Ứng dụng Dịch vụ (One.POS, One.DMS, One.CRM, ERP)
 * ==========================================================================
 */

const USERS_STORAGE_KEY = 'OneBS_USERS_DB_V3';
const PORTAL_SESSION_KEYS = {
  customer: 'OneBS_SESSION_CUSTOMER_V3',
  staff: 'OneBS_SESSION_STAFF_V3',
  admin: 'OneBS_SESSION_ADMIN_V3'
};
const SESSION_STORAGE_KEY = PORTAL_SESSION_KEYS.customer;
const PURCHASED_STORAGE_KEY = 'OneBS_PURCHASED_APPS_V3';
const ORDERS_STORAGE_KEY = 'OneBS_ORDERS_DB_V3';
const CONTACTS_STORAGE_KEY = 'OneBS_CONTACTS_DB_V3';
const CART_STORAGE_KEY = 'OneBS_CART_V3';
const SQL_LOGS_STORAGE_KEY = 'OneBS_SQL_QUERY_LOGS_V3';

function getCurrentPortalRole() {
  const p = String(document.body?.dataset?.portal || 'customer').toLowerCase();
  return ['customer', 'staff', 'admin'].includes(p) ? p : 'customer';
}

function getPortalSessionKey(portalRole = getCurrentPortalRole()) {
  return PORTAL_SESSION_KEYS[portalRole] || PORTAL_SESSION_KEYS.customer;
}

function normalizeUserRole(rawRole) {
  const r = String(rawRole || '').toLowerCase();
  if (r.includes('admin') || r.includes('quản trị')) return 'admin';
  if (r.includes('staff') || r.includes('nhân viên') || r.includes('nhanvien')) return 'staff';
  return 'customer';
}

function getRoleLabel(role) {
  const r = normalizeUserRole(role);
  if (r === 'admin') return 'Admin';
  if (r === 'staff') return 'Nhân Viên';
  return 'Khách Hàng';
}

function toPageUrl(target) {
  if (typeof window.onebsPageUrl === 'function') {
    return window.onebsPageUrl(target);
  }
  return target;
}

function getActiveAuthToken() {
  if (typeof currentUser !== 'undefined' && currentUser && currentUser.token) {
    return currentUser.token;
  }
  try {
    const raw = localStorage.getItem(getPortalSessionKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token) return parsed.token;
    }
  } catch (e) {}
  return '';
}

async function onebsApiFetch(apiPath, options = {}) {
  const url = typeof window.onebsApiUrl === 'function' ? window.onebsApiUrl(apiPath) : apiPath;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  const headers = Object.assign({}, options.headers || {});
  const token = getActiveAuthToken();
  if (token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    return await fetch(url, { ...options, headers, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function logSqlQuery(sqlText) {
  try {
    const raw = localStorage.getItem(SQL_LOGS_STORAGE_KEY);
    const logs = raw ? JSON.parse(raw) : [];
    logs.unshift({ time: new Date().toLocaleTimeString('vi-VN'), sql: sqlText });
    localStorage.setItem(SQL_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 30)));
  } catch (e) {}
}

function getSqlLogs() {
  try {
    const raw = localStorage.getItem(SQL_LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function hashOfflinePass(rawPass) {
  const s = 'onebs$v3$' + String(rawPass || '');
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'h64$' + (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

// Danh sách hồ sơ mẫu hiển thị (KHÔNG lưu mật khẩu thuần ở Frontend; chỉ lưu mã băm h64$ khi chạy Demo Offline)
const DEFAULT_USERS = [
  {
    id: 1,
    username: 'admin',
    fullName: 'Phạm Hoàng Triều (Quản trị OneBS)',
    phone: '0982300211',
    email: 'admin@onebs.vn',
    company: 'Công ty Cổ phần OneBS',
    role: 'admin',
    passHashes: ['h64$424b819020dee473', 'h64$b6d97de1a2abc628']
  },
  {
    id: 2,
    username: 'thungan01',
    fullName: 'Lê Thu Ngân',
    phone: '0912381828',
    email: 'Hongth@onebs.vn',
    company: 'Chuỗi Siêu thị Mini Minh Phát',
    role: 'customer',
    passHashes: ['h64$d93f067d24a64345', 'h64$424b819020dee473']
  },
  {
    id: 3,
    username: 'nhanvien01',
    fullName: 'Nguyễn Minh Khang (Nhân viên OneBS)',
    phone: '0912381999',
    email: 'staff@onebs.vn',
    company: 'Công ty Cổ phần OneBS',
    role: 'staff',
    passHashes: ['h64$40ec0c51bfbb5ca0', 'h64$424b819020dee473']
  }
];

const HERO_SLIDES = [
  {
    title: 'Dịch vụ OneBS',
    image: 'assets/images/hero-laptop-pos.jpg',
    items: [
      { html: 'Dịch vụ <strong>Tư vấn chuyển đổi số</strong>', key: 'SVC_DX' },
      { html: 'Tư vấn và triển khai <strong>SAP</strong>', key: 'SVC_SAP' },
      { html: 'Tư vấn và triển khai <strong>Oracle</strong>', key: 'SVC_ORACLE' },
      { html: '<strong>Kiểm tra và đánh giá</strong> hệ thống ERP', key: 'ERP02' },
      { html: 'Tư vấn triển khai Hệ thống Bán lẻ tại quầy <strong>One.POS</strong>', key: 'PKG01' },
      { html: 'Tư vấn triển khai Hệ thống Quản lý kênh phân phối <strong>One.DMS</strong>', key: 'PKG02' },
      { html: 'Tư vấn triển khai Hệ thống Quản lý tài sản <strong>One.EAM</strong>', key: 'PKG04' },
      { html: 'Tư vấn triển khai Hệ thống Quản lý, chăm sóc khách hàng <strong>One.CRM</strong>', key: 'PKG03' },
      { html: 'Tư vấn triển khai Hệ thống thương mại điện tử <strong>One.Ecommerce</strong>', key: 'PKG05' },
      { html: 'Dịch vụ <strong>Bảo trì vận hành</strong> hệ thống', key: 'ERP02' },
      { html: 'Dịch vụ nâng cấp, chuyển đổi hệ thống <strong>ERP</strong>', key: 'SVC_DX' }
    ]
  },
  {
    title: 'Hệ sinh thái Sản phẩm OneBS',
    image: 'assets/images/omni-pos-store.jpg',
    items: [
      { html: '<strong>One.POS</strong> – Phần mềm Quản lý Bán lẻ tại quầy &amp; Chuỗi cửa hàng đa kênh', key: 'PKG01' },
      { html: '<strong>One.DMS</strong> – Hệ thống Quản lý Kênh phân phối &amp; Giám sát đội ngũ Sales GPS', key: 'PKG02' },
      { html: '<strong>One.CRM</strong> – Giải pháp Chăm sóc Khách hàng 360° &amp; Tích điểm Loyalty', key: 'PKG03' },
      { html: '<strong>One.EAM</strong> – Phần mềm Quản lý &amp; Bảo trì Tài sản Doanh nghiệp (Giải Sao Khuê)', key: 'PKG04' },
      { html: '<strong>One.Ecommerce</strong> – Nền tảng Thương mại điện tử B2B / B2C tích hợp cổng thanh toán', key: 'PKG05' },
      { html: '<strong>Phần mềm Quản lý Thu</strong> – Tự động gạch nợ Ngân hàng VietQR &amp; Hóa đơn điện tử', key: 'PKG01' }
    ]
  }
];

const CATALOG_ITEMS = [
  {
    id: 'PKG01',
    appType: 'POS',
    name: 'Phần mềm Bán lẻ tại quầy One.POS (Gói Pro 12 Tháng)',
    category: 'Phần mềm OneBS',
    price: 3600000,
    badge: '🔥 Bán chạy nhất',
    desc: 'Ứng dụng Web POS bán hàng tại quầy, quét Barcode, tính tiền tự động, xuất hóa đơn K80 & VietQR.',
    image: 'assets/images/omni-pos.jpg'
  },
  {
    id: 'PKG02',
    appType: 'DMS',
    name: 'Hệ thống Quản lý Kênh phân phối One.DMS (Cloud)',
    category: 'Phần mềm OneBS',
    price: 8500000,
    badge: '⭐ Giải pháp Phân phối',
    desc: 'Ứng dụng điều hành Nhà phân phối, giám sát tuyến Salesman GPS và phê duyệt đơn đại lý.',
    image: 'assets/images/omni-dms.jpg'
  },
  {
    id: 'PKG03',
    appType: 'CRM',
    name: 'Hệ thống Quản lý & Chăm sóc Khách hàng One.CRM',
    category: 'Phần mềm OneBS',
    price: 4800000,
    badge: '👑 Loyalty 360°',
    desc: 'Ứng dụng quản lý hồ sơ khách hàng VIP, cộng điểm thưởng Loyalty và gửi tin nhắn Zalo ZNS.',
    image: 'assets/images/omni-crm-desk.jpg'
  },
  {
    id: 'PKG04',
    appType: 'EAM',
    name: 'Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM',
    category: 'Phần mềm OneBS',
    price: 9200000,
    badge: '🏆 Sao Khuê 2025',
    desc: 'Ứng dụng theo dõi vòng đời tài sản, thiết bị máy móc và lập lịch bảo trì định kỳ bằng QR.',
    image: 'assets/images/omni-eam.jpg'
  },
  {
    id: 'PKG05',
    appType: 'ECOM',
    name: 'Hệ thống Thương mại Điện tử Đa kênh One.Ecommerce',
    category: 'Phần mềm OneBS',
    price: 6500000,
    badge: '🌐 Omnichannel',
    desc: 'Ứng dụng quản trị Sàn TMĐT B2B/B2C đồng bộ trực tiếp tồn kho và đơn hàng với One.POS.',
    image: 'assets/images/omni-ecommerce.jpg'
  },
  {
    id: 'HW01',
    appType: 'POS',
    name: 'Trọn bộ Máy POS Cảm ứng 2 Màn hình + Phần mềm One.POS',
    category: 'Thiết bị POS',
    price: 7900000,
    badge: '🖨️ Phần cứng + App',
    desc: 'Giao thiết bị tận nơi kèm kích hoạt sẵn ứng dụng bán hàng One.POS bản quyền vĩnh viễn.',
    image: 'assets/images/pos-hardware.jpg'
  },
  {
    id: 'ERP01',
    appType: 'ERP',
    name: 'Dịch vụ Tư vấn Chuyển đổi số & Triển khai SAP / Oracle ERP',
    category: 'Dịch vụ ERP',
    price: 15000000,
    badge: '💼 Dịch vụ ERP',
    desc: 'Cổng theo dõi tiến độ khảo sát, blueprint, golive hệ thống SAP S/4HANA & Oracle EBS.',
    image: 'assets/images/erp-consulting.jpg'
  },
  {
    id: 'ERP02',
    appType: 'ERP',
    name: 'Dịch vụ Kiểm tra, Đánh giá & Bảo trì Vận hành Hệ thống ERP',
    category: 'Dịch vụ ERP',
    price: 9500000,
    badge: '🛠️ Bảo trì 24/7',
    desc: 'Ứng dụng gửi yêu cầu hỗ trợ kỹ thuật (Ticket SLA 24/7) và giám sát hiệu năng máy chủ ERP.',
    image: 'assets/images/erp-support.jpg'
  }
];

// Dữ liệu bên trong các Ứng dụng Dịch vụ khi mở lên sử dụng
let inAppPosItems = [
  { id: 1, name: 'Cà phê Sữa đá Sài Gòn', price: 39000, stock: 85 },
  { id: 2, name: 'Trà Đào Cam Sả Hạt Chia', price: 49000, stock: 62 },
  { id: 3, name: 'Bánh Tiramisu Cacao Ý', price: 59000, stock: 30 },
  { id: 4, name: 'Nước khoáng LaVie (Thùng)', price: 95000, stock: 40 }
];
let inAppPosBill = [
  { name: 'Trà Đào Cam Sả Hạt Chia', price: 49000, qty: 2 },
  { name: 'Bánh Tiramisu Cacao Ý', price: 59000, qty: 1 }
];

let inAppDmsOrders = [
  { code: 'DMS-8801', agency: 'Đại lý Phân phối Minh Phát (Cầu Giấy)', salesman: 'Vũ Minh Đức', amount: 18500000, status: 'Chờ duyệt xuất kho' },
  { code: 'DMS-8802', agency: 'Siêu thị Mini Thành Đô (Đống Đa)', salesman: 'Nguyễn Quốc Khánh', amount: 12400000, status: 'Chờ duyệt xuất kho' },
  { code: 'DMS-8803', agency: 'Nhà phân phối Hải Âu (Long Biên)', salesman: 'Vũ Minh Đức', amount: 45000000, status: 'Đã xuất kho' }
];

let inAppCrmCustomers = [
  { id: 'KH01', name: 'Nguyễn Văn An', phone: '0982.300.211', tier: '👑 Kim Cương', points: 1250 },
  { id: 'KH02', name: 'Trần Thị Bích Ngọc', phone: '0912.381.828', tier: '⭐ Vàng', points: 640 },
  { id: 'KH03', name: 'Lê Hoàng Nam', phone: '0909.111.222', tier: '🥈 Bạc', points: 320 }
];

let currentSlide = 0;
let selectedCat = 'ALL';
let currentUser = null;
let payMethod = 'VIETQR';
let discountAmount = 0;
let promoCodeActive = '';
let cart = [];
let pendingProductId = null;
let pendingGoCart = false;
let currentCartStep = 1;
let checkoutCompletedSuccess = false;
let checkoutEmail = '';
let referralCode = '';
let eInvoiceEnabled = false;

function saveCartToStorage() {
  try {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ cart, discountAmount, promoCodeActive })
    );
  } catch (e) {}
}

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.cart)) cart = parsed.cart;
    discountAmount = Number(parsed.discountAmount) || 0;
    promoCodeActive = parsed.promoCodeActive || '';
  } catch (e) {}
}

let toastTimer = null;
function showOnebsToast(htmlMsg) {
  const el = document.getElementById('onebsToast');
  if (!el) return;
  el.innerHTML = htmlMsg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
}

/* ==========================================================================
   1. QUẢN LÝ CƠ SỞ DỮ LIỆU NGƯỜI DÙNG & KHO SẢN PHẨM ĐÃ MUA
   ========================================================================== */

function readStorageArray(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeStorageArray(key, arr) {
  try {
    localStorage.setItem(key, JSON.stringify(arr));
  } catch (e) {}
}

function getUsersDB() {
  const existing = readStorageArray(USERS_STORAGE_KEY, null);
  if (!existing) {
    const seeded = JSON.parse(JSON.stringify(DEFAULT_USERS));
    writeStorageArray(USERS_STORAGE_KEY, seeded);
    return seeded;
  }
  let changed = false;
  const merged = existing.map((u) => {
    const norm = normalizeUserRole(u.role);
    const defMatch = DEFAULT_USERS.find((d) => d.username.toLowerCase() === String(u.username || '').toLowerCase());
    let next = { ...u, role: norm };
    if (u.role !== norm) changed = true;
    if (next.password) {
      next.passHash = hashOfflinePass(next.password);
      delete next.password;
      changed = true;
    }
    if (defMatch && JSON.stringify(next.passHashes) !== JSON.stringify(defMatch.passHashes)) {
      next.passHashes = [...defMatch.passHashes];
      changed = true;
    }
    return next;
  });
  DEFAULT_USERS.forEach((def) => {
    if (!merged.find((u) => u.username.toLowerCase() === def.username.toLowerCase())) {
      merged.push({ ...def });
      changed = true;
    }
  });
  if (changed) writeStorageArray(USERS_STORAGE_KEY, merged);
  return merged;
}

function verifyOfflineUserPass(user, inputPass) {
  if (!user) return false;
  const inputHash = hashOfflinePass(inputPass);
  if (Array.isArray(user.passHashes) && user.passHashes.includes(inputHash)) return true;
  if (user.passHash && user.passHash === inputHash) return true;
  return false;
}

function saveUsersDB(users) {
  writeStorageArray(USERS_STORAGE_KEY, users);
}

function getPurchasedDB() {
  return readStorageArray(PURCHASED_STORAGE_KEY, []);
}

function savePurchasedDB(list) {
  writeStorageArray(PURCHASED_STORAGE_KEY, list);
}

function getOrdersDB() {
  return readStorageArray(ORDERS_STORAGE_KEY, []);
}

function saveOrdersDB(list) {
  writeStorageArray(ORDERS_STORAGE_KEY, list);
}

function getContactsDB() {
  return readStorageArray(CONTACTS_STORAGE_KEY, []);
}

function saveContactsDB(list) {
  writeStorageArray(CONTACTS_STORAGE_KEY, list);
}

function formatMoney(n) {
  return (Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
}

/* ==========================================================================
   2. SLIDER BANNER OneBS
   ========================================================================== */

let heroAutoTimer = null;

function renderHeroSlide(animate = false) {
  const titleEl = document.getElementById('heroSlideTitle');
  const listEl = document.getElementById('heroSlideList');
  const imgEl = document.getElementById('heroSlideImage');
  const textCol = titleEl?.closest('.hero-text-col');
  if (!titleEl || !listEl) return;

  const slide = HERO_SLIDES[currentSlide];
  titleEl.innerHTML = `${slide.title} <span class="arrow">→</span>`;
  listEl.innerHTML = slide.items
    .map((item) => `<li onclick="openServiceDetail('${item.key}')" title="Nhấn để xem chi tiết giải pháp"><span>${item.html}</span></li>`)
    .join('');

  if (imgEl && slide.image && imgEl.getAttribute('src') !== slide.image) {
    imgEl.style.opacity = '0.35';
    setTimeout(() => {
      imgEl.src = slide.image;
      imgEl.style.opacity = '1';
    }, 150);
  }

  if (animate && textCol) {
    textCol.classList.remove('hero-slide-anim');
    void textCol.offsetWidth;
    textCol.classList.add('hero-slide-anim');
  }

  document.querySelectorAll('.slider-dot').forEach((d, idx) => {
    d.classList.toggle('active', idx === currentSlide);
  });
}

function startHeroAutoPlay() {
  const hero = document.querySelector('.hero-banner');
  if (!hero) return;
  stopHeroAutoPlay();
  heroAutoTimer = setInterval(() => {
    currentSlide = (currentSlide + 1) % HERO_SLIDES.length;
    renderHeroSlide(true);
  }, 4500);
}

function stopHeroAutoPlay() {
  if (heroAutoTimer) {
    clearInterval(heroAutoTimer);
    heroAutoTimer = null;
  }
}

function initHeroSlider() {
  const hero = document.querySelector('.hero-banner');
  if (!hero) return;
  renderHeroSlide(false);
  startHeroAutoPlay();
  hero.addEventListener('mouseenter', stopHeroAutoPlay);
  hero.addEventListener('mouseleave', startHeroAutoPlay);
}

function changeSlide(delta) {
  currentSlide = (currentSlide + delta + HERO_SLIDES.length) % HERO_SLIDES.length;
  renderHeroSlide(true);
  startHeroAutoPlay();
}

function setSlide(index) {
  currentSlide = index;
  renderHeroSlide(true);
  startHeroAutoPlay();
}

/* ==========================================================================
   3. ĐĂNG NHẬP & ĐĂNG KÝ TÀI KHOẢN (BẮT BUỘC TRƯỚC KHI MUA HÀNG)
   ========================================================================== */

function openAuthModal(tab = 'LOGIN', warningMessage = '') {
  switchAuthTab(tab);
  const warnBox = document.getElementById('authGateWarning');
  if (warningMessage) {
    warnBox.style.display = 'block';
    warnBox.textContent = warningMessage;
  } else {
    warnBox.style.display = 'none';
  }
  document.getElementById('authErrorBox').style.display = 'none';
  document.getElementById('authModal').classList.add('show');
}

function closeAuthModal() {
  document.getElementById('authModal').classList.remove('show');
}

function switchAuthTab(tab) {
  const isLogin = tab === 'LOGIN';
  document.getElementById('tabBtnLogin').classList.toggle('active', isLogin);
  document.getElementById('tabBtnRegister').classList.toggle('active', !isLogin);
  document.getElementById('formLoginSection').style.display = isLogin ? 'block' : 'none';
  document.getElementById('formRegisterSection').style.display = isLogin ? 'none' : 'block';
  document.getElementById('authErrorBox').style.display = 'none';
}

function fillQuickAccount(user, pass) {
  document.getElementById('loginUsername').value = user;
  document.getElementById('loginPassword').value = pass;
}

async function submitRegister(e) {
  e.preventDefault();
  const fullName = document.getElementById('regFullName').value.trim();
  const username = document.getElementById('regUsername').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPassword').value;
  const confirmPass = document.getElementById('regConfirmPassword').value;

  const errBox = document.getElementById('authErrorBox');
  errBox.style.display = 'none';

  if (!fullName || !username || !phone || !email || !pass || !confirmPass) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Vui lòng điền đầy đủ tất cả các thông tin bắt buộc!';
    return;
  }

  if (username.length < 3 || /\s/.test(username)) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Tên đăng nhập phải từ 3 ký tự trở lên và không chứa dấu cách!';
    return;
  }

  if (!/^[0-9]{9,11}$/.test(phone)) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Số điện thoại không hợp lệ (9 - 11 chữ số)!';
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Địa chỉ Email không đúng định dạng!';
    return;
  }

  if (pass.length < 6) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Mật khẩu phải có ít nhất 6 ký tự!';
    return;
  }

  if (pass !== confirmPass) {
    errBox.style.display = 'block';
    errBox.textContent = '❌ Mật khẩu xác nhận không khớp!';
    return;
  }

  let pgUser = null;
  let pgToken = '';
  try {
    const resp = await onebsApiFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pass, fullName, phone, email })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.user) {
      pgUser = data.user;
      pgToken = data.token || '';
    } else if (resp.status === 400 || resp.status === 409) {
      errBox.style.display = 'block';
      errBox.textContent = '❌ ' + (data.error || 'Đăng ký thất bại!');
      return;
    }
  } catch (err) {
    // Máy chủ Backend chưa bật -> chuyển sang đăng ký Offline Demo an toàn (lưu mã băm h64$)
  }

  const users = getUsersDB();
  if (!pgUser) {
    const existed = users.find(
      (u) =>
        String(u.username || '').toLowerCase() === username.toLowerCase() ||
        String(u.email || '').toLowerCase() === email.toLowerCase()
    );
    if (existed) {
      errBox.style.display = 'block';
      errBox.textContent = '❌ Tên đăng nhập hoặc Email đã tồn tại!';
      return;
    }
    pgUser = {
      id: Date.now(),
      username,
      fullName,
      phone,
      email,
      role: 'customer'
    };
  }

  const newUser = {
    id: pgUser.id,
    username: pgUser.username,
    fullName: pgUser.fullName,
    phone: pgUser.phone,
    email: pgUser.email,
    company: pgUser.fullName,
    role: 'customer',
    token: pgToken
  };
  if (!users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
    users.push({
      id: newUser.id,
      username: newUser.username,
      fullName: newUser.fullName,
      phone: newUser.phone,
      email: newUser.email,
      role: 'customer',
      passHash: hashOfflinePass(pass)
    });
    saveUsersDB(users);
  }

  currentUser = newUser;
  localStorage.setItem(getPortalSessionKey('customer'), JSON.stringify(currentUser));

  closeAuthModal();
  updateAuthUI();

  if (pendingProductId) {
    const pid = pendingProductId;
    const goCart = pendingGoCart;
    pendingProductId = null;
    pendingGoCart = false;
    addToCart(pid, goCart);
    if (goCart) {
      window.location.href = toPageUrl('/giohang');
    }
  }
}

async function performPortalAuthLogin(inputUser, inputPass, portalRole = '') {
  if (!inputUser || !inputPass) {
    return { error: '❌ Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!' };
  }

  try {
    const resp = await onebsApiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: inputUser, pass: inputPass, portal: portalRole })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.user) {
      const actualRole = normalizeUserRole(data.user.role);
      return {
        user: {
          ...data.user,
          role: actualRole,
          token: data.token || ''
        }
      };
    }
    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      return {
        error: data.error || '❌ Tên đăng nhập hoặc mật khẩu không chính xác!',
        actualRole: data.actualRole || ''
      };
    }
  } catch (err) {
    // Máy chủ Backend chưa bật -> chuyển sang xác thực Offline Demo bằng mã băm h64$
  }

  const users = getUsersDB();
  const q = String(inputUser).trim().toLowerCase();
  const found = users.find(
    (u) =>
      String(u.username || '').toLowerCase() === q ||
      String(u.email || '').toLowerCase() === q ||
      String(u.phone || '').trim() === String(inputUser).trim()
  );

  if (!found || !verifyOfflineUserPass(found, inputPass)) {
    return { error: '❌ Tên đăng nhập hoặc mật khẩu không chính xác!' };
  }

  const actualRole = normalizeUserRole(found.role);
  const expectedPortal = ['staff', 'admin'].includes(String(portalRole || '').toLowerCase())
    ? String(portalRole).toLowerCase()
    : '';

  if (expectedPortal && actualRole !== expectedPortal) {
    const denyMessages = {
      staff: 'Chỉ tài khoản Nhân viên mới có quyền truy cập hệ thống này!',
      admin: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập hệ thống này!'
    };
    return {
      error: denyMessages[expectedPortal] || 'Tài khoản không có quyền truy cập!',
      actualRole
    };
  }

  return {
    user: {
      id: found.id,
      username: found.username,
      fullName: found.fullName,
      phone: found.phone,
      email: found.email,
      company: found.company || found.fullName,
      role: actualRole,
      token: ''
    }
  };
}

function renderAuthErrorWithPortalHint(errBox, res) {
  if (!errBox) return;
  errBox.style.display = 'block';
  errBox.textContent = res.error.startsWith('❌') ? res.error : '❌ ' + res.error;
}

async function submitLogin(e) {
  e.preventDefault();
  const inputUser = document.getElementById('loginUsername').value.trim();
  const inputPass = document.getElementById('loginPassword').value;
  const errBox = document.getElementById('authErrorBox');
  if (errBox) errBox.style.display = 'none';

  // Đăng nhập thống nhất từ trang chủ / giao diện khách hàng: hỗ trợ cả Khách Hàng, Nhân Viên và Admin
  const res = await performPortalAuthLogin(inputUser, inputPass, '');
  if (res.error) {
    renderAuthErrorWithPortalHint(errBox, res);
    return;
  }

  const loggedUser = res.user;
  const actualRole = normalizeUserRole(loggedUser.role);
  localStorage.setItem(getPortalSessionKey(actualRole), JSON.stringify(loggedUser));

  closeAuthModal();

  if (actualRole === 'staff') {
    pendingProductId = null;
    pendingGoCart = false;
    showOnebsToast('<span>✅ Đăng nhập Nhân viên thành công! Đang chuyển sang Bàn làm việc...</span>');
    window.location.href = toPageUrl('/nhanvien');
    return;
  }

  if (actualRole === 'admin') {
    pendingProductId = null;
    pendingGoCart = false;
    showOnebsToast('<span>✅ Đăng nhập Quản trị viên thành công! Đang mở Admin Console...</span>');
    window.location.href = toPageUrl('/admin');
    return;
  }

  currentUser = loggedUser;
  updateAuthUI();

  if (pendingProductId) {
    const pid = pendingProductId;
    const goCart = pendingGoCart;
    pendingProductId = null;
    pendingGoCart = false;
    addToCart(pid, goCart);
    if (goCart) {
      window.location.href = toPageUrl('/giohang');
    }
  }
}

function fillPortalAccount(portal, user, pass) {
  const prefix = portal === 'admin' ? 'admin' : 'staff';
  const uEl = document.getElementById(prefix + 'LoginUsername');
  const pEl = document.getElementById(prefix + 'LoginPassword');
  if (uEl) uEl.value = user;
  if (pEl) pEl.value = pass;
}

async function submitPortalLogin(e, portal) {
  e.preventDefault();
  const prefix = portal === 'admin' ? 'admin' : 'staff';
  const inputUser = document.getElementById(prefix + 'LoginUsername')?.value.trim() || '';
  const inputPass = document.getElementById(prefix + 'LoginPassword')?.value || '';
  const errBox = document.getElementById(prefix + 'AuthError');
  if (errBox) errBox.style.display = 'none';

  const res = await performPortalAuthLogin(inputUser, inputPass, portal);
  if (res.error) {
    renderAuthErrorWithPortalHint(errBox, res);
    return;
  }

  currentUser = res.user;
  localStorage.setItem(getPortalSessionKey(portal), JSON.stringify(currentUser));
  updateAuthUI();
  showOnebsToast(`<span>✅ Đã đăng nhập <strong>${escapeHtml(currentUser.fullName)}</strong> (${getRoleLabel(portal)}).</span>`);
}

function logoutUser() {
  const portal = getCurrentPortalRole();
  currentUser = null;
  localStorage.removeItem(getPortalSessionKey(portal));
  if (portal === 'staff' || portal === 'admin') {
    window.location.href = toPageUrl('/');
    return;
  }
  cart = [];
  discountAmount = 0;
  promoCodeActive = '';
  saveCartToStorage();
  updateAuthUI();
  renderCart();
}

function toggleAccountMenu(e) {
  if (e) e.stopPropagation();
  const wrap = document.getElementById('headerUserBox');
  const btn = document.getElementById('accountDropdownBtn');
  if (!wrap) return;
  const isOpen = wrap.classList.toggle('open');
  if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

function closeAccountMenu() {
  const wrap = document.getElementById('headerUserBox');
  const btn = document.getElementById('accountDropdownBtn');
  if (wrap) wrap.classList.remove('open');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('headerUserBox');
  if (wrap && !wrap.contains(e.target)) {
    closeAccountMenu();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAccountMenu();
});

function togglePasswordInput(inputId, btnEl) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  if (btnEl) btnEl.textContent = isPass ? '🙈' : '👁️';
}

const appSidebarOverrides = {};
let lastAppSidebarNarrow = null;
function syncAppSidebarResponsive() {
  const isNarrow = window.innerWidth <= 920;
  if (lastAppSidebarNarrow !== null && isNarrow !== lastAppSidebarNarrow) {
    Object.keys(appSidebarOverrides).forEach((k) => delete appSidebarOverrides[k]);
  }
  lastAppSidebarNarrow = isNarrow;
  ['staffPortalWorkspace', 'adminPortalWorkspace'].forEach((id) => {
    const shell = document.getElementById(id);
    if (!shell) return;
    const shouldCollapse =
      appSidebarOverrides[id] !== undefined ? appSidebarOverrides[id] : isNarrow;
    shell.classList.toggle('sidebar-collapsed', shouldCollapse);
  });
}

function toggleAppSidebar(shellId) {
  const shell = document.getElementById(shellId);
  if (!shell) return;
  const nextCollapsed = !shell.classList.contains('sidebar-collapsed');
  appSidebarOverrides[shellId] = nextCollapsed;
  shell.classList.toggle('sidebar-collapsed', nextCollapsed);
}

window.addEventListener('resize', syncAppSidebarResponsive);

function updateAuthUI() {
  const portal = getCurrentPortalRole();
  const guestBtns = document.getElementById('headerGuestBtns');
  const userBox = document.getElementById('headerUserBox');
  const statusBanner = document.getElementById('authStatusBanner');
  const buyerInput = document.getElementById('buyerNameInput');
  const ordersGuest = document.getElementById('ordersVaultGuestPrompt');
  const ordersWorkspace = document.getElementById('ordersVaultWorkspace');
  const ordersMeta = document.getElementById('vaultUserMeta');

  // Giao diện ứng dụng riêng cho Nhân Viên & Admin
  if (portal === 'staff' || portal === 'admin') {
    const gateEl = document.getElementById(portal === 'staff' ? 'staffAuthGate' : 'adminAuthGate');
    const wsEl = document.getElementById(portal === 'staff' ? 'staffPortalWorkspace' : 'adminPortalWorkspace');
    const nameEl = document.getElementById(portal === 'staff' ? 'staffSidebarName' : 'adminSidebarName');
    const avatarEl = document.getElementById(portal === 'staff' ? 'staffSidebarAvatar' : 'adminSidebarAvatar');

    if (currentUser && normalizeUserRole(currentUser.role) === portal) {
      if (gateEl) gateEl.style.display = 'none';
      if (wsEl) wsEl.style.display = 'grid';
      const displayName = currentUser.fullName || currentUser.username || '';
      if (nameEl) nameEl.textContent = displayName;
      if (avatarEl) {
        const words = displayName.trim().split(/\s+/);
        avatarEl.textContent = words.length >= 2 ? (words[0][0] + words[words.length - 1][0]).toUpperCase() : (displayName.slice(0, 2) || portal.slice(0, 2)).toUpperCase();
      }
      syncAppSidebarResponsive();
      if (portal === 'staff') {
        switchStaffTab(activeStaffTab || 'orders');
        loadStaffOrdersAndContacts();
      }
      if (portal === 'admin') {
        switchAdminTab(activeAdminTab || 'overview');
        loadAdminOverview();
      }
    } else {
      if (gateEl) gateEl.style.display = 'flex';
      if (wsEl) wsEl.style.display = 'none';
    }
    return;
  }

  // Hiển thị nút quay lại bàn làm việc nếu chính trình duyệt đang giữ phiên Nhân Viên / Admin
  try {
    const staffBtn = document.getElementById('quickReturnStaffBtn');
    const adminBtn = document.getElementById('quickReturnAdminBtn');
    const staffSaved = localStorage.getItem(PORTAL_SESSION_KEYS.staff);
    const adminSaved = localStorage.getItem(PORTAL_SESSION_KEYS.admin);
    const hasStaff = !!(staffSaved && normalizeUserRole(JSON.parse(staffSaved)?.role) === 'staff');
    const hasAdmin = !!(adminSaved && normalizeUserRole(JSON.parse(adminSaved)?.role) === 'admin');
    if (staffBtn) staffBtn.style.display = hasStaff ? 'inline-flex' : 'none';
    if (adminBtn) adminBtn.style.display = hasAdmin ? 'inline-flex' : 'none';
  } catch (e) {}

  // Cập nhật UI cho Bản 1 (Khách Hàng)
  if (currentUser && normalizeUserRole(currentUser.role) === 'customer') {
    if (guestBtns) guestBtns.style.display = 'none';
    if (userBox) userBox.style.display = 'inline-flex';
    const userNameEl = document.getElementById('headerUserName');
    if (userNameEl) userNameEl.textContent = currentUser.fullName;
    const roleEl = document.getElementById('headerUserRoleBadge');
    if (roleEl) {
      roleEl.textContent = 'Khách Hàng';
      roleEl.classList.remove('role-staff', 'role-admin');
    }

    if (buyerInput) {
      buyerInput.value = `${currentUser.fullName} (${currentUser.phone || currentUser.email})`;
    }
    if (!checkoutEmail && currentUser.email) {
      checkoutEmail = currentUser.email;
    }
    const emailInp1 = document.getElementById('checkoutEmailInput');
    const emailInp2 = document.getElementById('checkoutEmailConfirmInput');
    if (emailInp1 && !emailInp1.value && checkoutEmail) emailInp1.value = checkoutEmail;
    if (emailInp2 && !emailInp2.value && checkoutEmail) emailInp2.value = checkoutEmail;
    if (ordersMeta) {
      ordersMeta.textContent = `Tài khoản Khách Hàng: ${currentUser.fullName} (${currentUser.username}) • ${currentUser.email || currentUser.phone || ''}`;
    }
    if (ordersGuest) ordersGuest.style.display = 'none';
    if (ordersWorkspace) ordersWorkspace.style.display = 'block';
    if (statusBanner) {
      statusBanner.className = 'auth-status-banner unlocked';
      statusBanner.innerHTML = `
        <div>
          <strong>✅ Xin chào ${escapeHtml(currentUser.fullName)} (Khách Hàng)!</strong>
          <span style="font-size:13px; margin-left:8px;">Đơn hàng sau khi gửi xác nhận thanh toán sẽ được <strong>Nhân viên OneBS</strong> kiểm tra và cấp License Key.</span>
        </div>
        <a href="${toPageUrl('/donhang')}" class="btn btn-warning" style="padding:6px 14px; font-size:12.5px; text-decoration:none;">
          📦 Mở Đơn hàng của tôi →
        </a>
      `;
    }
  } else {
    closeAccountMenu();
    if (guestBtns) guestBtns.style.display = 'flex';
    if (userBox) userBox.style.display = 'none';
    if (ordersGuest) ordersGuest.style.display = 'block';
    if (ordersWorkspace) ordersWorkspace.style.display = 'none';
    if (buyerInput) {
      buyerInput.value = 'Chưa đăng nhập (Bắt buộc đăng nhập mới đặt mua)';
    }
    if (statusBanner) {
      statusBanner.className = 'auth-status-banner locked';
      statusBanner.innerHTML = `
        <div>
          <strong>🔒 Bạn chưa đăng nhập tài khoản Khách hàng OneBS!</strong>
          <span style="font-size:13px; margin-left:6px;">Vui lòng <strong>Đăng nhập</strong> hoặc <strong>Đăng ký tài khoản</strong> trước khi đặt mua và kích hoạt ứng dụng dịch vụ.</span>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-primary" style="padding:6px 14px; font-size:12.5px;" onclick="openAuthModal('LOGIN')">🔐 Đăng nhập ngay</button>
          <button class="btn btn-success" style="padding:6px 14px; font-size:12.5px;" onclick="openAuthModal('REGISTER')">📝 Đăng ký mới</button>
        </div>
      `;
    }
  }

  renderMyPurchasedProducts();
  renderCart();
}

/* ==========================================================================
   4. KHO LƯU TRỮ SẢN PHẨM ĐÃ MUA TRONG TÀI KHOẢN (XEM / SỬA / XÓA / DỌN TRÙNG)
   ========================================================================== */

let accountVaultItems = [];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function scrollToMyProducts() {
  if (document.body?.dataset?.page === 'orders') {
    document.getElementById('ordersVaultWorkspace')?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  window.location.href = toPageUrl('/donhang');
}

function setVaultNotice(msg) {
  const banner = document.getElementById('vaultNoticeBanner');
  if (!banner) return;
  if (!msg) {
    banner.style.display = 'none';
    banner.textContent = '';
    return;
  }
  banner.textContent = msg;
  banner.style.display = 'block';
}

async function openAccountVaultModal(noticeMsg = '') {
  if (!currentUser) {
    openAuthModal('LOGIN', '🔒 Vui lòng Đăng nhập để truy cập Kho Lưu trữ Sản phẩm trong Tài khoản!');
    return;
  }

  if (document.body?.dataset?.page === 'orders' || !document.getElementById('accountVaultModal')) {
    setVaultNotice(noticeMsg);
    await renderMyPurchasedProducts();
    return;
  }

  const meta = document.getElementById('vaultUserMeta');
  if (meta) {
    meta.textContent = `Chủ tài khoản: ${currentUser.fullName} (${currentUser.username}) • ${currentUser.email || currentUser.phone || ''}`;
  }

  closeVaultEditForm();
  setVaultNotice(noticeMsg);
  await renderMyPurchasedProducts();
  document.getElementById('accountVaultModal').classList.add('show');
}

function closeAccountVaultModal() {
  closeVaultEditForm();
  document.getElementById('accountVaultModal').classList.remove('show');
}

async function renderMyPurchasedProducts() {
  const countBadge = document.getElementById('myAppsCountBadge');

  if (!currentUser) {
    accountVaultItems = [];
    if (countBadge) countBadge.textContent = '0';
    renderAccountVaultList();
    return;
  }

  let myItems = [];
  let loadedFromServer = false;
  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/my-products/${currentUser.id}`);
      if (resp.ok) {
        loadedFromServer = true;
        const data = await resp.json();
        myItems = (data.items || []).map((row) => {
          const catItem = CATALOG_ITEMS.find((p) => p.id === row.productId);
          return {
            ...row,
            username: currentUser.username,
            workspaceName: row.workspaceName || row.name,
            note: row.note || '',
            status: row.status || 'active',
            image: catItem ? catItem.image : 'assets/images/omni-pos.jpg'
          };
        });
      }
    } catch (e) {
      // Fallback sang localStorage nếu offline
    }
  }

  if (!loadedFromServer) {
    const allPurchased = getPurchasedDB();
    myItems = allPurchased
      .filter((p) => p.username === currentUser.username)
      .map((p) => {
        const catItem = CATALOG_ITEMS.find((c) => c.id === p.productId);
        return {
          ...p,
          workspaceName: p.workspaceName || p.name,
          note: p.note || '',
          status: p.status || 'active',
          image: catItem ? catItem.image : p.image || 'assets/images/omni-pos.jpg'
        };
      });
  }

  accountVaultItems = myItems;
  if (countBadge) countBadge.textContent = accountVaultItems.length;
  renderAccountVaultList();
}

function renderAccountVaultList() {
  const listEl = document.getElementById('accountVaultList');
  if (!listEl) return;

  const totalPkgEl = document.getElementById('vaultTotalPackages');
  const totalQtyEl = document.getElementById('vaultTotalQty');
  const dupBadge = document.getElementById('vaultDupBadge');
  const dedupeBtn = document.getElementById('btnDedupeVault');

  const totalQty = accountVaultItems.reduce((sum, x) => sum + (Number(x.qty) || 1), 0);
  if (totalPkgEl) totalPkgEl.textContent = accountVaultItems.length;
  if (totalQtyEl) totalQtyEl.textContent = totalQty;

  const seenProducts = new Set();
  let dupCount = 0;
  accountVaultItems.forEach((it) => {
    if (seenProducts.has(it.productId)) dupCount++;
    else seenProducts.add(it.productId);
  });
  if (dupBadge) {
    dupBadge.style.display = dupCount > 0 ? 'inline-flex' : 'none';
    dupBadge.textContent = `⚠️ Có ${dupCount} bản trùng cũ`;
  }
  if (dedupeBtn) {
    dedupeBtn.style.display = dupCount > 0 ? 'inline-flex' : 'none';
  }

  if (accountVaultItems.length === 0) {
    listEl.innerHTML = `
      <div style="background:var(--bg-surface); border:1px dashed var(--border); border-radius:14px; padding:32px; text-align:center;">
        <div style="font-size:34px; margin-bottom:8px;">📦</div>
        <h4 style="font-size:16px; margin-bottom:6px;">Kho Tài khoản "${escapeHtml(currentUser ? currentUser.fullName : '')}" hiện chưa lưu sản phẩm nào</h4>
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
          Hãy chọn mua phần mềm (<strong>One.POS, One.DMS, One.CRM...</strong>) và thanh toán. Toàn bộ gói bản quyền sẽ được lưu gọn vào Kho này để bạn xem, sửa, xóa hoặc khởi chạy.
        </p>
        <a href="${toPageUrl('/sanpham')}" class="btn btn-primary" style="text-decoration:none;">
          🛒 Chọn mua Giải pháp ngay
        </a>
      </div>
    `;
    return;
  }

  const q = (document.getElementById('vaultSearchInput')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('vaultStatusFilter')?.value || 'ALL';

  const filtered = accountVaultItems.filter((item) => {
    const itemStatus = item.status || 'active';
    const matchStatus = statusFilter === 'ALL' || itemStatus === statusFilter;
    const hay = `${item.name} ${item.workspaceName || ''} ${item.licenseKey} ${item.orderId} ${item.note || ''}`.toLowerCase();
    const matchQ = !q || hay.includes(q);
    return matchStatus && matchQ;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; padding:24px; color:var(--text-muted);">Không tìm thấy gói sản phẩm nào khớp bộ lọc.</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((item) => {
      const rawStatus = item.status || 'active';
      const itemStatus = ['pending', 'paused', 'rejected', 'active'].includes(rawStatus) ? rawStatus : 'active';
      const statusLabel =
        itemStatus === 'pending'
          ? '⏳ Chờ Nhân viên duyệt'
          : itemStatus === 'rejected'
          ? '✕ Đã từ chối'
          : itemStatus === 'paused'
          ? '⏸️ Tạm khóa'
          : '✔ Đang kích hoạt';
      const isLocked = itemStatus !== 'active';
      const customWorkspace = item.workspaceName && item.workspaceName !== item.name ? item.workspaceName : '';
      const isHw = item.productId === 'HW01' ? 'hardware-photo' : '';

      const licenseHtml =
        itemStatus === 'pending'
          ? `<span class="vault-key-inline" style="opacity:0.78;">🔒 License Key sẽ được cấp sau khi Nhân viên/Admin duyệt thanh toán</span>`
          : itemStatus === 'rejected'
          ? `<span class="vault-key-inline" style="color:#ef4444;">✕ Đơn hàng không được duyệt thanh toán</span>`
          : `<span class="vault-key-inline">🔑 ${escapeHtml(item.licenseKey)}</span>
             <button type="button" class="btn btn-outline" style="padding:2px 8px; font-size:11px;" onclick="copyLicenseKey('${escapeHtml(item.licenseKey)}')">📋 Copy</button>`;

      return `
        <div class="vault-row">
          <div class="vault-row-left">
            <img src="${item.image}" alt="${escapeHtml(item.name)}" class="vault-row-thumb ${isHw}" />
            <div style="flex:1; min-width:0;">
              <div class="vault-row-title">
                <span>${escapeHtml(item.name)}</span>
                <span class="vault-status-badge ${itemStatus}">${statusLabel}</span>
              </div>
              <div class="vault-row-meta">
                <span>🧾 Đơn: <strong>#${escapeHtml(item.orderId)}</strong></span>
                <span>📦 SL: <strong>${item.qty} gói</strong></span>
                <span>🕒 ${escapeHtml(item.time)}</span>
              </div>
              ${customWorkspace ? `<div style="font-size:12.5px; color:var(--onebs-blue); font-weight:700; margin-top:4px;">🏢 Chi nhánh / Gói: ${escapeHtml(customWorkspace)}</div>` : ''}
              ${item.note ? `<div style="font-size:12px; color:var(--text-muted); margin-top:2px;">📝 ${escapeHtml(item.note)}</div>` : ''}
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:6px;">
                ${licenseHtml}
              </div>
            </div>
          </div>

          <div class="vault-row-actions">
            <button type="button" class="btn btn-warning" style="padding:8px 12px; font-size:12.5px;${isLocked ? ' opacity:0.5; cursor:not-allowed;' : ''}" onclick="launchPurchasedApp('${escapeHtml(item.productId)}', '${escapeHtml(item.licenseKey)}')" ${isLocked ? `disabled title="${escapeHtml(statusLabel)}"` : ''}>
              ${itemStatus === 'pending' ? '⏳ Chờ duyệt' : itemStatus === 'rejected' ? '✕ Đã hủy' : '🚀 Mở App'}
            </button>
            <button type="button" class="btn btn-outline" style="padding:7px 11px; font-size:12px;" onclick="openVaultEditForm('${escapeHtml(item.licenseKey)}')">
              ✏️ Sửa
            </button>
            <button type="button" class="btn btn-danger-outline" onclick="deleteVaultItem('${escapeHtml(item.licenseKey)}')">
              🗑️ Xóa
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function openVaultEditForm(licenseKey) {
  const item = accountVaultItems.find((x) => x.licenseKey === licenseKey);
  if (!item) return;

  document.getElementById('editVaultItemKey').value = item.licenseKey;
  document.getElementById('editVaultTitle').textContent = `✏️ Chỉnh sửa: ${item.name} (${item.status === 'pending' ? 'Chờ duyệt' : item.licenseKey})`;
  document.getElementById('editWorkspaceName').value = item.workspaceName || item.name;
  document.getElementById('editVaultQty').value = item.qty || 1;
  const statusEl = document.getElementById('editVaultStatus');
  if (statusEl) {
    const locked = item.status === 'pending' || item.status === 'rejected';
    statusEl.disabled = locked;
    statusEl.value = item.status === 'paused' ? 'paused' : 'active';
    statusEl.title = locked ? 'Không thể tự kích hoạt khi Nhân viên/Admin chưa duyệt đơn' : '';
  }
  document.getElementById('editVaultNote').value = item.note || '';

  const panel = document.getElementById('vaultEditPanel');
  panel.style.display = 'block';
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeVaultEditForm() {
  const panel = document.getElementById('vaultEditPanel');
  if (panel) panel.style.display = 'none';
}

async function saveVaultItemEdit(e) {
  e.preventDefault();
  if (!currentUser) return;

  const key = document.getElementById('editVaultItemKey').value;
  const workspaceName = document.getElementById('editWorkspaceName').value.trim();
  const qty = Math.max(1, parseInt(document.getElementById('editVaultQty').value, 10) || 1);
  const target = accountVaultItems.find((x) => x.licenseKey === key);
  if (!target) return;

  const curStatus = target.status || 'active';
  const status =
    curStatus === 'pending' || curStatus === 'rejected'
      ? curStatus
      : document.getElementById('editVaultStatus').value === 'paused'
      ? 'paused'
      : 'active';
  const note = document.getElementById('editVaultNote').value.trim();

  if (target.itemId && currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/my-products/${target.itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          workspaceName,
          qty,
          note,
          status
        })
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        alert('❌ Không thể cập nhật: ' + (err.error || resp.status));
        return;
      }
    } catch (err) {
      // Fallback cập nhật localStorage nếu offline
    }
  }

  // Cập nhật đồng bộ localStorage fallback
  const localList = getPurchasedDB().map((row) => {
    if (row.licenseKey === key && row.username === currentUser.username) {
      return { ...row, workspaceName, qty, note, status };
    }
    return row;
  });
  savePurchasedDB(localList);

  closeVaultEditForm();
  await renderMyPurchasedProducts();
  setVaultNotice(`✅ Đã lưu thay đổi cho "${workspaceName || target.name}" (SL: ${qty} gói).`);
}

async function deleteVaultItem(licenseKey) {
  if (!currentUser) return;
  const target = accountVaultItems.find((x) => x.licenseKey === licenseKey);
  if (!target) return;

  const ok = confirm(
    `Xóa gói "${target.workspaceName || target.name}" (${target.licenseKey}) khỏi Kho Lưu trữ Tài khoản?\n(Hóa đơn #${target.orderId} vẫn được giữ an toàn trong lịch sử hệ thống.)`
  );
  if (!ok) return;

  if (target.itemId && currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/my-products/${target.itemId}?userId=${currentUser.id}`, {
        method: 'DELETE'
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        alert('❌ Không thể xóa: ' + (err.error || resp.status));
        return;
      }
    } catch (err) {
      // Fallback xóa localStorage
    }
  }

  const localList = getPurchasedDB().filter(
    (row) => !(row.licenseKey === licenseKey && row.username === currentUser.username)
  );
  savePurchasedDB(localList);

  if (document.getElementById('editVaultItemKey')?.value === licenseKey) {
    closeVaultEditForm();
  }
  await renderMyPurchasedProducts();
  setVaultNotice(`🗑️ Đã xóa "${target.workspaceName || target.name}" khỏi Kho Tài khoản.`);
}

async function dedupeVaultItems() {
  if (!currentUser) return;
  const ok = confirm(
    'Dọn bớt các gói mua lặp lại trong Kho Tài khoản?\nHệ thống sẽ giữ lại bản mới nhất của mỗi loại sản phẩm và xóa các bản trùng cũ hơn.'
  );
  if (!ok) return;

  let removed = 0;
  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch('/api/my-products/dedupe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });
      if (resp.ok) {
        const data = await resp.json();
        removed = data.removedCount || 0;
      }
    } catch (err) {}
  }

  // Đồng bộ dọn bản trùng ở localStorage
  const seen = new Set();
  const cleaned = getPurchasedDB().filter((row) => {
    if (row.username !== currentUser.username) return true;
    if (seen.has(row.productId)) return false;
    seen.add(row.productId);
    return true;
  });
  savePurchasedDB(cleaned);

  await renderMyPurchasedProducts();
  setVaultNotice(`🧹 Đã dọn gọn ${removed || ''} bản trùng cũ — Kho Tài khoản chỉ giữ lại gói mới nhất cho từng sản phẩm!`);
}

function copyLicenseKey(key) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(key);
  }
  alert('📋 Đã sao chép Mã Bản quyền (License Key): ' + key);
}

/* ==========================================================================
   5. TRÌNH CHẠY ỨNG DỤNG DỊCH VỤ ĐÃ MUA (One.POS / One.DMS / One.CRM / ERP)
   ========================================================================== */

let activeAppProduct = null;
let activeAppKey = '';

function launchPurchasedApp(productId, licenseKey) {
  const vaultItem = accountVaultItems.find((x) => x.licenseKey === licenseKey);
  if (vaultItem && vaultItem.status !== 'active') {
    showOnebsToast('<span>🔒 Gói phần mềm này đang chờ Nhân viên / Admin duyệt hoặc đang tạm khóa!</span>');
    return;
  }
  const prod = CATALOG_ITEMS.find((p) => p.id === productId) || CATALOG_ITEMS[0];
  activeAppProduct = prod;
  activeAppKey = licenseKey;

  document.getElementById('appWorkspaceTitle').textContent = `🚀 Ứng dụng: ${prod.name}`;
  document.getElementById('appWorkspaceLicense').textContent = `🔑 Đã kích hoạt với License Key: ${licenseKey} • Tài khoản: ${currentUser ? currentUser.fullName : ''}`;

  const body = document.getElementById('appWorkspaceBody');

  if (prod.appType === 'POS') {
    renderInAppPOS(body);
  } else if (prod.appType === 'DMS') {
    renderInAppDMS(body);
  } else if (prod.appType === 'CRM') {
    renderInAppCRM(body);
  } else {
    renderInAppERP(body, prod);
  }

  document.getElementById('serviceAppModal').classList.add('show');
}

function closeServiceAppModal() {
  document.getElementById('serviceAppModal').classList.remove('show');
}

// 5.1. Ứng dụng Bán lẻ tại quầy One.POS
function renderInAppPOS(container) {
  const totalBill = inAppPosBill.reduce((s, i) => s + i.price * i.qty, 0);
  container.innerHTML = `
    <div class="inapp-tip-banner">
      <strong>💡 Hướng dẫn sử dụng One.POS:</strong> Nhấn vào sản phẩm bên trái để đưa vào hóa đơn bán lẻ, hoặc thêm sản phẩm mới của cửa hàng bạn. Sau đó nhấn <strong>"🖨️ Thu tiền & Xuất Hóa đơn K80"</strong> ở cột bên phải.
    </div>
    <div style="display:grid; grid-template-columns: 1.25fr 1fr; gap:18px;">
      <div class="inapp-card">
        <h3 style="margin-bottom:12px; color:var(--text-dark);">🛒 Danh mục Hàng hóa tại Quầy</h3>
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <input type="text" id="newPosItemName" class="input" placeholder="Tên sản phẩm mới..." style="flex:1; padding:7px 10px;" />
          <input type="number" id="newPosItemPrice" class="input" placeholder="Giá bán (VNĐ)" style="width:130px; padding:7px 10px;" />
          <button class="btn btn-primary" style="padding:7px 12px; font-size:12px;" onclick="createNewPosItem()">+ Thêm SP</button>
        </div>
        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:12px;">
          ${inAppPosItems
            .map(
              (m) => `
            <div class="inapp-subcard" style="cursor:pointer;" onclick="addInAppPosItem(${m.id})">
              <div style="font-weight:700; font-size:14px;">${m.name}</div>
              <div style="color:var(--text-muted); font-size:12px; margin:4px 0;">Tồn kho: ${m.stock}</div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                <strong style="color:var(--onebs-blue);">${formatMoney(m.price)}</strong>
                <span class="btn btn-primary" style="padding:4px 10px; font-size:11.5px;">+ Chọn bán</span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="inapp-card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 style="color:var(--text-dark);">🧾 Hóa đơn Thu ngân</h3>
            <button class="btn btn-outline" style="padding:4px 10px; font-size:11.5px;" onclick="inAppPosBill=[]; renderInAppPOS(document.getElementById('appWorkspaceBody'));">Làm mới</button>
          </div>
          <table class="table">
            <thead><tr><th>Tên món</th><th>SL</th><th>Thành tiền</th></tr></thead>
            <tbody>
              ${
                inAppPosBill.length === 0
                  ? '<tr><td colspan="3" style="text-align:center; color:var(--text-muted);">Chưa có món trong hóa đơn</td></tr>'
                  : inAppPosBill
                      .map(
                        (b) => `<tr><td>${b.name}</td><td>x${b.qty}</td><td><strong>${formatMoney(b.price * b.qty)}</strong></td></tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
        <div style="margin-top:16px; border-top:2px dashed var(--border); padding-top:12px;">
          <div style="display:flex; justify-content:space-between; font-size:17px; font-weight:800; margin-bottom:12px;">
            <span>TỔNG THU KHÁCH:</span>
            <span style="color:var(--onebs-blue);">${formatMoney(totalBill)}</span>
          </div>
          <button class="btn btn-success" style="width:100%; padding:12px;" onclick="checkoutInAppPos(${totalBill})">
            🖨️ Thu tiền & Xuất Hóa đơn K80
          </button>
        </div>
      </div>
    </div>
  `;
}

function createNewPosItem() {
  const name = document.getElementById('newPosItemName').value.trim();
  const price = Number(document.getElementById('newPosItemPrice').value);
  if (!name || !price) {
    alert('Vui lòng nhập tên sản phẩm và giá bán!');
    return;
  }
  inAppPosItems.push({ id: Date.now(), name, price, stock: 100 });
  renderInAppPOS(document.getElementById('appWorkspaceBody'));
}

function addInAppPosItem(id) {
  const found = inAppPosItems.find((x) => x.id === id);
  if (!found) return;
  const ex = inAppPosBill.find((x) => x.name === found.name);
  if (ex) ex.qty += 1;
  else inAppPosBill.push({ name: found.name, price: found.price, qty: 1 });
  renderInAppPOS(document.getElementById('appWorkspaceBody'));
}

function checkoutInAppPos(total) {
  if (total <= 0) {
    alert('Vui lòng chọn ít nhất 1 sản phẩm để thanh toán!');
    return;
  }
  alert('✅ Đã thu tiền ' + formatMoney(total) + ' và in phiếu hóa đơn K80 thành công!');
  inAppPosBill = [];
  renderInAppPOS(document.getElementById('appWorkspaceBody'));
}

// 5.2. Ứng dụng Quản lý Phân phối One.DMS
function renderInAppDMS(container) {
  container.innerHTML = `
    <div class="inapp-tip-banner">
      <strong>💡 Hướng dẫn sử dụng One.DMS:</strong> Tạo đơn đặt hàng mới từ Đại lý/Nhà phân phối hoặc nhấn <strong>"✔ Duyệt xuất kho NPP"</strong> để phê duyệt đơn hàng của đội ngũ Salesman.
    </div>
    <div class="inapp-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <h3 style="color:var(--text-dark);">🚚 Điều hành Kênh phân phối & Duyệt đơn Đại lý (One.DMS)</h3>
        <span style="background:rgba(34, 197, 94, 0.16); color:#22c55e; padding:5px 12px; border-radius:999px; font-size:12px; font-weight:700;">📍 12 Salesman đang bật GPS đi tuyến</span>
      </div>

      <div class="inapp-subcard" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">
        <input type="text" id="newDmsAgency" class="input" placeholder="Tên Đại lý / Điểm bán..." style="flex:1; min-width:180px; padding:8px;" />
        <input type="text" id="newDmsSales" class="input" placeholder="Tên Salesman phụ trách..." style="width:180px; padding:8px;" />
        <input type="number" id="newDmsAmount" class="input" placeholder="Giá trị đơn (VNĐ)" style="width:160px; padding:8px;" />
        <button class="btn btn-primary" onclick="addNewDmsOrder()">+ Tạo Đơn Đặt Hàng NPP</button>
      </div>

      <table class="table">
        <thead>
          <tr><th>Mã đơn DMS</th><th>Đại lý / Điểm bán</th><th>Nhân viên Sales</th><th>Giá trị đơn</th><th>Trạng thái</th><th>Thao tác duyệt</th></tr>
        </thead>
        <tbody>
          ${inAppDmsOrders
            .map(
              (o, idx) => `
            <tr>
              <td><strong>${o.code}</strong></td>
              <td>${o.agency}</td>
              <td>${o.salesman}</td>
              <td><strong style="color:var(--onebs-blue);">${formatMoney(o.amount)}</strong></td>
              <td><span style="font-weight:700; color:${o.status === 'Đã xuất kho' ? '#22c55e' : '#f59e0b'};">${o.status}</span></td>
              <td>
                ${
                  o.status !== 'Đã xuất kho'
                    ? `<button class="btn btn-success" style="padding:5px 12px; font-size:12px;" onclick="approveDmsOrder(${idx})">✔ Duyệt xuất kho NPP</button>`
                    : '<small style="color:#22c55e; font-weight:700;">✔ Đã hoàn tất</small>'
                }
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addNewDmsOrder() {
  const agency = document.getElementById('newDmsAgency').value.trim();
  const salesman = document.getElementById('newDmsSales').value.trim() || 'Vũ Minh Đức';
  const amount = Number(document.getElementById('newDmsAmount').value);
  if (!agency || !amount) {
    alert('Vui lòng nhập Tên đại lý và Giá trị đơn hàng!');
    return;
  }
  inAppDmsOrders.unshift({
    code: 'DMS-' + Math.floor(8804 + Math.random() * 1000),
    agency,
    salesman,
    amount,
    status: 'Chờ duyệt xuất kho'
  });
  renderInAppDMS(document.getElementById('appWorkspaceBody'));
}

function approveDmsOrder(idx) {
  inAppDmsOrders[idx].status = 'Đã xuất kho';
  renderInAppDMS(document.getElementById('appWorkspaceBody'));
}

// 5.3. Ứng dụng Chăm sóc Khách hàng One.CRM (Đầy đủ Thêm KH, Cộng/Trừ điểm, Gửi Zalo ZNS)
function renderInAppCRM(container) {
  container.innerHTML = `
    <div class="inapp-tip-banner">
      <strong>💡 Hướng dẫn sử dụng One.CRM:</strong> Bạn có thể <strong>Thêm khách hàng mới</strong> vào hệ thống, <strong>Cộng điểm tích lũy (+100đ)</strong>, <strong>Đổi quà (-200đ)</strong> hoặc <strong>Gửi tin nhắn chăm sóc Zalo ZNS</strong> cho từng khách hàng bên dưới.
    </div>

    <div class="inapp-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <h3 style="color:var(--text-dark);">👑 Quản lý Hồ sơ Khách hàng & Tích điểm Loyalty (One.CRM)</h3>
        <button class="btn btn-primary" onclick="sendBulkZaloZns()">📨 Gửi Chiến dịch Zalo ZNS Toàn bộ KH</button>
      </div>

      <!-- Form thêm khách hàng mới -->
      <div class="inapp-subcard" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">
        <input type="text" id="newCrmName" class="input" placeholder="Nhập Họ và tên khách hàng mới..." style="flex:1; min-width:180px; padding:8px;" />
        <input type="text" id="newCrmPhone" class="input" placeholder="Số điện thoại (VD: 0912...)" style="width:160px; padding:8px;" />
        <select id="newCrmTier" class="input" style="width:160px; padding:8px;">
          <option value="👑 Kim Cương">👑 Hạng Kim Cương</option>
          <option value="⭐ Vàng">⭐ Hạng Vàng</option>
          <option value="🥈 Bạc">🥈 Hạng Bạc</option>
        </select>
        <button class="btn btn-success" onclick="addNewCrmCustomer()">+ Thêm Khách Hàng</button>
      </div>

      <table class="table">
        <thead>
          <tr><th>Mã KH</th><th>Họ và tên Khách hàng</th><th>Số điện thoại</th><th>Hạng thẻ</th><th>Điểm tích lũy</th><th>Thao tác Chăm sóc & Tích điểm</th></tr>
        </thead>
        <tbody>
          ${inAppCrmCustomers
            .map(
              (c, idx) => `
            <tr>
              <td><strong>${c.id}</strong></td>
              <td><strong>${c.name}</strong></td>
              <td>${c.phone}</td>
              <td>${c.tier}</td>
              <td><strong style="color:#22c55e; font-size:14px;">${c.points} điểm</strong></td>
              <td>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button class="btn btn-outline" style="padding:4px 9px; font-size:11.5px;" onclick="addCrmPoints(${idx}, 100)">+ Cộng 100đ</button>
                  <button class="btn btn-outline" style="padding:4px 9px; font-size:11.5px;" onclick="addCrmPoints(${idx}, -200)">🎁 Đổi quà (-200đ)</button>
                  <button class="btn btn-primary" style="padding:4px 9px; font-size:11.5px;" onclick="alert('💬 Đã gửi tin nhắn Zalo ZNS chăm sóc khách hàng ' + '${c.name}' + ' (' + '${c.phone}' + ') thành công!')">💬 Gửi Zalo</button>
                  <button class="btn btn-danger-outline" style="padding:4px 9px; font-size:11.5px;" onclick="deleteCrmCustomer(${idx})">✕</button>
                </div>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addNewCrmCustomer() {
  const name = document.getElementById('newCrmName').value.trim();
  const phone = document.getElementById('newCrmPhone').value.trim();
  const tier = document.getElementById('newCrmTier').value;
  if (!name || !phone) {
    alert('Vui lòng nhập Họ tên và Số điện thoại khách hàng!');
    return;
  }
  const nextId = 'KH0' + (inAppCrmCustomers.length + 1);
  inAppCrmCustomers.unshift({ id: nextId, name, phone, tier, points: 100 });
  renderInAppCRM(document.getElementById('appWorkspaceBody'));
}

function addCrmPoints(idx, delta) {
  if (inAppCrmCustomers[idx].points + delta < 0) {
    alert('Khách hàng không đủ điểm tích lũy để đổi quà!');
    return;
  }
  inAppCrmCustomers[idx].points += delta;
  renderInAppCRM(document.getElementById('appWorkspaceBody'));
}

function deleteCrmCustomer(idx) {
  inAppCrmCustomers.splice(idx, 1);
  renderInAppCRM(document.getElementById('appWorkspaceBody'));
}

function sendBulkZaloZns() {
  alert(`📨 Đã gửi chiến dịch ưu đãi Zalo ZNS tới toàn bộ ${inAppCrmCustomers.length} khách hàng trong hệ thống One.CRM!`);
}

// 5.4. Ứng dụng Dịch vụ ERP & Quản lý Tài sản One.EAM
function renderInAppERP(container, prod) {
  container.innerHTML = `
    <div class="inapp-card">
      <h3 style="color:var(--text-dark); margin-bottom:12px;">🛠️ Bảng Điều khiển Dịch vụ: ${prod.name}</h3>
      <p style="font-size:13.5px; color:var(--text-muted); margin-bottom:16px;">
        Hệ thống dịch vụ đã được kích hoạt cho doanh nghiệp của bạn. Dưới đây là tiến độ triển khai & vận hành trực tuyến:
      </p>
      <table class="table">
        <thead>
          <tr><th>Hạng mục Dịch vụ / Tài sản</th><th>Chuyên gia Phụ trách</th><th>SLA Cam kết</th><th>Trạng thái</th><th>Hành động</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>1. Khảo sát quy trình & Thiết kế Blueprint hệ thống</strong></td>
            <td>Chuyên gia ERP Phạm Hoàng Triều</td>
            <td>24/7</td>
            <td><span style="color:#22c55e; font-weight:700;">✔ Hoàn thành 100%</span></td>
            <td><button class="btn btn-outline" style="padding:4px 10px; font-size:12px;" onclick="alert('📄 Đã tải xuống Tài liệu Thiết kế Hệ thống (Blueprint PDF)!')">📥 Tải biên bản</button></td>
          </tr>
          <tr>
            <td><strong>2. Cấu hình phân hệ Tài chính - Kế toán - Chuỗi cung ứng</strong></td>
            <td>Đội ngũ Kỹ sư OneBS Cloud</td>
            <td>99.9% Uptime</td>
            <td><span style="color:#38bdf8; font-weight:700;">⚡ Đang vận hành</span></td>
            <td><button class="btn btn-primary" style="padding:4px 10px; font-size:12px;" onclick="alert('✅ Đã gửi yêu cầu hỗ trợ kỹ thuật trực tiếp tới chuyên gia OneBS!')">💬 Yêu cầu Hỗ trợ</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

/* ==========================================================================
   6. GIỎ HÀNG & THANH TOÁN (TỰ ĐỘNG TRẢ SẢN PHẨM VỀ KHO ĐÃ MUA)
   ========================================================================== */

function filterCatalog(cat, btnEl) {
  selectedCat = cat;
  document.querySelectorAll('.pos-cat-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderCatalog();
}

async function syncProductsFromServer() {
  try {
    const resp = await onebsApiFetch('/api/products');
    if (!resp.ok) return;
    const data = await resp.json();
    if (!Array.isArray(data.products) || data.products.length === 0) return;

    const byId = new Map(data.products.map((p) => [p.id, p]));
    CATALOG_ITEMS.forEach((item) => {
      const live = byId.get(item.id);
      if (live) {
        item.price = Number(live.price);
        item.stock = Number(live.stock);
        if (live.name) item.name = live.name;
      }
    });

    // Đồng bộ lại đơn giá các sản phẩm đang nằm trong Giỏ hàng
    let cartChanged = false;
    cart.forEach((ci) => {
      const live = byId.get(ci.id);
      if (live && Number(ci.price) !== Number(live.price)) {
        ci.price = Number(live.price);
        cartChanged = true;
      }
    });
    if (cartChanged) {
      if (promoCodeActive) {
        const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
        discountAmount =
          promoCodeActive === 'ONEBS10' ? Math.round(sub * 0.1) : promoCodeActive === 'VIP500' ? Math.min(sub, 500000) : 0;
      }
      saveCartToStorage();
    }

    // Cập nhật giá hiển thị trực tiếp trên 4 thẻ nổi bật tại Trang chủ (index.html)
    document.querySelectorAll('#featuredSolutionsSection .solution-card').forEach((card) => {
      const btn = card.querySelector('button[onclick*="quickOrderProduct("]');
      const match = btn?.getAttribute('onclick')?.match(/quickOrderProduct\('([^']+)'\)/);
      const live = match ? byId.get(match[1]) : null;
      const priceEl = card.querySelector('.price-tag');
      if (live && priceEl) {
        const unitEl = priceEl.querySelector('small');
        const unitHtml = unitEl ? ` <small>${unitEl.textContent}</small>` : '';
        priceEl.innerHTML = `${formatMoney(live.price)}${unitHtml}`;
      }
    });

    renderCatalog();
    renderCart();
  } catch (e) {
    // Giữ dữ liệu dự phòng khi chưa bật server
  }
}

function renderCatalog() {
  const q = (document.getElementById('catalogSearch')?.value || '').trim().toLowerCase();
  const grid = document.getElementById('posItemsGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const filtered = CATALOG_ITEMS.filter((item) => {
    const matchCat = selectedCat === 'ALL' || item.category === selectedCat;
    const matchQ = !q || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  filtered.forEach((item) => {
    const hasStockInfo = typeof item.stock === 'number';
    const outOfStock = hasStockInfo && item.stock <= 0;
    const stockBadge = hasStockInfo
      ? `<span style="font-size:11px; font-weight:700; color:${outOfStock ? '#dc2626' : '#16a34a'};">${outOfStock ? '⛔ Hết hàng' : `📦 Còn ${item.stock}`}</span>`
      : '';

    const div = document.createElement('div');
    div.className = 'pos-item';
    div.onclick = () => openServiceDetail(item.id);
    div.innerHTML = `
      <div style="position:relative;">
        <img src="${item.image}" alt="${item.name}" class="${item.id === 'HW01' ? 'hardware-photo' : ''}" />
        <span style="position:absolute; top:8px; left:8px; background:rgba(4,30,66,0.85); color:#38bdf8; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:700;">
          ${item.badge}
        </span>
      </div>
      <div class="pos-item-info">
        <div>
          <div class="pos-item-title">${item.name}</div>
          <div style="font-size:11.5px; color:var(--text-muted); margin-bottom:6px;">${item.desc}</div>
          ${stockBadge ? `<div style="margin-bottom:8px;">${stockBadge}</div>` : ''}
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span class="pos-item-price">${formatMoney(item.price)}</span>
          <button type="button" class="btn btn-primary" style="padding:5px 10px; font-size:12px;" ${outOfStock ? 'disabled' : ''} onclick="event.stopPropagation(); addToCart('${item.id}')">${outOfStock ? 'Hết hàng' : '+ Chọn mua'}</button>
        </div>
      </div>
    `;
    grid.appendChild(div);
  });
}

function quickOrderProduct(productId) {
  if (!currentUser) {
    pendingProductId = productId;
    pendingGoCart = true;
    openAuthModal(
      'LOGIN',
      '🔒 Bạn cần Đăng nhập hoặc Đăng ký tài khoản OneBS trước khi đặt mua giải pháp này!'
    );
    return;
  }
  addToCart(productId, true);
  if (document.body?.dataset?.page === 'cart') {
    document.getElementById('cartSectionWrap')?.scrollIntoView({ behavior: 'smooth' });
  } else {
    window.location.href = toPageUrl('/giohang');
  }
}

function addToCart(productId, silent = false) {
  if (!currentUser) {
    pendingProductId = productId;
    pendingGoCart = false;
    openAuthModal(
      'LOGIN',
      '🔒 Vui lòng Đăng nhập hoặc Đăng ký tài khoản trước khi thêm sản phẩm vào giỏ hàng!'
    );
    return;
  }

  const prod = CATALOG_ITEMS.find((p) => p.id === productId);
  if (!prod) return;

  const existing = cart.find((i) => i.id === productId);
  const nextQty = (existing ? existing.qty : 0) + 1;
  if (typeof prod.stock === 'number' && nextQty > prod.stock) {
    showOnebsToast(`<span>⚠️ Sản phẩm <strong>${escapeHtml(prod.name)}</strong> chỉ còn ${prod.stock} gói/bộ trong kho!</span>`);
    return;
  }
  if (existing) {
    existing.qty = nextQty;
  } else {
    cart.push({
      id: prod.id,
      name: prod.name,
      price: prod.price,
      qty: 1,
      image: prod.image
    });
  }
  checkoutCompletedSuccess = false;
  saveCartToStorage();
  renderCart();

  if (!silent && document.body?.dataset?.page !== 'cart') {
    showOnebsToast(
      `<span>✅ Đã thêm <strong>${escapeHtml(prod.name)}</strong> vào giỏ</span>
       <a href="${toPageUrl('/giohang')}" class="btn btn-warning" style="padding:4px 10px; font-size:12px; text-decoration:none;">🛒 Tới Giỏ hàng →</a>`
    );
  }
}

function changeQty(productId, delta) {
  if (!currentUser) return;
  const item = cart.find((i) => i.id === productId);
  if (!item) return;
  checkoutCompletedSuccess = false;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.id !== productId);
  }
  if (promoCodeActive) {
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    discountAmount = promoCodeActive === 'ONEBS10' ? Math.round(subtotal * 0.1) : promoCodeActive === 'VIP500' ? Math.min(subtotal, 500000) : 0;
  }
  saveCartToStorage();
  renderCart();
}

function removeCartItem(productId) {
  checkoutCompletedSuccess = false;
  cart = cart.filter((i) => i.id !== productId);
  if (cart.length === 0) {
    discountAmount = 0;
    promoCodeActive = '';
  } else if (promoCodeActive) {
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    discountAmount = promoCodeActive === 'ONEBS10' ? Math.round(subtotal * 0.1) : promoCodeActive === 'VIP500' ? Math.min(subtotal, 500000) : 0;
  }
  saveCartToStorage();
  renderCart();
}

function clearCart(resetStep = true) {
  cart = [];
  discountAmount = 0;
  promoCodeActive = '';
  if (resetStep) {
    checkoutCompletedSuccess = false;
    currentCartStep = 1;
  }
  const promoInp = document.getElementById('promoCodeInput');
  const promoMsg = document.getElementById('promoMsg');
  if (promoInp) promoInp.value = '';
  if (promoMsg) promoMsg.style.display = 'none';
  saveCartToStorage();
  renderCart();
}

function toggleCartSidebarPanel(key) {
  const map = {
    ref: 'cartPanelRef',
    promo: 'cartPanelPromo',
    gift: 'cartPanelGift'
  };
  const el = document.getElementById(map[key]);
  if (!el) return;
  const open = el.classList.toggle('open');
  if (open) {
    el.querySelector('input')?.focus();
  }
}

function applyReferralCode() {
  const val = (document.getElementById('refCodeInput')?.value || '').trim();
  const msg = document.getElementById('refCodeMsg');
  referralCode = val;
  if (msg) {
    msg.style.display = 'block';
    msg.style.color = val ? '#16a34a' : '#dc2626';
    msg.textContent = val ? `✔ Đã lưu mã giới thiệu: ${val}` : 'Vui lòng nhập mã giới thiệu trước khi lưu.';
  }
}

function syncCheckoutEmail(val) {
  checkoutEmail = String(val || '').trim();
  const inp1 = document.getElementById('checkoutEmailInput');
  const inp2 = document.getElementById('checkoutEmailConfirmInput');
  if (inp1 && inp1.value !== val) inp1.value = val;
  if (inp2 && inp2.value !== val) inp2.value = val;
}

function toggleEInvoice(checked) {
  eInvoiceEnabled = Boolean(checked);
  const box = document.getElementById('eInvoiceFieldsBox');
  if (box) box.style.display = eInvoiceEnabled ? 'block' : 'none';
}

function applyPromoCode() {
  if (!currentUser) {
    openAuthModal('LOGIN', '🔒 Vui lòng Đăng nhập trước khi áp dụng mã ưu đãi!');
    return;
  }
  if (cart.length === 0) {
    alert('Vui lòng chọn ít nhất 1 sản phẩm vào giỏ hàng trước khi áp mã ưu đãi!');
    return;
  }

  const code = (document.getElementById('promoCodeInput')?.value || '').trim().toUpperCase();
  const msg = document.getElementById('promoMsg');
  if (msg) msg.style.display = 'block';

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  if (code === 'ONEBS10') {
    promoCodeActive = 'ONEBS10';
    discountAmount = Math.round(subtotal * 0.1);
    if (msg) {
      msg.style.color = '#16a34a';
      msg.textContent = '✔ Đã áp dụng mã ONEBS10: Giảm 10% tổng giá trị đơn hàng!';
    }
  } else if (code === 'VIP500') {
    promoCodeActive = 'VIP500';
    discountAmount = Math.min(subtotal, 500000);
    if (msg) {
      msg.style.color = '#16a34a';
      msg.textContent = '✔ Đã áp dụng mã VIP500: Giảm trực tiếp 500.000 ₫!';
    }
  } else {
    promoCodeActive = '';
    discountAmount = 0;
    if (msg) {
      msg.style.color = '#dc2626';
      msg.textContent = '✕ Mã ưu đãi không hợp lệ (Thử nhập: ONEBS10 hoặc VIP500).';
    }
  }
  saveCartToStorage();
  renderCart();
}

function goToCartStep(step) {
  if (step > 1) {
    if (!currentUser) {
      openAuthModal('LOGIN', '🔒 Vui lòng Đăng nhập hoặc Đăng ký tài khoản OneBS trước khi tiếp tục thanh toán!');
      return;
    }
    if (cart.length === 0) {
      showOnebsToast('<span>🛒 Giỏ hàng đang trống! Hãy chọn giải pháp trước khi tiếp tục.</span>');
      currentCartStep = 1;
      renderCart();
      return;
    }

    const emailCandidate = (
      (currentCartStep === 2
        ? document.getElementById('checkoutEmailConfirmInput')?.value
        : document.getElementById('checkoutEmailInput')?.value) ||
      checkoutEmail ||
      currentUser.email ||
      ''
    ).trim();

    if (!emailCandidate || !emailCandidate.includes('@')) {
      showOnebsToast('<span>📧 Vui lòng nhập Email hợp lệ để nhận thông tin đơn hàng &amp; License!</span>');
      const targetInp = document.getElementById(
        currentCartStep === 2 ? 'checkoutEmailConfirmInput' : 'checkoutEmailInput'
      );
      targetInp?.focus();
      return;
    }
    syncCheckoutEmail(emailCandidate);
  }

  if (step === 3 && eInvoiceEnabled) {
    const taxCode = (document.getElementById('eInvoiceTaxInput')?.value || '').trim();
    if (!taxCode) {
      showOnebsToast('<span>🧾 Vui lòng nhập Mã số thuế doanh nghiệp để xuất Hóa đơn điện tử!</span>');
      document.getElementById('eInvoiceTaxInput')?.focus();
      return;
    }
  }

  checkoutCompletedSuccess = false;
  currentCartStep = step;
  renderCart();
  document.getElementById('cartStepper')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function getTotals() {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const afterDisc = Math.max(0, subtotal - discountAmount);
  const vat = Math.round(afterDisc * 0.08);
  const total = afterDisc + vat;
  return { subtotal, count, discount: discountAmount, vat, total };
}

function renderCart() {
  const t = getTotals();
  const headerCartCount = document.getElementById('headerCartCount');
  if (headerCartCount) headerCartCount.textContent = t.count;
  const prodCountEl = document.getElementById('productsPageCartCount');
  if (prodCountEl) prodCountEl.textContent = t.count;
  const pageCountEl = document.getElementById('cartPageCountLabel');
  if (pageCountEl) pageCountEl.textContent = t.count;

  if (!checkoutCompletedSuccess && cart.length === 0 && currentCartStep > 1) {
    currentCartStep = 1;
  }

  const list = document.getElementById('cartItemsList');
  if (list) {
    list.innerHTML = '';

    if (!currentUser) {
      list.innerHTML = `
        <div style="text-align:center; padding:34px 16px; color:var(--text-muted);">
          <div style="font-size:34px; margin-bottom:8px;">🔒</div>
          <strong style="color:var(--text-dark);">Vui lòng Đăng nhập để đặt mua sản phẩm</strong><br/>
          <span style="font-size:13px;">Nhấn nút Đăng nhập bên trên để quản lý giỏ hàng &amp; nhận bản quyền vào tài khoản.</span>
        </div>
      `;
    } else if (cart.length === 0) {
      list.innerHTML = `
        <div style="text-align:center; padding:34px 16px; color:var(--text-muted);">
          <div style="font-size:34px; margin-bottom:8px;">🛒</div>
          <strong style="color:var(--text-dark);">Giỏ hàng của bạn đang trống</strong><br/>
          <span style="font-size:13px; display:block; margin:6px 0 14px;">Hãy chọn phần mềm hoặc gói tư vấn ERP từ trang Sản phẩm / Dịch vụ để thêm vào giỏ.</span>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
            <a href="${toPageUrl('/sanpham')}" class="btn btn-primary" style="text-decoration:none; font-size:12.5px;">💻 Xem Sản phẩm</a>
            <a href="${toPageUrl('/dichvu')}" class="btn btn-outline" style="text-decoration:none; font-size:12.5px;">💼 Xem Dịch vụ ERP</a>
          </div>
        </div>
      `;
    } else {
      cart.forEach((item) => {
        const catItem = CATALOG_ITEMS.find((p) => p.id === item.id);
        const origLineTotal = item.price * item.qty;
        const hasPercentPromo = promoCodeActive === 'ONEBS10';
        const finalLineTotal = hasPercentPromo ? Math.round(origLineTotal * 0.9) : origLineTotal;

        const div = document.createElement('div');
        div.className = 'checkout-item-card';
        div.innerHTML = `
          <img class="checkout-item-thumb" src="${item.image}" alt="${escapeHtml(item.name)}" />
          <div class="checkout-item-info">
            <div class="checkout-item-title">${escapeHtml(item.name)}</div>
            <div class="checkout-item-cat">${escapeHtml(catItem ? catItem.category : 'Giải pháp OneBS')} · ${formatMoney(item.price)} / gói</div>
            <div class="checkout-item-stock">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
              </svg>
              <span>Tình trạng: <strong>Sẵn sàng kích hoạt</strong></span>
            </div>
          </div>

          <div class="checkout-item-qty">
            <button type="button" class="checkout-qty-btn" onclick="changeQty('${item.id}', -1)" aria-label="Giảm số lượng">-</button>
            <span class="checkout-qty-val">${item.qty}</span>
            <button type="button" class="checkout-qty-btn" onclick="changeQty('${item.id}', 1)" aria-label="Tăng số lượng">+</button>
          </div>

          <div class="checkout-item-price-col">
            <div style="text-align: right;">
              <div class="checkout-item-price">${formatMoney(finalLineTotal)}</div>
              ${
                hasPercentPromo
                  ? `<div class="checkout-discount-row"><span class="checkout-discount-pill">-10%</span><span class="checkout-old-price">${formatMoney(origLineTotal)}</span></div>`
                  : ''
              }
            </div>
            <button type="button" class="checkout-trash-btn" onclick="removeCartItem('${item.id}')" title="Xóa sản phẩm khỏi giỏ" aria-label="Xóa sản phẩm">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
            </button>
          </div>
        `;
        list.appendChild(div);
      });
    }
  }

  const lblSub = document.getElementById('lblSubtotal');
  const lblDisc = document.getElementById('lblDiscount');
  const rowDisc = document.getElementById('rowDiscountLine');
  const lblVat = document.getElementById('lblVat');
  const lblGrand = document.getElementById('lblGrandTotal');
  const lblStep2 = document.getElementById('lblStep2Total');
  const lblStep3 = document.getElementById('lblStep3Total');
  if (lblSub) lblSub.textContent = formatMoney(t.subtotal);
  if (lblDisc) lblDisc.textContent = '-' + formatMoney(t.discount);
  if (rowDisc) rowDisc.style.display = t.discount > 0 ? 'flex' : 'none';
  if (lblVat) lblVat.textContent = formatMoney(t.vat);
  if (lblGrand) lblGrand.textContent = formatMoney(t.total);
  if (lblStep2) lblStep2.textContent = formatMoney(t.total);
  if (lblStep3) lblStep3.textContent = formatMoney(t.total);

  const qrAmt = document.getElementById('qrPayAmount');
  if (qrAmt) qrAmt.textContent = formatMoney(t.total);
  const cashInp = document.getElementById('cashGivenInput');
  if (cashInp) cashInp.value = t.total;
  const promoInp = document.getElementById('promoCodeInput');
  if (promoInp && promoCodeActive && !promoInp.value) promoInp.value = promoCodeActive;

  // Cập nhật Stepper 3 bước & hiển thị View tương ứng trên trang Giỏ hàng
  const stepper = document.getElementById('cartStepper');
  if (stepper) {
    stepper.querySelectorAll('.checkout-step').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.classList.toggle('active', s === currentCartStep);
      btn.classList.toggle('done', s < currentCartStep);
    });
    document.getElementById('stepLine12')?.classList.toggle('done', currentCartStep > 1);
    document.getElementById('stepLine23')?.classList.toggle('done', currentCartStep > 2);

    const v1 = document.getElementById('cartStep1View');
    const v2 = document.getElementById('cartStep2View');
    const v3 = document.getElementById('cartStep3View');
    const payGrid3 = document.getElementById('cartStep3PayGrid');
    const successBox = document.getElementById('checkoutSuccessPanel');

    if (v1) v1.style.display = currentCartStep === 1 ? 'grid' : 'none';
    if (v2) v2.style.display = currentCartStep === 2 ? 'grid' : 'none';
    if (v3) v3.style.display = currentCartStep === 3 ? 'block' : 'none';

    if (currentCartStep === 3 && !checkoutCompletedSuccess) {
      if (payGrid3) payGrid3.style.display = 'grid';
      if (successBox) successBox.style.display = 'none';
      const buyerEl = document.getElementById('step3BuyerLabel');
      const emailEl = document.getElementById('step3EmailLabel');
      const eInvEl = document.getElementById('step3EInvoiceLabel');
      const role = currentUser ? normalizeUserRole(currentUser.role) : 'customer';
      const isOperator = role === 'staff' || role === 'admin';
      if (buyerEl) buyerEl.textContent = currentUser ? `${currentUser.fullName} (${getRoleLabel(role)})` : 'Khách hàng';
      if (emailEl) emailEl.textContent = checkoutEmail || currentUser?.email || '—';
      if (eInvEl) eInvEl.textContent = eInvoiceEnabled ? 'Có xuất VAT' : 'Không';

      const confirmBtn = document.getElementById('btnStep3Confirm');
      const roleNoticeEl = document.getElementById('step3RoleNotice');
      if (confirmBtn) {
        confirmBtn.className = isOperator ? 'btn checkout-btn-emerald' : 'btn checkout-btn-blue';
        confirmBtn.innerHTML = isOperator
          ? `✓ Kích hoạt Đơn ngay (Quyền ${escapeHtml(getRoleLabel(role))})`
          : '📨 Gửi Xác nhận Thanh toán (Chờ Duyệt)';
      }
      if (roleNoticeEl) {
        roleNoticeEl.innerHTML = isOperator
          ? `Bạn đang đăng nhập với vai trò <strong>${escapeHtml(getRoleLabel(role))}</strong> — đơn hàng sẽ được duyệt và kích hoạt bản quyền trực tiếp.`
          : 'Sau khi bấm gửi, đơn hàng ở trạng thái <strong>Chờ duyệt</strong>. Chỉ <strong>Nhân Viên</strong> hoặc <strong>Admin</strong> mới có quyền duyệt &amp; cấp bản quyền.';
      }
      selectPaymentTab(payMethod || 'VIETQR');
    }
  }
}

function openPaymentModal() {
  if (!currentUser) {
    openAuthModal(
      'LOGIN',
      '🔒 Bạn phải Đăng nhập hoặc Đăng ký tài khoản trước khi thực hiện thanh toán!'
    );
    return;
  }

  if (cart.length === 0) {
    if (document.body?.dataset?.page === 'cart') {
      alert('Giỏ hàng của bạn đang trống! Hãy chọn giải pháp từ trang Sản phẩm hoặc Dịch vụ trước khi thanh toán.');
      return;
    }
    window.location.href = toPageUrl('/giohang');
    return;
  }

  if (document.body?.dataset?.page === 'cart') {
    goToCartStep(3);
    return;
  }

  const modal = document.getElementById('paymentModal');
  if (!modal) {
    window.location.href = toPageUrl('/giohang');
    return;
  }

  const t = getTotals();
  document.getElementById('payModalTotal').textContent = formatMoney(t.total);
  document.getElementById('qrPayAmount').textContent = formatMoney(t.total);
  document.getElementById('cashGivenInput').value = t.total;
  selectPaymentTab('VIETQR');
  modal.classList.add('show');
}

function closePaymentModal() {
  document.getElementById('paymentModal')?.classList.remove('show');
}

function selectPaymentTab(method) {
  payMethod = method;
  document.getElementById('tabPayQr')?.classList.toggle('active', method === 'VIETQR');
  document.getElementById('tabPayCard')?.classList.toggle('active', method === 'CARD');
  document.getElementById('tabPayCash')?.classList.toggle('active', method === 'CASH');

  document.getElementById('methodCardVIETQR')?.classList.toggle('active', method === 'VIETQR');
  document.getElementById('methodCardCARD')?.classList.toggle('active', method === 'CARD');
  document.getElementById('methodCardCASH')?.classList.toggle('active', method === 'CASH');

  const headingEl = document.getElementById('step3MethodHeading');
  if (headingEl) {
    headingEl.textContent =
      method === 'CARD'
        ? 'Thanh toán bằng Thẻ Ngân hàng / Napas'
        : method === 'CASH'
        ? 'Xác nhận Thanh toán Tiền mặt / Hợp đồng B2B'
        : 'Quét mã VietQR để thanh toán đơn hàng';
  }

  const qrBox = document.getElementById('boxPayQr');
  const cardBox = document.getElementById('boxPayCard');
  const cashBox = document.getElementById('boxPayCash');
  if (qrBox) qrBox.style.display = method === 'VIETQR' ? 'block' : 'none';
  if (cardBox) cardBox.style.display = method === 'CARD' ? 'block' : 'none';
  if (cashBox) cashBox.style.display = method === 'CASH' ? 'block' : 'none';
}

async function confirmPaymentSuccess() {
  if (!currentUser) {
    openAuthModal('LOGIN', '🔒 Vui lòng Đăng nhập trước khi xác nhận thanh toán!');
    return;
  }
  if (cart.length === 0) {
    alert('Giỏ hàng đang trống! Hãy chọn thêm sản phẩm từ trang Sản phẩm hoặc Dịch vụ.');
    return;
  }

  const t = getTotals();

  if (payMethod === 'CASH') {
    const given = Number(document.getElementById('cashGivenInput')?.value) || 0;
    if (given < t.total) {
      alert('Số tiền thanh toán chưa đủ tổng giá trị đơn hàng!');
      return;
    }
  }

  const actorRole = normalizeUserRole(currentUser.role);
  const isOperator = actorRole === 'staff' || actorRole === 'admin';
  let finalOrderStatus = isOperator ? 'paid' : 'pending_approval';
  let orderCode = 'ONEBS-' + Math.floor(100000 + Math.random() * 900000);
  const d = new Date();
  const timeStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  const referralCode = (document.getElementById('refCodeInput')?.value || '').trim();
  const giftRecipient = (document.getElementById('giftRecipientInput')?.value || '').trim();
  const einvoiceTaxCode = (document.getElementById('eInvoiceTaxInput')?.value || '').trim();
  const einvoiceCompany = (document.getElementById('eInvoiceCompanyInput')?.value || '').trim();
  const deliverEmailReq = (checkoutEmail || currentUser.email || '').trim();

  let pgLicenses = null;
  let finalTotal = t.total;
  let savedToServer = false;
  try {
    const resp = await onebsApiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentMethod: payMethod,
        promoCode: promoCodeActive || '',
        referralCode,
        giftRecipient,
        checkoutEmail: deliverEmailReq,
        einvoiceEnabled: Boolean(eInvoiceEnabled),
        einvoiceTaxCode,
        einvoiceCompany,
        items: cart.map((ci) => ({ id: ci.id, qty: ci.qty }))
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      if (resp.status === 401) {
        openAuthModal('LOGIN', '🔒 Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để hoàn tất đặt hàng!');
        return;
      }
      alert('❌ Không thể tạo đơn hàng trên hệ thống: ' + (data.error || `HTTP ${resp.status}`));
      return;
    }
    savedToServer = true;
    orderCode = data.orderCode || orderCode;
    if (data.orderStatus) finalOrderStatus = data.orderStatus;
    if (typeof data.total === 'number') finalTotal = data.total;
    pgLicenses = data.licenses || null;
  } catch (e) {
    // Chỉ fallback localStorage khi máy chủ offline hoàn toàn
    showOnebsToast('<span>⚠️ Máy chủ tạm ngoại tuyến — đơn hàng đang lưu ở chế độ demo cục bộ.</span>');
  }

  const isPending = finalOrderStatus !== 'paid';
  const defaultItemStatus = isPending ? 'pending' : 'active';
  const purchasedList = getPurchasedDB();
  const itemsToSave =
    pgLicenses ||
    cart.map((item) => ({
      orderId: orderCode,
      productId: item.id,
      name: item.name,
      qty: item.qty,
      status: defaultItemStatus,
      licenseKey: 'ONEBS-KEY-' + Math.random().toString(36).substring(2, 7).toUpperCase() + '-2026'
    }));

  // Đồng bộ bảng orders nội bộ phục vụ fallback offline
  const localOrders = getOrdersDB();
  localOrders.unshift({
    orderCode,
    total: finalTotal,
    paymentMethod: payMethod,
    status: finalOrderStatus,
    promoCode: promoCodeActive || '',
    referralCode,
    giftRecipient,
    checkoutEmail: deliverEmailReq,
    einvoiceEnabled: Boolean(eInvoiceEnabled),
    einvoiceTaxCode,
    einvoiceCompany,
    savedToServer,
    time: timeStr,
    buyerName: currentUser.fullName,
    buyerUsername: currentUser.username,
    buyerPhone: currentUser.phone || '',
    buyerEmail: checkoutEmail || currentUser.email || '',
    reviewerName: isPending ? null : currentUser.fullName,
    items: itemsToSave.map((it) => ({
      productId: it.productId,
      name: it.name,
      qty: it.qty,
      licenseKey: it.licenseKey,
      status: it.status || defaultItemStatus
    }))
  });
  saveOrdersDB(localOrders);

  itemsToSave.forEach((item) => {
    const catItem = CATALOG_ITEMS.find((p) => p.id === item.productId);
    purchasedList.unshift({
      itemId: item.itemId || null,
      orderId: item.orderId || orderCode,
      orderStatus: finalOrderStatus,
      username: currentUser.username,
      productId: item.productId,
      name: item.name,
      workspaceName: item.workspaceName || item.name,
      note: item.note || '',
      status: item.status || defaultItemStatus,
      qty: item.qty,
      image: catItem ? catItem.image : 'assets/images/omni-pos.jpg',
      licenseKey: item.licenseKey,
      time: timeStr
    });
  });
  savePurchasedDB(purchasedList);

  closePaymentModal();
  const payGrid3 = document.getElementById('cartStep3PayGrid');
  const successBox = document.getElementById('checkoutSuccessPanel');

  if (successBox) {
    checkoutCompletedSuccess = true;
    currentCartStep = 3;
    clearCart(false);
    if (payGrid3) payGrid3.style.display = 'none';
    successBox.style.display = 'block';
    successBox.className = isPending ? 'checkout-pending-panel' : 'checkout-success-panel';
    const deliverEmail = checkoutEmail || currentUser.email || '';
    const extraMeta = [
      deliverEmail ? `Email nhận: <strong>${escapeHtml(deliverEmail)}</strong>` : '',
      eInvoiceEnabled ? 'Hóa đơn điện tử: <strong>Có xuất VAT</strong>' : ''
    ]
      .filter(Boolean)
      .join(' · ');

    successBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
        <div>
          <span class="detail-badge">${
            isPending
              ? `⏳ Đang chờ Nhân Viên / Admin duyệt • ${payMethod}`
              : `✅ Đã kích hoạt (${escapeHtml(getRoleLabel(actorRole))}) • ${payMethod}`
          }</span>
          <h3 style="font-size:19px; color:var(--text-dark); margin:8px 0 4px;">
            ${
              isPending
                ? `Đã tiếp nhận Đơn hàng #${escapeHtml(orderCode)} (Chờ duyệt thanh toán)`
                : `Đã kích hoạt Đơn hàng #${escapeHtml(orderCode)}`
            }
          </h3>
          <p style="font-size:13.5px; color:var(--text-muted); margin-bottom:10px;">
            ${
              isPending
                ? `Yêu cầu thanh toán của <strong>${escapeHtml(currentUser.fullName)}</strong> đã được chuyển cho <strong>Nhân Viên / Admin OneBS</strong> kiểm tra. Bản quyền sẽ tự mở khóa sau khi duyệt`
                : `Toàn bộ phần mềm &amp; Mã bản quyền đã được kích hoạt vào tài khoản <strong>${escapeHtml(currentUser.fullName)}</strong>`
            }${extraMeta ? ` (${extraMeta})` : ''}:
          </p>
        </div>
        <a href="${toPageUrl('/donhang')}" class="btn btn-warning" style="text-decoration:none; font-size:13.5px;">
          ${isPending ? '📦 Theo dõi trạng thái Đơn hàng →' : '📦 Tới Đơn hàng &amp; Mở Ứng dụng →'}
        </a>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; margin-top:6px;">
        ${itemsToSave
          .map(
            (it) => `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:var(--bg-surface); border:1px solid var(--border); padding:10px 14px; border-radius:10px;">
            <div>
              <strong>${escapeHtml(it.name)}</strong> <small>(SL: ${it.qty})</small>
            </div>
            <span class="vault-key-inline">${
              isPending ? '🔒 Cấp mã sau khi Nhân viên duyệt' : `🔑 ${escapeHtml(it.licenseKey)}`
            }</span>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    successBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    await renderMyPurchasedProducts();
    return;
  }

  clearCart(true);
  await openAccountVaultModal(
    isPending
      ? `⏳ Đã gửi đơn #${orderCode}! Vui lòng chờ Nhân viên hoặc Admin duyệt thanh toán để mở khóa License.`
      : `✅ Thanh toán thành công đơn #${orderCode}! Các gói sản phẩm & Mã bản quyền đã được lưu gọn vào Kho Tài khoản.`
  );
}

function purgeOldOmnisoftCache() {
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.toUpperCase().includes('OMNISOFT')) {
        localStorage.removeItem(k);
      }
    });
    const cleanText = (str) =>
      String(str || '')
        .replace(/Omni\.POS/g, 'One.POS')
        .replace(/Omni\.DMS/g, 'One.DMS')
        .replace(/Omni\.CRM/g, 'One.CRM')
        .replace(/Omni\.EAM/g, 'One.EAM')
        .replace(/Omni\.Ecommerce/g, 'One.Ecommerce')
        .replace(/OmniPos@2025/g, 'OnePos@2025')
        .replace(/OMNISOFT/g, 'ONEBS')
        .replace(/OmniSoft/g, 'OneBS')
        .replace(/omnisoft\.vn/gi, 'onebs.vn');

    [USERS_STORAGE_KEY, SESSION_STORAGE_KEY, PURCHASED_STORAGE_KEY].forEach((k) => {
      const val = localStorage.getItem(k);
      if (val && /omnisoft|omni\.|omnipos|unsplash\.com/i.test(val)) {
        if (k === PURCHASED_STORAGE_KEY) {
          try {
            const arr = JSON.parse(cleanText(val)).map((p) => {
              const cat = CATALOG_ITEMS.find((c) => c.id === p.productId);
              return { ...p, image: cat ? cat.image : 'assets/images/omni-pos.jpg' };
            });
            localStorage.setItem(k, JSON.stringify(arr));
            return;
          } catch (err) {}
        }
        localStorage.setItem(k, cleanText(val));
      }
    });
  } catch (e) {}
}

/* ==========================================================================
   7. CHUYỂN ĐỔI GIAO DIỆN SÁNG / TỐI (DARK MODE - CSS CUSTOM PROPERTIES)
   ========================================================================== */
function syncThemeButtonsUI(theme) {
  const icon = theme === 'dark' ? '☀️' : '🌙';
  const mainBtn = document.getElementById('themeToggleBtn');
  if (mainBtn) mainBtn.textContent = icon;
  document.querySelectorAll('.js-theme-toggle-btn').forEach((b) => {
    b.textContent = icon;
  });
}

function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  const nextTheme = isDark ? 'light' : 'dark';
  html.setAttribute('data-theme', nextTheme);
  localStorage.setItem('OneBS_THEME', nextTheme);
  syncThemeButtonsUI(nextTheme);
}

document.addEventListener('DOMContentLoaded', () => {
  purgeOldOmnisoftCache();

  const savedTheme = localStorage.getItem('OneBS_THEME') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  syncThemeButtonsUI(savedTheme);

  try {
    const portal = getCurrentPortalRole();
    const saved = localStorage.getItem(getPortalSessionKey(portal));
    if (saved) {
      const parsedUser = JSON.parse(saved);
      if (parsedUser && normalizeUserRole(parsedUser.role) === portal) {
        currentUser = parsedUser;
      } else {
        localStorage.removeItem(getPortalSessionKey(portal));
      }
    }
  } catch (e) {}

  if (getCurrentPortalRole() === 'customer') {
    loadCartFromStorage();
  }

  const params = new URLSearchParams(location.search);
  const page = document.body?.dataset?.page || 'home';

  initHeroSlider();
  updateAuthUI();
  syncProductsFromServer();

  if (page === 'products' || document.getElementById('posItemsGrid')) {
    const qParam = params.get('q');
    const catParam = params.get('cat');
    if (catParam) selectedCat = catParam;
    const searchInp = document.getElementById('catalogSearch');
    if (searchInp && qParam) searchInp.value = qParam;
    renderCatalog();
    const detailParam = params.get('detail');
    if (detailParam && SERVICE_DETAILS[detailParam]) {
      openServiceDetail(detailParam);
    }
  }

  if (page === 'about' || document.getElementById('aboutTabContent')) {
    const tabParam = params.get('tab');
    switchAboutTab(tabParam || 'mission');
  }

  if (page === 'services' || document.getElementById('servicesPageInspector')) {
    const detailParam = params.get('detail');
    if (detailParam && SERVICES_PAGE_KEYS.includes(detailParam)) {
      activeServicePageKey = detailParam;
    }
    renderServicesPage();
  }

  if (page === 'cart') {
    selectPaymentTab(payMethod || 'VIETQR');
  }

  if (page === 'contact' || document.getElementById('docsArticleBody')) {
    const ch = (params.get('channel') || 'EMAIL').toUpperCase();
    const topic = params.get('topic') || '';
    const docId = params.get('doc') || 'doc_contact';
    initDocsHelpCenter(docId, topic, ch);
  }

  initScrollActiveNav();
});

/* ==========================================================================
   8. TƯƠNG TÁC FOOTER, TÌM GIẢI PHÁP NHANH & CỔNG LIÊN HỆ / TƯ VẤN ONEBS
   ========================================================================== */
let activeContactChannel = 'EMAIL';

function focusCatalogSolution(query, category = 'ALL') {
  if (!document.getElementById('posItemsGrid')) {
    const qs = new URLSearchParams();
    if (query) qs.set('q', query);
    if (category && category !== 'ALL') qs.set('cat', category);
    window.location.href = toPageUrl(`/sanpham?${qs.toString()}`);
    return;
  }

  selectedCat = category;
  document.querySelectorAll('.pos-cat-btn').forEach((btn) => {
    const txt = btn.textContent || '';
    const isAll = category === 'ALL' && txt.includes('Tất cả');
    const isMatch = (category !== 'ALL' && txt.includes(category)) || isAll;
    btn.classList.toggle('active', isMatch);
  });

  const searchInput = document.getElementById('catalogSearch');
  if (searchInput) {
    searchInput.value = query || '';
  }
  renderCatalog();

  const sec = document.getElementById('posOrderSection');
  if (sec) sec.scrollIntoView({ behavior: 'smooth' });

  setTimeout(() => {
    document.querySelectorAll('#posItemsGrid .pos-item').forEach((card) => {
      card.classList.add('highlight-pulse');
      setTimeout(() => card.classList.remove('highlight-pulse'), 2200);
    });
  }, 350);
}

function openContactModal(channel = 'EMAIL', preselectTopic = '') {
  activeContactChannel = channel || 'EMAIL';
  ['EMAIL', 'ZALO', 'PHONE'].forEach((ch) => {
    const el = document.getElementById('channelCard' + ch);
    if (el) el.classList.toggle('active', ch === activeContactChannel);
  });

  const nameEl = document.getElementById('contactNameInput');
  const contactEl = document.getElementById('contactPhoneEmailInput');
  const topicEl = document.getElementById('contactTopicSelect');
  const banner = document.getElementById('contactSuccessBanner');

  if (banner) {
    banner.style.display = 'none';
    banner.textContent = '';
  }
  if (currentUser) {
    if (nameEl && !nameEl.value) nameEl.value = currentUser.fullName || '';
    if (contactEl && !contactEl.value) contactEl.value = currentUser.phone || currentUser.email || '';
  }
  if (topicEl && preselectTopic) {
    Array.from(topicEl.options).forEach((opt) => {
      if (opt.value.includes(preselectTopic) || opt.textContent.includes(preselectTopic)) {
        topicEl.value = opt.value;
      }
    });
  }

  document.getElementById('contactSupportModal').classList.add('show');
}

function closeContactModal() {
  document.getElementById('contactSupportModal').classList.remove('show');
}

function copySupportInfo(text, label) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
  const msg = `📋 Đã sao chép ${label}: ${text}`;
  const banner = document.getElementById('contactSuccessBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.textContent = msg;
  }
  const pageBanner = document.getElementById('pageContactSuccess');
  if (pageBanner) {
    pageBanner.style.display = 'block';
    pageBanner.textContent = msg;
  }
  showOnebsToast(`<span>${escapeHtml(msg)}</span>`);
}

async function submitContactPayload({ channel, fullName, contactInfo, topic, message }) {
  let ticketId = Math.floor(1000 + Math.random() * 9000);
  let ticketLabel = 'CSKH-' + ticketId;
  const nowStr = new Date().toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  try {
    const resp = await onebsApiFetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: currentUser ? currentUser.id : null,
        channel,
        fullName,
        contactInfo,
        topic,
        message
      })
    });
    if (resp.ok) {
      const data = await resp.json();
      if (data.ticket && data.ticket.id) {
        ticketId = data.ticket.id;
        ticketLabel = `CSKH-${data.ticket.id}`;
      }
    }
  } catch (err) {}

  const list = getContactsDB();
  list.unshift({
    id: ticketId,
    channel,
    fullName,
    contactInfo,
    topic,
    message,
    status: 'new',
    time: nowStr
  });
  saveContactsDB(list);
  return ticketLabel;
}

async function submitContactRequest(e) {
  e.preventDefault();
  const fullName = document.getElementById('contactNameInput').value.trim();
  const contactInfo = document.getElementById('contactPhoneEmailInput').value.trim();
  const topic = document.getElementById('contactTopicSelect').value;
  const message = document.getElementById('contactMsgInput').value.trim();

  if (!fullName || !contactInfo) {
    alert('Vui lòng nhập Họ tên và Số điện thoại hoặc Email liên hệ!');
    return;
  }

  const ticketLabel = await submitContactPayload({
    channel: activeContactChannel,
    fullName,
    contactInfo,
    topic,
    message
  });

  const banner = document.getElementById('contactSuccessBanner');
  if (banner) {
    banner.style.display = 'block';
    banner.textContent = `✅ Đã tiếp nhận yêu cầu #${ticketLabel} (${topic}) qua kênh ${activeContactChannel}! Chuyên viên OneBS sẽ liên hệ ${contactInfo} trong ít phút.`;
  }
  document.getElementById('contactMsgInput').value = '';
}

/* ==========================================================================
   9. CHI TIẾT DỊCH VỤ & GIẢI PHÁP ONEBS (KHÔNG TỰ ĐỘNG THÊM GIỎ HÀNG)
   ========================================================================== */
const SERVICE_DETAILS = {
  SVC_DX: {
    badge: '💼 Dịch vụ Tư vấn Chiến lược',
    title: 'Dịch vụ Tư vấn Chuyển đổi số & Kiến trúc ERP',
    image: 'assets/images/erp-consulting.jpg',
    catalogId: 'ERP01',
    searchQuery: 'Chuyển đổi số',
    category: 'Dịch vụ ERP',
    contactTopic: 'Tư vấn Giải pháp & Báo giá ERP',
    target: 'Doanh nghiệp sản xuất, phân phối, bán lẻ quy mô vừa & lớn',
    duration: 'Lộ trình khảo sát & Blueprint: 4 – 8 tuần',
    sla: 'Đội ngũ chuyên gia Senior OneBS đồng hành 1:1',
    overview: 'OneBS đánh giá hiện trạng quy trình vận hành, hệ thống dữ liệu và hạ tầng CNTT để xây dựng bản đồ lộ trình chuyển đổi số tổng thể (Digital Transformation Roadmap), kết nối liền mạch từ ERP lõi tới bán lẻ One.POS, phân phối One.DMS và CSKH One.CRM.',
    features: [
      'Khảo sát hiện trạng quy trình Tài chính, Mua hàng, Kho & Bán hàng',
      'Thiết kế kiến trúc dữ liệu tập trung & chuẩn hóa mã danh mục',
      'Lập kế hoạch đầu tư ERP (SAP / Oracle / OneBS) theo từng giai đoạn',
      'Tư vấn tích hợp hóa đơn điện tử, ngân hàng VietQR & sàn TMĐT',
      'Đánh giá rủi ro chuyển đổi & kế hoạch quản trị thay đổi (Change Management)',
      'Đào tạo đội ngũ chủ chốt (Key Users) & bàn giao tài liệu Blueprint'
    ]
  },
  SVC_SAP: {
    badge: '🏢 Giải pháp ERP Quốc tế',
    title: 'Tư vấn & Triển khai Hệ thống SAP ERP / SAP S/4HANA',
    image: 'assets/images/omni-erp-boardroom.jpg',
    catalogId: 'ERP01',
    searchQuery: 'SAP',
    category: 'Dịch vụ ERP',
    contactTopic: 'Tư vấn Giải pháp & Báo giá ERP',
    target: 'Tập đoàn đa chi nhánh, doanh nghiệp FDI, sản xuất & thương mại',
    duration: 'Triển khai chuẩn SAP Activate: 3 – 6 tháng',
    sla: 'Bảo hành Go-live & hỗ trợ nghiệp vụ 24/7',
    overview: 'Đội ngũ tư vấn SAP giàu kinh nghiệm của OneBS triển khai trọn gói các phân hệ lõi SAP S/4HANA & SAP Business One, tuân thủ chuẩn mực kế toán Việt Nam (VAS/TT200) và quốc tế (IFRS), đồng bộ dữ liệu trực tiếp với One.POS và One.DMS.',
    features: [
      'Phân hệ Tài chính - Kế toán quản trị (FI/CO) chuẩn VAS & IFRS',
      'Quản lý Chuỗi cung ứng, Mua hàng & Kho vận thông minh (MM/WM)',
      'Quản lý Sản xuất & Định mức nguyên vật liệu (PP)',
      'Quản lý Bán hàng, Công nợ & Chính sách giá đa kênh (SD)',
      'Xây dựng Add-on Hóa đơn điện tử, Báo cáo thuế & Kết nối VietQR',
      'Đồng bộ hai chiều đơn hàng bán lẻ One.POS / One.DMS về SAP'
    ]
  },
  SVC_ORACLE: {
    badge: '🌐 Hệ thống ERP Cấp tập đoàn',
    title: 'Tư vấn & Triển khai Oracle ERP (Oracle EBS & NetSuite)',
    image: 'assets/images/erp-consulting.jpg',
    catalogId: 'ERP01',
    searchQuery: 'Oracle',
    category: 'Dịch vụ ERP',
    contactTopic: 'Tư vấn Giải pháp & Báo giá ERP',
    target: 'Doanh nghiệp nhiều pháp nhân, chuỗi bán lẻ lớn, logistics & tài chính',
    duration: 'Triển khai & kiểm thử UAT: 3 – 5 tháng',
    sla: 'Hỗ trợ kỹ thuật chuyên sâu DBA & Apps 24/7',
    overview: 'OneBS cung cấp dịch vụ tư vấn, triển khai, nâng cấp và tích hợp hệ thống Oracle E-Business Suite (Oracle EBS) và Oracle NetSuite Cloud, giúp ban lãnh đạo kiểm soát dòng tiền, hợp nhất báo cáo tài chính đa công ty theo thời gian thực.',
    features: [
      'Tư vấn triển khai Oracle Financials (GL, AP, AR, FA, Cash Management)',
      'Tối ưu quy trình Mua sắm, Đấu thầu & Quản trị Tồn kho đa kho (SCM)',
      'Hợp nhất báo cáo tài chính đa chi nhánh, đa tiền tệ theo thời gian thực',
      'Phát triển báo cáo BI Publisher & tích hợp API thanh toán ngân hàng',
      'Di chuyển dữ liệu (Data Migration) an toàn từ hệ thống kế toán cũ',
      'Kiểm thử hiệu năng, bảo mật cơ sở dữ liệu Oracle Database'
    ]
  },
  ERP01: {
    badge: '💼 Dịch vụ Tư vấn & Triển khai ERP',
    title: 'Dịch vụ Tư vấn Chuyển đổi số & Triển khai SAP / Oracle ERP',
    image: 'assets/images/erp-consulting.jpg',
    catalogId: 'ERP01',
    searchQuery: 'SAP',
    category: 'Dịch vụ ERP',
    contactTopic: 'Tư vấn Giải pháp & Báo giá ERP',
    target: 'Doanh nghiệp cần khảo sát, thiết kế Blueprint hoặc triển khai SAP / Oracle ERP',
    duration: 'Gói tư vấn & khởi tạo dự án 4 – 8 tuần',
    sla: 'Cam kết đồng hành cùng Chuyên gia ERP OneBS 24/7',
    overview: 'Gói dịch vụ tổng hợp giúp doanh nghiệp rà soát quy trình lõi, thiết kế tài liệu giải pháp (Blueprint), lập kiến trúc tích hợp giữa SAP S/4HANA / Oracle EBS với hệ sinh thái One.POS, One.DMS, One.CRM và theo dõi tiến độ Go-live trực tuyến.',
    features: [
      'Khảo sát nghiệp vụ đa phòng ban & phân tích Gap-Fit',
      'Thiết kế kiến trúc SAP S/4HANA / Oracle EBS & tích hợp API',
      'Cổng theo dõi tiến độ Blueprint, UAT & danh mục đầu việc Go-live',
      'Cấu hình phân hệ Tài chính - Kế toán - Chuỗi cung ứng',
      'Bàn giao tài liệu đào tạo & hướng dẫn vận hành cho đội ngũ nội bộ',
      'Hỗ trợ kết nối dữ liệu bán lẻ One.POS / phân phối One.DMS'
    ]
  },
  ERP02: {
    badge: '🛠️ Bảo trì & Vận hành SLA 24/7',
    title: 'Dịch vụ Kiểm tra, Đánh giá & Bảo trì Vận hành Hệ thống ERP',
    image: 'assets/images/erp-support.jpg',
    catalogId: 'ERP02',
    searchQuery: 'Bảo trì',
    category: 'Dịch vụ ERP',
    contactTopic: 'Hỗ trợ Kỹ thuật & Bảo trì 24/7',
    target: 'Doanh nghiệp đang vận hành SAP, Oracle EBS, Odoo hoặc phần mềm OneBS',
    duration: 'Hợp đồng bảo trì định kỳ / SLA liên tục 24/7',
    sla: 'Phản hồi sự cố khẩn cấp ≤ 15 phút • Uptime cam kết 99.9%',
    overview: 'Dịch vụ Helpdesk kỹ thuật chuyên sâu, kiểm tra sức khỏe cơ sở dữ liệu định kỳ, tối ưu hiệu năng truy vấn chậm, vá lỗi bảo mật và xử lý nhanh các sự cố phát sinh khi khóa sổ kế toán hoặc giờ cao điểm bán hàng.',
    features: [
      'Kiểm tra sức khỏe hệ thống (Health Check) & tối ưu SQL / Database định kỳ',
      'Giám sát máy chủ, sao lưu tự động (Backup & DR) và cảnh báo sớm 24/7',
      'Cổng gửi Ticket SLA 24/7 theo dõi thời gian xử lý minh bạch',
      'Hỗ trợ xử lý vướng mắc khóa sổ cuối tháng, quý, năm tài chính',
      'Nâng cấp phiên bản, cập nhật biểu mẫu hóa đơn & quy định thuế mới',
      'Đào tạo bổ sung cho nhân sự mới khi doanh nghiệp mở rộng chi nhánh'
    ]
  },
  PKG01: {
    badge: '🔥 Bán chạy nhất • Web & Mobile App',
    title: 'Hệ thống Quản lý Bán lẻ tại quầy One.POS (Gói Pro 12 Tháng)',
    image: 'assets/images/omni-pos.jpg',
    catalogId: 'PKG01',
    searchQuery: 'One.POS',
    category: 'Phần mềm OneBS',
    contactTopic: 'Hệ thống Bán lẻ One.POS',
    target: 'Chuỗi cửa hàng bán lẻ, siêu thị mini, thời trang, mỹ phẩm, F&B',
    duration: 'Kích hoạt sử dụng ngay sau khi hoàn tất thanh toán',
    sla: 'Đồng bộ Web & Mobile App iOS/Android • Chạy cả khi mất mạng (Offline)',
    overview: 'One.POS tối ưu hóa tốc độ thanh toán tại quầy thu ngân với quét mã vạch 2D siêu nhạy, hỗ trợ thanh toán đa phương thức (Tiền mặt, VietQR động tự động gạch nợ, Thẻ POS, Trừ điểm One.CRM) và in hóa đơn K80/hóa đơn điện tử.',
    features: [
      'Quản lý ca làm việc thu ngân, quỹ đầu ca & biên bản chốt ca cuối ngày',
      'Sinh mã VietQR động theo từng hóa đơn, tự xác nhận khi tiền về tài khoản',
      'Quét Barcode tính tiền nhanh bằng phím tắt F6/F9 hoặc camera Mobile App',
      'Quản lý tồn kho đa chi nhánh, cảnh báo hết hàng theo thời gian thực',
      'Đồng bộ tức thì điểm tích lũy & voucher khách hàng từ One.CRM',
      'Chế độ Bán hàng Ngoại tuyến (Offline Mode) tự đồng bộ khi có mạng'
    ]
  },
  PKG02: {
    badge: '⭐ Giải pháp Chuỗi cung ứng',
    title: 'Hệ thống Quản lý Kênh phân phối One.DMS (Cloud)',
    image: 'assets/images/omni-dms.jpg',
    catalogId: 'PKG02',
    searchQuery: 'One.DMS',
    category: 'Phần mềm OneBS',
    contactTopic: 'Quản lý Phân phối One.DMS',
    target: 'Nhà sản xuất, FMCG, Dược phẩm, Nhà phân phối (NPP) & Đại lý',
    duration: 'Kích hoạt tài khoản Cloud & App Salesman ngay lập tức',
    sla: 'Giám sát tuyến bán hàng GPS & công nợ thời gian thực',
    overview: 'One.DMS giúp doanh nghiệp kiểm soát toàn bộ hoạt động phân phối hàng hóa ra thị trường: giám sát lộ trình viếng thăm điểm bán của nhân viên Sales bằng GPS, đặt hàng ngay trên di động và kiểm soát chặt hạn mức công nợ đại lý.',
    features: [
      'Giám sát vị trí GPS & Check-in chụp ảnh trưng bày điểm bán của Salesman',
      'Đặt hàng đại lý trực tiếp qua Mobile App, duyệt đơn & điều phối xuất kho',
      'Cảnh báo & kiểm soát tự động hạn mức tín dụng (Credit Limit) đại lý',
      'Quản lý chương trình trưng bày, khuyến mãi theo khu vực & tuyến MCP',
      'Theo dõi tồn kho thực tại từng NPP, lô/hạn sử dụng (FEFO/FIFO)',
      'Đồng bộ số liệu doanh thu, tồn kho về One.POS & hệ thống ERP'
    ]
  },
  PKG03: {
    badge: '👑 Loyalty 360° & Zalo ZNS',
    title: 'Hệ thống Quản lý & Chăm sóc Khách hàng One.CRM',
    image: 'assets/images/omni-crm-desk.jpg',
    catalogId: 'PKG03',
    searchQuery: 'One.CRM',
    category: 'Phần mềm OneBS',
    contactTopic: 'Quản lý Khách hàng One.CRM',
    target: 'Chuỗi bán lẻ, thẩm mỹ viện, showroom, doanh nghiệp dịch vụ B2B/B2C',
    duration: 'Kích hoạt ngay kèm bộ kịch bản tích điểm & Zalo ZNS',
    sla: 'Liên thông khách hàng Web – App – Quầy thu ngân POS',
    overview: 'One.CRM là trung tâm lưu trữ dữ liệu khách hàng 360 độ từ mọi điểm chạm (tại cửa hàng, website, sàn TMĐT), tự động phân hạng thành viên Bạc/Vàng/Kim Cương, tích điểm đổi quà và chạy chiến dịch chăm sóc qua Zalo ZNS.',
    features: [
      'Hồ sơ khách hàng 360°: lịch sử mua hàng, thói quen tiêu dùng & công nợ',
      'Tích điểm tự động khi mua hàng tại One.POS & tiêu điểm trừ tiền trực tiếp',
      'Tự động thăng hạng thành viên & sinh mã Voucher chúc mừng sinh nhật',
      'Gửi tin nhắn chăm sóc, xác nhận đơn hàng hàng loạt qua Zalo ZNS / SMS',
      'Quản lý phễu cơ hội bán hàng B2B (Pipeline) & hiệu suất đội Sale',
      'Hoàn trả hàng tự động tính toán & khấu trừ điểm thưởng tương ứng'
    ]
  },
  PKG04: {
    badge: '🏆 Giải thưởng Sao Khuê',
    title: 'Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM',
    image: 'assets/images/omni-eam.jpg',
    catalogId: 'PKG04',
    searchQuery: 'One.EAM',
    category: 'Phần mềm OneBS',
    contactTopic: 'Quản lý Tài sản One.EAM',
    target: 'Nhà máy sản xuất, tòa nhà, bệnh viện, chuỗi siêu thị nhiều thiết bị',
    duration: 'Triển khai nhanh trong 1 – 2 tuần • Đã kèm dán tem QR',
    sla: 'Theo dõi vòng đời tài sản & nhắc lịch bảo trì phòng ngừa tự động',
    overview: 'One.EAM quản lý toàn diện vòng đời tài sản, máy móc sản xuất và thiết bị cửa hàng bằng mã QR Code: từ cấp phát, điều chuyển, kiểm kê nhanh bằng điện thoại đến lập kế hoạch bảo trì định kỳ, giảm thiểu thời gian dừng máy.',
    features: [
      'Định danh mọi thiết bị, máy móc bằng tem QR Code / RFID để quét kiểm kê',
      'Lập lịch bảo trì phòng ngừa (PM) theo thời gian hoặc số giờ vận hành',
      'Ghi nhận sự cố hỏng hóc ngay tại hiện trường kèm hình ảnh thực tế',
      'Quản lý vật tư phụ tùng thay thế & chi phí sửa chữa trên từng tài sản',
      'Theo dõi khấu hao, lịch sử bàn giao & điều chuyển giữa các chi nhánh',
      'Báo cáo tỷ lệ sẵn sàng thiết bị (OEE/MTBF/MTTR) cho ban lãnh đạo'
    ]
  },
  PKG05: {
    badge: '🌐 Thương mại Điện tử Omnichannel',
    title: 'Hệ thống Thương mại Điện tử Đa kênh One.Ecommerce',
    image: 'assets/images/omni-ecommerce.jpg',
    catalogId: 'PKG05',
    searchQuery: 'One.Ecommerce',
    category: 'Phần mềm OneBS',
    contactTopic: 'Thương mại Điện tử One.Ecommerce',
    target: 'Doanh nghiệp bán lẻ đa kênh O2O, phân phối B2B Online & B2C',
    duration: 'Kích hoạt gian hàng chuẩn SEO & kết nối thanh toán tức thì',
    sla: 'Đồng bộ tồn kho & đơn hàng 2 chiều với One.POS / One.DMS',
    overview: 'One.Ecommerce xây dựng kênh bán hàng trực tuyến B2B & B2C chuyên nghiệp, hợp nhất giỏ hàng, cổng thanh toán VietQR/Thẻ, vận chuyển và tự động đẩy đơn hàng về kho trung tâm hoặc cửa hàng gần nhất trong hệ thống One.POS.',
    features: [
      'Cổng đặt hàng sỉ B2B (theo bảng giá đại lý) & website bán lẻ B2C chuẩn SEO',
      'Đồng bộ tức thì tồn kho khả dụng để tránh đặt vượt số lượng còn lại',
      'Tích hợp thanh toán trực tuyến VietQR động & đối tác giao vận',
      'Chia đơn tự động về chi nhánh gần khách nhất (Ship-from-Store / BOPIS)',
      'Áp dụng đồng bộ điểm thưởng & mã giảm giá với One.CRM',
      'Theo dõi doanh thu tổng hợp Online & Offline trên cùng một Dashboard'
    ]
  },
  HW01: {
    badge: '🖨️ Phần cứng + Bản quyền Vĩnh viễn',
    title: 'Trọn bộ Máy POS Cảm ứng 2 Màn hình + Phần mềm One.POS',
    image: 'assets/images/pos-hardware.jpg',
    catalogId: 'HW01',
    searchQuery: 'Máy POS',
    category: 'Thiết bị POS',
    contactTopic: 'Hệ thống Bán lẻ One.POS',
    target: 'Cửa hàng mở mới, siêu thị, quán cafe cần bộ thiết bị cắm là chạy ngay',
    duration: 'Giao lắp đặt tận nơi toàn quốc trong 24 – 48h',
    sla: 'Bảo hành phần cứng chính hãng 12 tháng • Cài sẵn One.POS',
    overview: 'Combo thiết bị thu ngân chuyên dụng gồm máy POS cảm ứng 2 màn hình (màn thu ngân + màn phụ hiển thị mã VietQR cho khách), máy in hóa đơn nhiệt K80 tốc độ cao, ngăn kéo đựng tiền tự động mở khi thu tiền và bản quyền One.POS.',
    features: [
      'Máy POS cảm ứng 2 màn hình sắc nét, hiển thị giỏ hàng & mã VietQR cho khách',
      'Tích hợp sẵn máy in hóa đơn nhiệt K80 cắt giấy tự động, hỗ trợ in tiếng Việt',
      'Kèm ngăn kéo đựng tiền 5 ngăn thép không gỉ tự động bật mở khi thanh toán',
      'Cài đặt sẵn hệ thống One.POS & tài khoản kích hoạt bản quyền dùng ngay',
      'Kết nối ổn định máy quét mã vạch 2D và máy quẹt thẻ mPOS/EDC',
      'Kỹ thuật viên OneBS bàn giao, hướng dẫn sử dụng tận quầy hoặc từ xa'
    ]
  }
};

function openServiceDetail(detailKey) {
  const info = SERVICE_DETAILS[detailKey];
  if (!info) return;

  const pkg = CATALOG_ITEMS.find((p) => p.id === info.catalogId);
  const priceText = pkg ? formatMoney(pkg.price) : 'Liên hệ báo giá';

  document.getElementById('detailModalBadge').textContent = info.badge;
  document.getElementById('detailModalTitle').textContent = info.title;

  const isHardware = info.catalogId === 'HW01';
  document.getElementById('detailModalBody').innerHTML = `
    <div class="detail-hero-row">
      <img src="${info.image}" alt="${info.title}" class="detail-cover-img ${isHardware ? 'hardware-photo' : ''}" />
      <div>
        <div style="font-size: 13.5px; color: var(--text-dark); line-height: 1.6; margin-bottom: 10px;">
          ${info.overview}
        </div>
        <div style="display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap;">
          <span style="font-size: 12.5px; color: var(--text-muted);">Chi phí tham khảo:</span>
          <strong style="font-size: 18px; color: var(--onebs-blue);">${priceText}</strong>
        </div>
      </div>
    </div>

    <div class="detail-meta-chips" style="margin-bottom: 16px;">
      <div class="detail-meta-chip">🎯 <strong>Đối tượng:</strong> ${info.target}</div>
      <div class="detail-meta-chip">⏱️ <strong>Triển khai:</strong> ${info.duration}</div>
      <div class="detail-meta-chip">🛡️ <strong>Cam kết:</strong> ${info.sla}</div>
    </div>

    <div class="detail-features-box">
      <h4>📌 Tính năng & Hạng mục công việc trọng tâm</h4>
      <ul class="detail-features-list">
        ${info.features.map((f) => `<li><span style="color: #22c55e; font-weight: 800;">✔</span><span>${f}</span></li>`).join('')}
      </ul>
    </div>
  `;

  document.getElementById('detailBtnConsult').onclick = () => {
    closeServiceDetailModal();
    openContactModal('EMAIL', info.contactTopic);
  };
  document.getElementById('detailBtnCatalog').onclick = () => {
    closeServiceDetailModal();
    focusCatalogSolution(info.searchQuery, info.category);
  };
  document.getElementById('detailBtnOrder').onclick = () => {
    closeServiceDetailModal();
    quickOrderProduct(info.catalogId);
  };

  document.getElementById('serviceDetailModal').classList.add('show');
}

function closeServiceDetailModal() {
  document.getElementById('serviceDetailModal').classList.remove('show');
}

/* ==========================================================================
   10. GIỚI THIỆU TƯƠNG TÁC ONEBS (#aboutSection), NAV ACTIVE & TÌM KIẾM NHANH
   ========================================================================== */
function setActiveNav(navKey) {
  document.querySelectorAll('.main-nav .nav-link').forEach((link) => {
    link.classList.toggle('active', link.getAttribute('data-nav') === navKey);
  });
}

function initScrollActiveNav() {
  if (document.body?.dataset?.page && document.body.dataset.page !== 'home') {
    return;
  }
  const sections = [
    { key: 'products', id: 'featuredSolutionsSection' },
    { key: 'home', id: 'top' }
  ];
  window.addEventListener(
    'scroll',
    () => {
      const scrollY = window.scrollY + 140;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && scrollY >= el.offsetTop) {
          setActiveNav(s.key);
          return;
        }
      }
      setActiveNav('home');
    },
    { passive: true }
  );
}

function toggleQuickSearch(forceOpen) {
  const bar = document.getElementById('headerSearchPopover');
  if (!bar) return;
  const next = typeof forceOpen === 'boolean' ? forceOpen : !bar.classList.contains('open');
  bar.classList.toggle('open', next);
  bar.setAttribute('aria-hidden', next ? 'false' : 'true');
  if (next) {
    renderQuickSearchResults();
    const inp = document.getElementById('quickSearchInput');
    if (inp) {
      inp.focus();
      inp.select();
    }
  }
}

function renderQuickSearchResults() {
  const box = document.getElementById('quickSearchResults');
  const q = (document.getElementById('quickSearchInput')?.value || '').trim().toLowerCase();
  if (!box) return;

  const extraAboutMatches = [
    {
      key: 'ABOUT_MISSION',
      title: 'Giới thiệu Công ty Cổ phần OneBS & Sứ mệnh',
      badge: '🏢 Về OneBS',
      desc: 'Đội ngũ 50+ nhân sự (30% chuyên gia ERP, 70% kỹ sư Cloud/Mobile/IoT), Sao Khuê 2025.',
      onClick: () => {
        toggleQuickSearch(false);
        if (document.body?.dataset?.page === 'about') {
          switchAboutTab('mission', true);
        } else {
          window.location.href = toPageUrl('/gioithieu');
        }
      }
    },
    {
      key: 'GO_CART',
      title: 'Giỏ hàng & Thanh toán Đa phương thức',
      badge: '🧾 Giỏ hàng & Thanh toán',
      desc: 'Kiểm tra giỏ hàng, nhập mã ưu đãi ONEBS10 / VIP500 và thanh toán VietQR.',
      onClick: () => {
        toggleQuickSearch(false);
        window.location.href = toPageUrl('/giohang');
      }
    }
  ];

  const serviceMatches = Object.entries(SERVICE_DETAILS).map(([key, item]) => ({
    key,
    title: item.title,
    badge: item.badge,
    desc: item.overview.slice(0, 88) + '...',
    onClick: () => {
      toggleQuickSearch(false);
      openServiceDetail(key);
    }
  }));

  const combined = [...extraAboutMatches, ...serviceMatches].filter((entry) => {
    if (!q) return true;
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.badge.toLowerCase().includes(q) ||
      entry.desc.toLowerCase().includes(q)
    );
  });

  if (combined.length === 0) {
    box.innerHTML = `<div style="grid-column:1/-1; font-size:13px; color:var(--text-muted); padding:6px 0;">Không tìm thấy dịch vụ/sản phẩm phù hợp với "${q}".</div>`;
    return;
  }

  box.innerHTML = '';
  combined.slice(0, 6).forEach((entry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quick-search-item';
    btn.onclick = entry.onClick;
    btn.innerHTML = `
      <div style="font-size:11px; font-weight:700; color:var(--onebs-blue); margin-bottom:3px;">${entry.badge}</div>
      <div style="font-size:13px; font-weight:800; color:var(--text-dark); margin-bottom:3px;">${entry.title}</div>
      <div style="font-size:12px; color:var(--text-muted);">${entry.desc}</div>
    `;
    box.appendChild(btn);
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    toggleQuickSearch(false);
    closeServiceDetailModal();
  }
});

let activeAboutTab = 'mission';
let activeAboutRoleIdx = 0;
let activeAboutStepIdx = 0;

const ABOUT_TEAM_ROLES = [
  {
    name: 'Tư vấn ERP (SAP / Oracle / Odoo)',
    ratio: '30% Nhân sự Chuyên gia Senior',
    summary: 'Các chuyên gia tư vấn giàu kinh nghiệm triển khai hệ thống tài chính – kế toán (VAS/IFRS), sản xuất và chuỗi cung ứng cho doanh nghiệp lớn & tập đoàn đa chi nhánh.',
    highlights: [
      'Chuẩn hóa quy trình vận hành & kế hoạch chuyển đổi số trước khi chọn công nghệ',
      'Thiết kế tài liệu giải pháp (Blueprint) & đối soát dữ liệu liên phòng ban',
      'Kinh nghiệm triển khai SAP S/4HANA, SAP B1, Oracle EBS, Oracle NetSuite & Odoo'
    ]
  },
  {
    name: 'Kỹ sư Cloud & Web Platform',
    ratio: 'Nhóm Công nghệ Nền tảng (Cloud)',
    summary: 'Kiến trúc sư hệ thống và kỹ sư Backend/Frontend phát triển các nền tảng Web tốc độ cao như One.POS, One.CRM, One.EAM và cổng tích hợp ngân hàng VietQR.',
    highlights: [
      'Thiết kế kiến trúc đa chi nhánh, chịu tải lớn trong giờ cao điểm bán lẻ',
      'Tích hợp API đồng bộ hai chiều với ERP, Hóa đơn điện tử & đối tác giao vận',
      'Vận hành hạ tầng Cloud High Availability, tự động sao lưu dữ liệu'
    ]
  },
  {
    name: 'Đội ngũ Mobile App & IoT',
    ratio: 'Nhóm Ứng dụng Di động & Thiết bị',
    summary: 'Phát triển ứng dụng iOS/Android mượt mà cho thu ngân di động, nhân viên đi tuyến Salesman GPS (One.DMS) và quét kiểm kê tài sản mã QR/RFID (One.EAM).',
    highlights: [
      'Hỗ trợ bán hàng Ngoại tuyến (Offline Mode) tự đồng bộ khi có mạng',
      'Kết nối phần cứng bán lẻ: máy quét 2D, máy in Bluetooth, màn hình phụ QR',
      'Định vị tuyến viếng thăm đại lý thời gian thực & chụp ảnh trưng bày'
    ]
  },
  {
    name: 'Kỹ sư Dữ liệu & Tích hợp Hệ thống',
    ratio: 'Nhóm Data & Vận hành SLA 24/7',
    summary: 'Đảm bảo toàn vẹn dữ liệu giữa các phần mềm vận hành, xây dựng kho dữ liệu báo cáo quản trị (BI Dashboard) và trực xử lý sự cố kỹ thuật 24/7.',
    highlights: [
      'Giám sát hiệu năng Database & kiểm tra sức khỏe hệ thống định kỳ',
      'Xây dựng Dashboard điều hành doanh thu, công nợ, tồn kho thời gian thực',
      'Hỗ trợ Helpdesk SLA cam kết phản hồi nhanh trong khung giờ khóa sổ'
    ]
  }
];

const ABOUT_PROCESS_STEPS = [
  {
    step: 'Bước 1',
    title: 'Khảo sát & Chẩn đoán Nghiệp vụ',
    duration: '1 – 2 tuần',
    desc: 'Trước khi đề xuất giải pháp phần mềm, chuyên gia OneBS trực tiếp làm việc với từng phòng ban để nhận diện điểm nghẽn cốt lõi trong vận hành, tài chính và bán hàng.',
    deliverables: [
      'Biên bản khảo sát hiện trạng quy trình As-Is đa phòng ban',
      'Báo cáo phân tích cơ hội số & rủi ro cần xử lý trước khi số hóa',
      'Đề xuất kiến trúc giải pháp phù hợp ngân sách & mục tiêu tăng trưởng'
    ]
  },
  {
    step: 'Bước 2',
    title: 'Thiết kế Giải pháp (Blueprint)',
    duration: '2 – 3 tuần',
    desc: 'Thống nhất quy trình chuẩn hóa To-Be, cấu trúc dữ liệu danh mục sản phẩm/khách hàng/tài khoản kế toán và luồng tích hợp giữa ERP lõi với One.POS / One.DMS / One.CRM.',
    deliverables: [
      'Tài liệu Thiết kế Giải pháp Chi tiết (Solution Blueprint)',
      'Ma trận phân quyền người dùng (RBAC) & chính sách kiểm soát nội bộ',
      'Kịch bản dữ liệu dùng chung & tiêu chuẩn kết nối API / VietQR / HĐĐT'
    ]
  },
  {
    step: 'Bước 3',
    title: 'Cấu hình, Phát triển & Tích hợp',
    duration: '3 – 6 tuần',
    desc: 'Đội ngũ kỹ sư OneBS tiến hành cấu hình phân hệ tiêu chuẩn, phát triển Add-on đặc thù theo ngành hàng và kết nối đồng bộ Web – Mobile App – Thiết bị phần cứng tại quầy.',
    deliverables: [
      'Môi trường chạy thử (Staging/Sandbox) đầy đủ cấu hình nghiệp vụ',
      'Đồng bộ tự động đơn hàng One.POS / One.DMS / One.CRM & ngân hàng VietQR',
      'Công cụ làm sạch và chuyển đổi dữ liệu đầu kỳ (Data Migration)'
    ]
  },
  {
    step: 'Bước 4',
    title: 'Kiểm thử Nghiệm thu (UAT) & Đào tạo',
    duration: '1 – 2 tuần',
    desc: 'Tổ chức kiểm thử thực tế cùng đội ngũ nhân sự chủ chốt (Key Users) trên kịch bản ca làm việc, thanh toán, đối soát kho & khóa sổ thực tế trước khi bấm nút vận hành.',
    deliverables: [
      'Bộ hồ sơ kịch bản kiểm thử (Test Cases & UAT Sign-off)',
      'Đào tạo thực hành cầm tay chỉ việc cho Thu ngân, Sales, Kho & Kế toán',
      'Video hướng dẫn nhanh & cẩm nang xử lý tình huống tại điểm bán'
    ]
  },
  {
    step: 'Bước 5',
    title: 'Go-Live & Bảo trì Vận hành 24/7',
    duration: 'Liên tục (SLA 99.9%)',
    desc: 'Đồng hành trực tiếp tại cửa hàng/văn phòng trong giai đoạn Go-Live, theo dõi hiệu năng hệ thống theo thời gian thực và cam kết bảo trì nâng cấp dài hạn.',
    deliverables: [
      'Hỗ trợ Hypercare giai đoạn đầu vận hành thực tế',
      'Cổng Ticket SLA 24/7 tiếp nhận yêu cầu nâng cấp & hỗ trợ tức thì',
      'Đánh giá định kỳ sức khỏe dữ liệu & tối ưu hiệu suất hệ thống'
    ]
  }
];

function switchAboutTab(tabKey, shouldScroll = false) {
  activeAboutTab = tabKey || 'mission';
  document.querySelectorAll('.about-tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-about-tab') === activeAboutTab);
  });

  if (shouldScroll) {
    const sec = document.getElementById('aboutSection');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
    setActiveNav('about');
  }

  renderAboutTabContent();
}

function selectAboutTeamRole(idx) {
  activeAboutRoleIdx = idx;
  renderAboutTabContent();
}

function selectAboutProcessStep(idx) {
  activeAboutStepIdx = idx;
  renderAboutTabContent();
}

function renderAboutTabContent() {
  const container = document.getElementById('aboutTabContent');
  if (!container) return;

  if (activeAboutTab === 'mission') {
    container.innerHTML = `
      <div class="about-split-grid">
        <div>
          <span class="detail-badge" style="margin-bottom: 10px;">🏢 Khởi nguồn từ OneNets Solution</span>
          <h3 style="font-size: 21px; color: var(--text-dark); margin-bottom: 10px;">
            Giải pháp Quản trị Chạm tới Vấn đề Cốt lõi của Doanh nghiệp
          </h3>
          <p style="font-size: 13.5px; color: var(--text-muted); line-height: 1.65;">
            <strong>Công ty Cổ phần OneBS</strong> được hình thành và tách ra từ bộ phận <em>Giải pháp Quản trị Doanh nghiệp</em> của <strong>OneNets Solution</strong> (đơn vị tiên phong chuyển đổi số y tế), kế thừa nền tảng kỹ thuật vững chắc và tư duy triển khai thực chiến qua nhiều dự án quy mô lớn.
          </p>
          <div class="about-quote-box">
            “Tại OneBS, trước khi đề cập tới một phần mềm cụ thể, chúng tôi cùng khách hàng tìm ra những cơ hội số trong hoạt động vận hành nhằm mang lại trải nghiệm khách hàng xuất sắc, cách mạng hóa công tác quản trị hoặc kiến tạo mô hình kinh doanh mới.”
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px;">
            <button type="button" class="btn btn-primary" onclick="switchAboutTab('process')">
              🧭 Xem Quy trình Triển khai 5 Bước
            </button>
            <button type="button" class="btn btn-outline" onclick="openContactModal('EMAIL', 'Tư vấn Giải pháp & Báo giá ERP')">
              💬 Đặt lịch Trao đổi với Chuyên gia
            </button>
          </div>
        </div>

        <div class="about-photo-frame">
          <img src="assets/images/omni-erp-boardroom.jpg" alt="Đội ngũ Tư vấn Giải pháp Doanh nghiệp OneBS" />
          <div style="padding: 14px 16px;">
            <div style="font-weight: 800; font-size: 14px; color: var(--text-dark); margin-bottom: 4px;">
              Hệ sinh thái Một Nền tảng – Đa Kênh Vận hành
            </div>
            <div style="font-size: 12.5px; color: var(--text-muted); line-height: 1.5;">
              Kết nối thông suốt từ cửa hàng bán lẻ (<strong>One.POS</strong>), phân phối (<strong>One.DMS</strong>), CSKH (<strong>One.CRM</strong>), tài sản (<strong>One.EAM</strong>) tới lõi <strong>SAP / Oracle ERP</strong>.
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (activeAboutTab === 'team') {
    const role = ABOUT_TEAM_ROLES[activeAboutRoleIdx] || ABOUT_TEAM_ROLES[0];
    container.innerHTML = `
      <div>
        <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px;">
          <h3 style="font-size: 19px; color: var(--text-dark);">Cơ cấu >50 Nhân sự Chuyên môn Cao tại OneBS</h3>
          <span style="font-size: 12.5px; font-weight: 700; color: var(--onebs-blue);">Nhấn vào từng nhóm vai trò bên dưới để xem năng lực</span>
        </div>
        <div class="about-team-bar" title="30% Chuyên gia Tư vấn ERP & 70% Kỹ sư Công nghệ">
          <div class="about-bar-consult"></div>
          <div class="about-bar-tech"></div>
        </div>
        <div style="display: flex; gap: 18px; flex-wrap: wrap; font-size: 12.5px; color: var(--text-muted); margin-bottom: 8px;">
          <span>🟧 <strong style="color: var(--text-dark);">30% Chuyên gia cấp cao:</strong> Tư vấn ERP, Chuỗi cung ứng, Phân phối, Sản xuất</span>
          <span>🟦 <strong style="color: var(--text-dark);">70% Kỹ sư Công nghệ:</strong> Cloud, Web Platform, Mobile App, IoT & Data</span>
        </div>

        <div class="about-role-grid">
          ${ABOUT_TEAM_ROLES.map(
            (r, idx) => `
            <button type="button" class="about-role-pill ${idx === activeAboutRoleIdx ? 'active' : ''}" onclick="selectAboutTeamRole(${idx})">
              ${r.name}
            </button>
          `
          ).join('')}
        </div>

        <div class="about-role-detail">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
            <strong style="font-size: 16px; color: var(--text-dark);">${role.name}</strong>
            <span class="detail-badge">${role.ratio}</span>
          </div>
          <p style="font-size: 13.5px; color: var(--text-muted); line-height: 1.55; margin-bottom: 12px;">${role.summary}</p>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;">
            ${role.highlights
              .map(
                (h) => `
              <div style="background: var(--bg-light); border: 1px solid var(--border); border-radius: 9px; padding: 10px 12px; font-size: 12.5px; color: var(--text-dark);">
                <span style="color: #22c55e; font-weight: 800; margin-right: 4px;">✔</span>${h}
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (activeAboutTab === 'awards') {
    container.innerHTML = `
      <div>
        <div style="margin-bottom: 14px;">
          <h3 style="font-size: 19px; color: var(--text-dark); margin-bottom: 4px;">Thành tựu Giải thưởng & Dự án Triển khai Thực tế</h3>
          <p style="font-size: 13px; color: var(--text-muted);">Bấm trực tiếp vào từng thẻ dự án để xem thông tin chi tiết giải pháp tương ứng.</p>
        </div>
        <div class="about-awards-grid">
          <button type="button" class="about-award-card" onclick="openServiceDetail('PKG04')">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="detail-badge">🏆 Giải Sao Khuê 2025</span>
              <span style="font-size:12px; color:var(--onebs-blue); font-weight:700;">Xem One.EAM →</span>
            </div>
            <div style="font-weight:800; font-size:15.5px; margin-bottom:6px;">Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM</div>
            <div style="font-size:13px; color:var(--text-muted); line-height:1.5;">
              Vinh danh Giải thưởng Sao Khuê 2025 hạng mục Doanh nghiệp lớn nhờ khả năng số hóa toàn bộ vòng đời máy móc, bảo trì định kỳ bằng QR Code & RFID.
            </div>
          </button>

          <button type="button" class="about-award-card" onclick="openContactModal('EMAIL', 'Tư vấn Giải pháp & Báo giá ERP')">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="detail-badge">🎓 Dự án Trọng điểm Giáo dục</span>
              <span style="font-size:12px; color:var(--onebs-blue); font-weight:700;">Nhận tư vấn →</span>
            </div>
            <div style="font-weight:800; font-size:15.5px; margin-bottom:6px;">ĐH Bách Khoa Hà Nội – Phần mềm Quản lý Thu</div>
            <div style="font-size:13px; color:var(--text-muted); line-height:1.5;">
              Triển khai hệ thống Quản lý Thu tích hợp gạch nợ tự động qua mã VietQR ngân hàng và xuất hóa đơn điện tử nhanh chóng cho hàng chục nghìn sinh viên.
            </div>
          </button>

          <button type="button" class="about-award-card" onclick="openServiceDetail('PKG01')">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="detail-badge">🏬 Chuỗi Bán lẻ & Phân phối</span>
              <span style="font-size:12px; color:var(--onebs-blue); font-weight:700;">Xem One.POS →</span>
            </div>
            <div style="font-weight:800; font-size:15.5px; margin-bottom:6px;">Hệ sinh thái One.POS · One.DMS · One.CRM</div>
            <div style="font-size:13px; color:var(--text-muted); line-height:1.5;">
              Kết nối bán hàng tại quầy đa phương thức (VietQR, Thẻ, Điểm thưởng CRM) đồng bộ tức thời với tồn kho & giám sát tuyến Salesman GPS trên toàn quốc.
            </div>
          </button>

          <button type="button" class="about-award-card" onclick="openServiceDetail('SVC_SAP')">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="detail-badge">💼 ERP Quốc tế</span>
              <span style="font-size:12px; color:var(--onebs-blue); font-weight:700;">Xem SAP / Oracle →</span>
            </div>
            <div style="font-weight:800; font-size:15.5px; margin-bottom:6px;">Tư vấn & Triển khai SAP S/4HANA · Oracle EBS</div>
            <div style="font-size:13px; color:var(--text-muted); line-height:1.5;">
              Đồng hành cùng các tập đoàn sản xuất, thương mại trong công tác tư vấn kiến trúc, triển khai ERP chuẩn VAS/IFRS và bảo trì vận hành SLA 24/7.
            </div>
          </button>
        </div>
      </div>
    `;
    return;
  }

  // Tab 4: 'process' - Quy trình 5 bước tương tác
  const stepObj = ABOUT_PROCESS_STEPS[activeAboutStepIdx] || ABOUT_PROCESS_STEPS[0];
  container.innerHTML = `
    <div class="about-process-grid">
      <div class="about-step-list">
        ${ABOUT_PROCESS_STEPS.map(
          (s, idx) => `
          <button type="button" class="about-step-btn ${idx === activeAboutStepIdx ? 'active' : ''}" onclick="selectAboutProcessStep(${idx})">
            <span class="about-step-num">${idx + 1}</span>
            <span>${s.title}</span>
          </button>
        `
        ).join('')}
      </div>

      <div class="about-step-detail">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <span class="detail-badge">${stepObj.step} / 5</span>
          <span style="font-size:12.5px; font-weight:700; color:var(--onebs-blue);">⏱️ Thời gian dự kiến: ${stepObj.duration}</span>
        </div>
        <h3 style="font-size:19px; color:var(--text-dark); margin-bottom:8px;">${stepObj.title}</h3>
        <p style="font-size:13.5px; color:var(--text-muted); line-height:1.6; margin-bottom:14px;">${stepObj.desc}</p>

        <div style="background:var(--bg-light); border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:16px;">
          <div style="font-size:12.5px; font-weight:800; color:var(--text-dark); margin-bottom:8px;">📋 Kết quả bàn giao (Deliverables):</div>
          <ul style="list-style:none; display:flex; flex-direction:column; gap:6px;">
            ${stepObj.deliverables.map((d) => `<li style="font-size:13px;"><span style="color:#22c55e; font-weight:800; margin-right:6px;">✔</span>${d}</li>`).join('')}
          </ul>
        </div>

        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          ${
            activeAboutStepIdx < ABOUT_PROCESS_STEPS.length - 1
              ? `<button type="button" class="btn btn-outline" onclick="selectAboutProcessStep(${activeAboutStepIdx + 1})">Tiếp theo: Bước ${activeAboutStepIdx + 2} →</button>`
              : `<button type="button" class="btn btn-outline" onclick="selectAboutProcessStep(0)">↺ Xem lại từ Bước 1</button>`
          }
          <button type="button" class="btn btn-primary" onclick="openContactModal('EMAIL', 'Tư vấn Giải pháp & Báo giá ERP')">
            💬 Đăng ký Khảo sát Miễn phí
          </button>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   11. TRANG DỊCH VỤ (dichvu.html), FAQ GIỚI THIỆU & TRANG LIÊN HỆ (lienhe.html)
   ========================================================================== */
const SERVICES_PAGE_KEYS = ['SVC_DX', 'SVC_SAP', 'SVC_ORACLE', 'ERP02'];
let activeServicePageKey = 'SVC_DX';
let activeServiceFilter = 'ALL';

function toggleFaqItem(btn) {
  const card = btn.closest('.faq-item');
  if (!card) return;
  card.classList.toggle('open');
}

function filterServicesPage(filterKey, btnEl) {
  activeServiceFilter = filterKey;
  document.querySelectorAll('.svc-filter-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderServicesPage();
}

function selectServicePageItem(key) {
  if (!SERVICE_DETAILS[key]) return;
  activeServicePageKey = key;
  renderServicesPage();
  const inspector = document.getElementById('servicesPageInspector');
  if (inspector) inspector.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updateServiceEstimator() {
  const users = Number(document.getElementById('estUserCount')?.value) || 50;
  const branches = Number(document.getElementById('estBranchCount')?.value) || 3;
  const out = document.getElementById('estResultBox');
  if (!out) return;

  const baseWeeks = activeServicePageKey === 'ERP02' ? 1 : 4 + Math.ceil(branches * 0.8) + Math.ceil(users / 60);
  const consultTeam = Math.max(2, Math.min(8, Math.ceil(users / 40) + 1));
  out.innerHTML = `
    <span>⏱️ Thời gian dự kiến: <strong>${baseWeeks} – ${baseWeeks + 3} tuần</strong></span>
    <span>👥 Đội chuyên gia khuyến nghị: <strong>${consultTeam} thành viên</strong> (${branches} chi nhánh · ${users} người dùng)</span>
  `;
}

function renderServicesPage() {
  const listEl = document.getElementById('servicesPageList');
  const inspectorEl = document.getElementById('servicesPageInspector');
  if (!listEl || !inspectorEl) return;

  const keys = SERVICES_PAGE_KEYS.filter((k) => {
    if (activeServiceFilter === 'ALL') return true;
    return k === activeServiceFilter;
  });

  if (!keys.includes(activeServicePageKey) && keys.length > 0) {
    activeServicePageKey = keys[0];
  }

  listEl.innerHTML = keys
    .map((k) => {
      const item = SERVICE_DETAILS[k];
      const pkg = CATALOG_ITEMS.find((c) => c.id === item.catalogId);
      const isActive = k === activeServicePageKey;
      return `
        <button type="button" class="svc-list-card ${isActive ? 'active' : ''}" onclick="selectServicePageItem('${k}')">
          <div style="font-size:11.5px; font-weight:700; color:${isActive ? '#e0f2fe' : 'var(--onebs-blue)'}; margin-bottom:4px;">${item.badge}</div>
          <div style="font-size:15px; font-weight:800; margin-bottom:6px; color:${isActive ? '#ffffff' : 'var(--text-dark)'};">${item.title}</div>
          <div style="font-size:12.5px; color:${isActive ? 'rgba(255,255,255,0.88)' : 'var(--text-muted)'}; display:flex; justify-content:space-between; gap:8px;">
            <span>⏱️ ${item.duration.replace(/^.*?: /, '')}</span>
            <strong>${pkg ? formatMoney(pkg.price) : 'Liên hệ'}</strong>
          </div>
        </button>
      `;
    })
    .join('');

  const cur = SERVICE_DETAILS[activeServicePageKey];
  const curPkg = CATALOG_ITEMS.find((c) => c.id === cur.catalogId);
  inspectorEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
      <div>
        <span class="detail-badge">${cur.badge}</span>
        <h3 style="font-size:21px; color:var(--text-dark); margin-top:6px;">${cur.title}</h3>
      </div>
      <div style="text-align:right;">
        <div style="font-size:12px; color:var(--text-muted);">Gói khởi tạo chuẩn</div>
        <strong style="font-size:20px; color:var(--onebs-blue);">${curPkg ? formatMoney(curPkg.price) : 'Liên hệ'}</strong>
      </div>
    </div>

    <div class="detail-hero-row" style="margin-bottom:14px;">
      <img src="${cur.image}" alt="${cur.title}" class="detail-cover-img" />
      <div>
        <p style="font-size:13.5px; color:var(--text-dark); line-height:1.65; margin-bottom:10px;">${cur.overview}</p>
        <div class="detail-meta-chips">
          <div class="detail-meta-chip">🎯 <strong>Đối tượng:</strong> ${cur.target}</div>
          <div class="detail-meta-chip">🛡️ <strong>Cam kết:</strong> ${cur.sla}</div>
        </div>
      </div>
    </div>

    <div class="detail-features-box" style="margin-bottom:16px;">
      <h4>📋 Hạng mục Tư vấn &amp; Bàn giao (Deliverables)</h4>
      <ul class="detail-features-list">
        ${cur.features.map((f) => `<li><span style="color:#22c55e; font-weight:800;">✔</span><span>${f}</span></li>`).join('')}
      </ul>
    </div>

    <div class="svc-estimator-box">
      <div style="font-size:13px; font-weight:800; color:var(--text-dark); margin-bottom:8px;">🧮 Ước tính nhanh Lộ trình &amp; Nhân sự triển khai</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">
        <div>
          <label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">Số lượng nhân sự sử dụng</label>
          <input type="number" id="estUserCount" class="input" value="50" min="5" max="2000" oninput="updateServiceEstimator()" style="padding:7px 10px; font-size:13px;" />
        </div>
        <div>
          <label style="font-size:11.5px; color:var(--text-muted); display:block; margin-bottom:3px;">Số chi nhánh / nhà máy</label>
          <input type="number" id="estBranchCount" class="input" value="3" min="1" max="100" oninput="updateServiceEstimator()" style="padding:7px 10px; font-size:13px;" />
        </div>
      </div>
      <div id="estResultBox" style="display:flex; flex-wrap:wrap; gap:14px; font-size:12.5px; color:var(--onebs-blue);"></div>
    </div>

    <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; margin-top:16px;">
      <a href="${toPageUrl(`/lienhe?topic=${encodeURIComponent(cur.contactTopic)}`)}" class="btn btn-outline" style="text-decoration:none; border-color:var(--onebs-blue); color:var(--onebs-blue);">
        💬 Đặt lịch Khảo sát &amp; Tư vấn
      </a>
      <button type="button" class="btn btn-primary" onclick="addToCart('${cur.catalogId}')">
        + Chọn vào Giỏ hàng
      </button>
      <button type="button" class="btn btn-success" onclick="quickOrderProduct('${cur.catalogId}')">
        🛒 Đặt mua &amp; Thanh toán ngay
      </button>
    </div>
  `;

  updateServiceEstimator();
}

let activePageChannel = 'EMAIL';
let activeDocsId = 'doc_contact';
let pendingDocsTopic = '';

const DOCS_GROUPS = [
  { groupTitle: '', ids: ['doc_usage', 'doc_about'] },
  { groupTitle: 'HƯỚNG DẪN MUA HÀNG', ids: ['doc_register', 'doc_checkout', 'doc_approval', 'doc_orders', 'doc_apps'] },
  { groupTitle: 'BẢO HÀNH & HỖ TRỢ', ids: ['doc_warranty', 'doc_contact'] },
  { groupTitle: 'CÁC CÂU HỎI THƯỜNG GẶP', ids: ['doc_specs', 'doc_promo', 'doc_einvoice'] }
];

function docCheckSvg() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;
}

function docInfoSvg() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
}

function renderDocCallout({ variant = 'info', htmlContent, copyValue = '', copyLabel = '' }) {
  const icon = variant === 'green' ? docCheckSvg() : docInfoSvg();
  const copyBtn = copyValue
    ? `<button type="button" class="docs-copy-mini" onclick="copySupportInfo('${escapeHtml(copyValue)}', '${escapeHtml(copyLabel || 'Thông tin')}')">Copy</button>`
    : '';
  return `
    <div class="docs-callout ${variant}">
      <div class="docs-callout-left">
        <span class="docs-callout-icon">${icon}</span>
        <div>${htmlContent}</div>
      </div>
      ${copyBtn}
    </div>
  `;
}

function getDocsArticles() {
  return {
    doc_usage: {
      title: 'Hướng dẫn sử dụng tài liệu',
      lead: 'Tài liệu hướng dẫn chính thức giúp Doanh nghiệp và Khách hàng tra cứu nhanh quy trình đăng ký, đặt mua, thanh toán VietQR, duyệt đơn và vận hành hệ sinh thái phần mềm OneBS.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: 'Nhấn <strong>Ctrl + K</strong> bất kỳ lúc nào để tìm nhanh hướng dẫn, kênh liên hệ hoặc chính sách SLA OneBS.'
        })}
        <div class="docs-steps-card">
          <strong>Bắt đầu nhanh trong 3 bước:</strong>
          <ol>
            <li>Chọn mục cần xem ở cột bên trái (<strong>Hướng dẫn mua hàng</strong>, <strong>Bảo hành &amp; Hỗ trợ</strong>, hoặc <strong>Câu hỏi thường gặp</strong>).</li>
            <li>Cần liên hệ trực tiếp với kỹ sư tư vấn → chọn <a href="#" onclick="selectDocsArticle('doc_contact'); return false;">Liên hệ và hỗ trợ</a>.</li>
            <li>Cần mua phần mềm One.POS / One.CRM / One.DMS → truy cập trang <a href="${toPageUrl('/sanpham')}">Sản phẩm &amp; Bảng giá</a>.</li>
          </ol>
        </div>
      `
    },
    doc_about: {
      title: 'Giới thiệu Hệ sinh thái OneBS',
      featured: true,
      hasArrow: true,
      lead: 'Công ty Cổ phần OneBS phát triển từ bộ phận Giải pháp Quản trị Doanh nghiệp thuộc OneNets Solution — kết hợp 30% chuyên gia ERP quốc tế (SAP / Oracle) và 70% kỹ sư Cloud · Mobile · IoT.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: '<strong>Thành tựu tiêu biểu:</strong> Phần mềm Quản lý Tài sản Doanh nghiệp <strong>One.EAM</strong> vinh dự đạt <strong>Giải thưởng Sao Khuê 2025</strong>.'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `Khám phá chi tiết đội ngũ 50+ chuyên gia &amp; quy trình triển khai 5 bước tại <a class="docs-link-ext" href="${toPageUrl('/gioithieu')}">trang Giới thiệu OneBS ↗</a>`
        })}
      `
    },
    doc_register: {
      title: 'Hướng dẫn tạo tài khoản',
      hasArrow: true,
      lead: 'Tài khoản giúp bạn quản lý giỏ hàng, theo dõi trạng thái duyệt đơn hàng và lưu trữ toàn bộ License Key lâu dài.',
      render: () => `
        <div class="docs-steps-card">
          <strong>Các bước đăng ký &amp; đăng nhập tài khoản OneBS:</strong>
          <ol>
            <li>Nhấn nút <strong>Đăng nhập</strong> ở góc phải thanh tiêu đề website.</li>
            <li>Chuyển sang tab <strong>Đăng ký mới</strong>, nhập Họ tên/Doanh nghiệp, Tên đăng nhập, Số ĐT, Email và Mật khẩu (&ge; 6 ký tự).</li>
            <li>Hoặc chọn nhanh tài khoản mẫu Khách Hàng (<code>thungan01</code>) để đặt mua và trải nghiệm hệ sinh thái ngay.</li>
          </ol>
        </div>
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<button type="button" class="btn btn-primary" style="padding:6px 14px; font-size:12.5px;" onclick="openAuthModal('REGISTER')">📝 Mở khung Đăng ký ngay</button>`
        })}
      `
    },
    doc_checkout: {
      title: 'Hướng dẫn thanh toán 3 bước',
      hasArrow: true,
      lead: 'Trang Giỏ hàng OneBS được tách thành 3 bước rõ ràng: Giỏ hàng → Xác nhận → Thanh toán.',
      render: () => `
        <div class="docs-steps-card">
          <strong>Quy trình thanh toán chuẩn:</strong>
          <ol>
            <li><strong>Bước 1 (Giỏ hàng):</strong> Kiểm tra số lượng, nhập mã giới thiệu / mã ưu đãi (<code>ONEBS10</code> hoặc <code>VIP500</code>) và Email nhận đơn → bấm <strong>Thanh toán siêu tốc</strong>.</li>
            <li><strong>Bước 2 (Xác nhận):</strong> Chọn phương thức (VietQR MBBank, Thẻ ATM/Napas, Tiền mặt/Hợp đồng) và bật công tắc <strong>Hóa đơn điện tử</strong> nếu cần xuất VAT → bấm <strong>Xác nhận thanh toán</strong>.</li>
            <li><strong>Bước 3 (Thanh toán):</strong> Quét mã VietQR hoặc điền thông tin thẻ và bấm <strong>Gửi Xác nhận Thanh toán</strong>.</li>
          </ol>
        </div>
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `Đi tới <a class="docs-link-ext" href="${toPageUrl('/giohang')}">trang Giỏ hàng &amp; Thanh toán ↗</a>`
        })}
      `
    },
    doc_approval: {
      title: 'Quy trình Nhân viên duyệt đơn & cấp bản quyền',
      lead: 'Để đảm bảo an toàn tài chính và đối soát đúng giao dịch chuyển khoản, đơn hàng của Khách Hàng cần được Nhân Viên hoặc Admin xác nhận trước khi mở khóa License.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: '<strong>Khách Hàng:</strong> Sau khi bấm Gửi Xác nhận ở Bước 3, đơn chuyển sang trạng thái <strong>Chờ duyệt</strong>.'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: '<strong>Phê duyệt &amp; Cấp mã:</strong> Bộ phận Vận hành sẽ đối soát giao dịch và mở khóa <code>ONEBS-KEY-...</code> tự động trong mục <strong>Đơn hàng của tôi</strong>.'
        })}
      `
    },
    doc_orders: {
      title: 'Quản lý đơn hàng & Kho ứng dụng',
      lead: 'Theo dõi trạng thái đơn hàng, đổi tên chi nhánh triển khai, sao chép License Key hoặc dọn các gói trùng lặp.',
      render: () => `
        <div class="docs-steps-card">
          <strong>Tính năng trong trang Đơn hàng của tôi:</strong>
          <ol>
            <li>Lọc theo trạng thái (<code>Chờ Nhân viên duyệt</code>, <code>Đang kích hoạt</code>, <code>Tạm khóa</code>, <code>Đã từ chối</code>).</li>
            <li>Nhấn <strong>Sửa</strong> để đổi tên chi nhánh sử dụng, số lượng hoặc ghi chú bàn giao.</li>
            <li>Nhấn <strong>🚀 Mở App</strong> để khởi chạy trực tiếp ứng dụng One.POS, One.DMS, One.CRM trên nền Web.</li>
          </ol>
        </div>
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `Truy cập ngay <a class="docs-link-ext" href="${toPageUrl('/donhang')}">trang Đơn hàng &amp; Kho Ứng dụng ↗</a>`
        })}
      `
    },
    doc_apps: {
      title: 'Hướng dẫn cài đặt & mở One.POS / One.CRM',
      hasArrow: true,
      lead: 'Hệ sinh thái OneBS vận hành trên nền tảng Cloud — mở chạy trực tiếp trên trình duyệt mà không cần cài đặt phức tạp.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: 'Sau khi đơn hàng được Nhân viên duyệt sang <strong>Đang kích hoạt</strong>, nút <strong>🚀 Mở App</strong> sẽ sáng màu vàng để bạn dùng ngay.'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: 'Hỗ trợ đầy đủ máy quét mã vạch USB, máy in hóa đơn nhiệt K80 và đồng bộ tồn kho / khách hàng theo thời gian thực.'
        })}
      `
    },
    doc_warranty: {
      title: 'Chính sách bảo hành & SLA 24/7',
      lead: 'OneBS cam kết đồng hành trọn vòng đời dự án với dịch vụ hỗ trợ kỹ thuật, bảo hành phần mềm và vận hành ERP chuẩn doanh nghiệp.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: '<strong>Cam kết SLA 99.9%:</strong> Hỗ trợ phản hồi sự cố khẩn cấp trong vòng <strong>&le; 15 phút</strong> (24/7 kể cả Thứ 7, Chủ Nhật và kỳ khóa sổ kế toán).'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: '<strong>Phần cứng POS chính hãng:</strong> Bảo hành đổi mới lỗi phần cứng 12 tháng tại Trụ sở Hà Nội hoặc trung tâm ủy quyền.'
        })}
      `
    },
    doc_contact: {
      title: 'Liên hệ và hỗ trợ',
      lead: 'Kênh tiếp nhận tư vấn giải pháp, hỗ trợ kỹ thuật 24/7, phản hồi đơn hàng VietQR và liên hệ hợp tác chính thức từ Công ty Cổ phần OneBS.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: `<strong>Phản hồi nhanh nhất:</strong> <a class="docs-link-ext" href="https://zalo.me/0912381828" target="_blank" rel="noopener">Zalo OneBS Official (0912.381.828) ↗</a>`,
          copyValue: '0912381828',
          copyLabel: 'Số Zalo OneBS'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<strong>Email Hỗ trợ Kỹ thuật &amp; CSKH:</strong> <a class="docs-link-ext" href="mailto:Hongth@onebs.vn">Hongth@onebs.vn</a>`,
          copyValue: 'Hongth@onebs.vn',
          copyLabel: 'Email'
        })}

        <h3 class="docs-section-heading">
          LIÊN HỆ TƯ VẤN MUA HÀNG &amp; TRIỂN KHAI ERP <span>- Từ 8:00 - 22:00 các ngày trong tuần kể cả T7 CN (Kỹ thuật 24/7)</span>
        </h3>
        ${renderDocCallout({
          variant: 'green',
          htmlContent: `<strong>Zalo Official Account:</strong> <a class="docs-link-ext" href="https://zalo.me/0912381828" target="_blank" rel="noopener">OneBS Vietnam ↗</a>`
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<strong>Email Báo giá &amp; Dự án:</strong> <a class="docs-link-ext" href="mailto:Hongth@onebs.vn">Hongth@onebs.vn</a>`,
          copyValue: 'Hongth@onebs.vn',
          copyLabel: 'Email Tư vấn'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<strong>Hotline Trực tiếp (Tư vấn &amp; Kỹ thuật):</strong> <a class="docs-link-ext" href="tel:0912381828">0912.381.828 ↗</a> &nbsp;·&nbsp; <a class="docs-link-ext" href="tel:0982300211">0982.300.211 ↗</a>`,
          copyValue: '0912381828',
          copyLabel: 'Hotline'
        })}

        <h3 class="docs-section-heading">ĐĂNG KÝ ĐỐI TÁC / ĐẶT LỊCH DEMO GIẢI PHÁP</h3>
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `Vui lòng đăng ký thông tin khảo sát &amp; đặt lịch demo tại <a class="docs-link-ext" href="#docsContactFormBox" onclick="focusInlineContactForm(event)">biểu mẫu trực tuyến bên dưới ↘</a>`
        })}

        <h3 class="docs-section-heading">LIÊN HỆ HỢP TÁC (PARTNERSHIP) &amp; VĂN PHÒNG</h3>
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<strong>Email Hợp tác Doanh nghiệp:</strong> <a class="docs-link-ext" href="mailto:Hongth@onebs.vn">Hongth@onebs.vn</a>`,
          copyValue: 'Hongth@onebs.vn',
          copyLabel: 'Email Partnership'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: `<strong>Trụ sở chính:</strong> <a class="docs-link-ext" href="https://maps.google.com/?q=Số+2+Nguyễn+Hoàng,+Mỹ+Đình+2,+Nam+Từ+Liêm,+Hà+Nội" target="_blank" rel="noopener">Số 2 Nguyễn Hoàng, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội ↗</a>`
        })}

        <div id="docsContactFormBox" class="docs-form-panel">
          <h3 style="font-size: 17px; color: var(--text-dark); margin-bottom: 6px;">📨 Gửi Yêu cầu Tư vấn / Hỗ trợ Trực tuyến</h3>
          <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 14px;">
            Phiếu yêu cầu được chuyển thẳng tới bộ phận <strong>Nhân Viên &amp; Chuyên gia OneBS</strong> để phản hồi nhanh nhất.
          </p>
          <div id="pageContactSuccess" class="vault-notice" style="display: none; margin-bottom: 14px;"></div>

          <form id="pageContactForm" onsubmit="submitPageContactRequest(event)">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <div class="form-group">
                <label>Họ tên / Doanh nghiệp *</label>
                <input type="text" id="pageContactName" class="input" placeholder="Nhập họ tên hoặc tên công ty..." required />
              </div>
              <div class="form-group">
                <label>Số điện thoại / Email *</label>
                <input type="text" id="pageContactPhoneEmail" class="input" placeholder="VD: 0912... hoặc email" required />
              </div>
            </div>
            <div class="form-group">
              <label>Sản phẩm / Dịch vụ quan tâm</label>
              <select id="pageContactTopic" class="input">
                <option value="Hệ thống Bán lẻ One.POS">Hệ thống Bán lẻ One.POS</option>
                <option value="Quản lý Phân phối One.DMS">Quản lý Phân phối One.DMS</option>
                <option value="Quản lý Khách hàng One.CRM">Quản lý Khách hàng One.CRM</option>
                <option value="Quản lý Tài sản One.EAM">Quản lý Tài sản One.EAM</option>
                <option value="Thương mại Điện tử One.Ecommerce">Thương mại Điện tử One.Ecommerce</option>
                <option value="Tư vấn Giải pháp & Báo giá ERP">Tư vấn Chuyển đổi số &amp; Triển khai SAP / Oracle ERP</option>
                <option value="Hỗ trợ Kỹ thuật & Bảo trì 24/7">Hỗ trợ Kỹ thuật &amp; Bảo trì 24/7</option>
              </select>
            </div>
            <div class="form-group">
              <label>Nội dung chi tiết</label>
              <textarea id="pageContactMsg" class="input" rows="3" placeholder="Mô tả quy mô chi nhánh, hệ thống hiện tại hoặc thời gian mong muốn liên hệ..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="padding: 10px 20px; font-size: 14px;">
              📨 Gửi Yêu cầu Tư vấn ngay
            </button>
          </form>
        </div>
      `
    },
    doc_specs: {
      title: 'Hướng dẫn kiểm tra cấu hình máy POS & Trình duyệt',
      lead: 'Phần mềm Web One.POS, One.DMS, One.CRM chạy mượt trên Windows, macOS, máy tính bảng và thiết bị POS Android.',
      render: () => `
        <div class="docs-steps-card">
          <strong>Cấu hình khuyến nghị:</strong>
          <ol>
            <li>Trình duyệt: Google Chrome, Microsoft Edge hoặc Safari phiên bản mới nhất.</li>
            <li>RAM tối thiểu 4GB, kết nối Internet ổn định (tự đồng bộ lại khi mất mạng tạm thời).</li>
            <li>Thiết bị ngoại vi: Hỗ trợ máy in bill K80/K58 USB-LAN và đầu đọc mã vạch QR/1D.</li>
          </ol>
        </div>
      `
    },
    doc_promo: {
      title: 'Cách sử dụng mã ưu đãi (ONEBS10 / VIP500)',
      lead: 'Áp dụng nhanh mã chiết khấu ngay tại Bước 1 (Giỏ hàng) trước khi chuyển sang bước Xác nhận thanh toán.',
      render: () => `
        ${renderDocCallout({
          variant: 'green',
          htmlContent: '<strong>ONEBS10:</strong> Giảm trực tiếp <strong>10%</strong> tổng giá trị phần mềm &amp; dịch vụ trong giỏ hàng.'
        })}
        ${renderDocCallout({
          variant: 'info',
          htmlContent: '<strong>VIP500:</strong> Giảm ngay <strong>500.000 ₫</strong> cho đơn hàng triển khai mới.'
        })}
      `
    },
    doc_einvoice: {
      title: 'Xuất Hóa đơn điện tử VAT',
      lead: 'OneBS hỗ trợ xuất hóa đơn GTGT (VAT 8%) điện tử cho toàn bộ đơn hàng doanh nghiệp.',
      render: () => `
        ${renderDocCallout({
          variant: 'info',
          htmlContent: 'Tại <strong>Bước 2 (Xác nhận)</strong> trong trang Giỏ hàng, hãy gạt bật công tắc <strong>Hóa đơn điện tử</strong> và điền Mã số thuế + Tên công ty để kế toán phát hành sau khi duyệt đơn.'
        })}
      `
    }
  };
}

const DOCS_ICONS = {
  doc_usage: '📖',
  doc_about: '🏢',
  doc_register: '👤',
  doc_checkout: '💳',
  doc_approval: '✅',
  doc_orders: '📦',
  doc_apps: '🚀',
  doc_warranty: '🛡️',
  doc_contact: '📞',
  doc_specs: '💻',
  doc_promo: '🏷️',
  doc_einvoice: '🧾'
};

let docsSidebarUserOverride = null;
let lastDocsSidebarNarrow = null;

function syncDocsSidebarResponsive() {
  const shell = document.getElementById('docsShell');
  if (!shell) return;
  const isNarrow = window.innerWidth <= 880;
  if (lastDocsSidebarNarrow !== null && isNarrow !== lastDocsSidebarNarrow) {
    docsSidebarUserOverride = null;
  }
  lastDocsSidebarNarrow = isNarrow;
  const shouldCollapse =
    docsSidebarUserOverride !== null ? docsSidebarUserOverride : isNarrow;
  shell.classList.toggle('sidebar-collapsed', shouldCollapse);
  const btn = document.getElementById('docsSidebarToggleBtn');
  if (btn) btn.setAttribute('aria-expanded', shouldCollapse ? 'false' : 'true');
}

function toggleDocsSidebar() {
  const shell = document.getElementById('docsShell');
  if (!shell) return;
  const nextCollapsed = !shell.classList.contains('sidebar-collapsed');
  docsSidebarUserOverride = nextCollapsed;
  syncDocsSidebarResponsive();
}

function initDocsHelpCenter(initialDocId = 'doc_contact', topic = '', channel = 'EMAIL') {
  activePageChannel = channel || 'EMAIL';
  pendingDocsTopic = topic || '';
  activeDocsId = getDocsArticles()[initialDocId] ? initialDocId : 'doc_contact';

  syncDocsSidebarResponsive();
  window.addEventListener('resize', syncDocsSidebarResponsive, { passive: true });
  renderDocsSidebar();
  selectDocsArticle(activeDocsId, false);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      const inp = document.getElementById('docsSearchInput');
      if (inp) {
        e.preventDefault();
        inp.focus();
        inp.select();
      }
    }
  });
}

function renderDocsSidebar(filterQ = '') {
  const box = document.getElementById('docsSidebarList');
  if (!box) return;
  const articles = getDocsArticles();
  const q = String(filterQ || '').trim().toLowerCase();

  let html = '';
  DOCS_GROUPS.forEach((grp) => {
    const matching = grp.ids.filter((id) => {
      const a = articles[id];
      if (!a) return false;
      return !q || a.title.toLowerCase().includes(q) || a.lead.toLowerCase().includes(q);
    });
    if (matching.length === 0) return;

    html += `<div class="docs-nav-group">`;
    if (grp.groupTitle) {
      html += `<div class="docs-nav-group-title">${escapeHtml(grp.groupTitle)}</div>`;
    }
    html += `<div class="docs-nav-list">`;
    matching.forEach((id) => {
      const a = articles[id];
      const icon = DOCS_ICONS[id] || '📄';
      const cls = ['docs-nav-item', a.featured ? 'featured' : '', id === activeDocsId ? 'active' : ''].filter(Boolean).join(' ');
      const chev = a.hasArrow
        ? `<svg class="docs-nav-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`
        : '';
      html += `<button type="button" class="${cls}" title="${escapeHtml(a.title)}" onclick="selectDocsArticle('${id}')"><span class="docs-nav-main"><span class="docs-nav-icon" aria-hidden="true">${icon}</span><span class="docs-nav-text">${escapeHtml(a.title)}</span></span>${chev}</button>`;
    });
    html += `</div></div>`;
  });

  if (!html) {
    html = `<div style="font-size:13px; color:var(--text-muted); padding:10px;">Không tìm thấy bài viết khớp "${escapeHtml(q)}".</div>`;
  }
  box.innerHTML = html;
}

function filterDocsSidebar(val) {
  renderDocsSidebar(val);
}

function selectDocsArticle(docId, doScroll = true) {
  const articles = getDocsArticles();
  const order = DOCS_GROUPS.flatMap((g) => g.ids);
  if (!articles[docId]) docId = 'doc_contact';
  activeDocsId = docId;

  const art = articles[docId];
  const bodyEl = document.getElementById('docsArticleBody');
  const bcEl = document.getElementById('docsBreadcrumbCurrent');
  const pagerEl = document.getElementById('docsPaginationRow');

  if (bcEl) bcEl.textContent = art.title;

  if (bodyEl) {
    bodyEl.innerHTML = `
      <h1 class="docs-article-title">${escapeHtml(art.title)}</h1>
      <p class="docs-article-lead">${art.lead}</p>
      ${art.render()}
    `;
    if (typeof window.rewriteLinksForFileProtocol === 'function') {
      window.rewriteLinksForFileProtocol(bodyEl);
    }
  }

  if (docId === 'doc_contact') {
    if (pendingDocsTopic) prefillPageContactTopic(pendingDocsTopic);
    if (currentUser) {
      const pn = document.getElementById('pageContactName');
      const pe = document.getElementById('pageContactPhoneEmail');
      if (pn && !pn.value) pn.value = currentUser.fullName || '';
      if (pe && !pe.value) pe.value = currentUser.phone || currentUser.email || '';
    }
  }

  if (pagerEl) {
    const idx = order.indexOf(docId);
    const prevId = idx > 0 ? order[idx - 1] : null;
    const nextId = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
    pagerEl.innerHTML = `
      ${
        prevId
          ? `<button type="button" class="docs-pager-card prev" onclick="selectDocsArticle('${prevId}')">
               <span>‹</span>
               <div><small>Previous</small><strong>${escapeHtml(articles[prevId].title)}</strong></div>
             </button>`
          : '<div></div>'
      }
      ${
        nextId
          ? `<button type="button" class="docs-pager-card next" onclick="selectDocsArticle('${nextId}')">
               <div><small>Next</small><strong>${escapeHtml(articles[nextId].title)}</strong></div>
               <span>›</span>
             </button>`
          : '<div></div>'
      }
    `;
  }

  renderDocsSidebar(document.getElementById('docsSearchInput')?.value || '');
  if (doScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function focusInlineContactForm(e) {
  if (e) e.preventDefault();
  const box = document.getElementById('docsContactFormBox');
  if (box) {
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('pageContactName')?.focus();
  }
}

function selectPageChannel(channel = 'EMAIL') {
  activePageChannel = channel || 'EMAIL';
  ['EMAIL', 'ZALO', 'PHONE'].forEach((ch) => {
    const el = document.getElementById('pageChannel' + ch);
    if (el) el.classList.toggle('active', ch === activePageChannel);
  });
}

function prefillPageContactTopic(topicStr) {
  const sel = document.getElementById('pageContactTopic');
  if (!sel || !topicStr) return;
  Array.from(sel.options).forEach((opt) => {
    if (opt.value.includes(topicStr) || opt.textContent.includes(topicStr)) {
      sel.value = opt.value;
    }
  });
}

async function submitPageContactRequest(e) {
  e.preventDefault();
  const fullName = document.getElementById('pageContactName').value.trim();
  const contactInfo = document.getElementById('pageContactPhoneEmail').value.trim();
  const topic = document.getElementById('pageContactTopic').value;
  const message = document.getElementById('pageContactMsg').value.trim();

  if (!fullName || !contactInfo) {
    alert('Vui lòng nhập Họ tên và Số điện thoại hoặc Email liên hệ!');
    return;
  }

  const ticketLabel = await submitContactPayload({
    channel: activePageChannel,
    fullName,
    contactInfo,
    topic,
    message
  });

  const banner = document.getElementById('pageContactSuccess');
  if (banner) {
    banner.style.display = 'block';
    banner.textContent = `✅ Đã ghi nhận yêu cầu #${ticketLabel} (${topic}) qua kênh ${activePageChannel}! Chuyên viên OneBS sẽ liên hệ ${contactInfo} trong ít phút.`;
  }
  document.getElementById('pageContactMsg').value = '';
}

/* ==========================================================================
   12. KHÔNG GIAN LÀM VIỆC NHÂN VIÊN (nhanvien.html) & ADMIN CONSOLE (admin.html)
   ========================================================================== */
let staffOrdersCache = [];
let staffContactsCache = [];
let staffOrdersFilterStatus = 'pending_approval';
let staffContactFilterStatus = 'ALL';
let staffSearchQuery = '';
let activeStaffTab = 'orders';

let adminOverviewCache = null;
let activeAdminTab = 'overview';
let adminSearchQuery = '';
let adminUserRoleFilter = 'ALL';
let adminOrderStatusFilter = 'ALL';

function canAccessRolePanel(panelName) {
  if (!currentUser) return false;
  const role = normalizeUserRole(currentUser.role);
  if (panelName === 'admin') return role === 'admin';
  if (panelName === 'staff') return role === 'staff' || role === 'admin';
  return role === 'customer';
}

function switchStaffTab(tabName = 'orders') {
  activeStaffTab = tabName === 'contacts' ? 'contacts' : 'orders';
  document.getElementById('staffNavOrders')?.classList.toggle('active', activeStaffTab === 'orders');
  document.getElementById('staffNavContacts')?.classList.toggle('active', activeStaffTab === 'contacts');

  const tabOrders = document.getElementById('staffTabOrders');
  const tabContacts = document.getElementById('staffTabContacts');
  if (tabOrders) tabOrders.style.display = activeStaffTab === 'orders' ? 'block' : 'none';
  if (tabContacts) tabContacts.style.display = activeStaffTab === 'contacts' ? 'block' : 'none';

  const titleEl = document.getElementById('staffViewTitle');
  const subEl = document.getElementById('staffPortalMeta');
  if (activeStaffTab === 'orders') {
    if (titleEl) titleEl.textContent = 'Duyệt Đơn hàng VietQR';
    if (subEl) subEl.textContent = 'Đối soát thanh toán chuyển khoản và kích hoạt License Key tự động.';
  } else {
    if (titleEl) titleEl.textContent = 'Phiếu Yêu cầu Tư vấn & Demo';
    if (subEl) subEl.textContent = 'Tiếp nhận, cập nhật tiến độ tư vấn giải pháp và hỗ trợ khách hàng.';
  }
}

function handleStaffSearch(q) {
  staffSearchQuery = String(q || '').trim().toLowerCase();
  renderStaffOrders();
  renderStaffContacts();
}

function filterStaffContacts(statusVal, btnEl) {
  staffContactFilterStatus = statusVal || 'ALL';
  document.querySelectorAll('#staffContactFilterRow .pos-cat-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderStaffContacts();
}

function renderStaffStatsGrid() {
  const grid = document.getElementById('staffStatsGrid');
  if (!grid) return;
  const pendingOrders = staffOrdersCache.filter((o) => o.status === 'pending_approval');
  const paidOrders = staffOrdersCache.filter((o) => o.status === 'paid');
  const newTickets = staffContactsCache.filter((t) => (t.status || 'new') === 'new');
  const pendingAmount = pendingOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  grid.innerHTML = `
    <div class="admin-stat-box"><small>Đơn chờ duyệt VietQR</small><strong style="color:#f59e0b;">${pendingOrders.length} đơn</strong></div>
    <div class="admin-stat-box"><small>Đơn đã duyệt &amp; cấp Key</small><strong style="color:#10b981;">${paidOrders.length} đơn</strong></div>
    <div class="admin-stat-box"><small>Phiếu CSKH mới</small><strong>${newTickets.length} phiếu</strong></div>
    <div class="admin-stat-box"><small>Giá trị chờ đối soát</small><strong>${formatMoney(pendingAmount)}</strong></div>
  `;
}

async function loadStaffOrdersAndContacts() {
  if (!canAccessRolePanel('staff')) return;
  let orders = null;
  let tickets = null;

  if (currentUser.id) {
    try {
      const [ordResp, ctcResp] = await Promise.all([
        onebsApiFetch(`/api/staff/orders?actorUserId=${currentUser.id}`),
        onebsApiFetch(`/api/staff/contacts?actorUserId=${currentUser.id}`)
      ]);
      if (ordResp.ok) {
        const od = await ordResp.json();
        orders = od.orders || [];
      }
      if (ctcResp.ok) {
        const cd = await ctcResp.json();
        tickets = cd.tickets || [];
      }
    } catch (e) {}
  }

  staffOrdersCache = orders || getOrdersDB();
  staffContactsCache = tickets || getContactsDB();

  const pendingCount = staffOrdersCache.filter((o) => o.status === 'pending_approval').length;
  const newTicketsCount = staffContactsCache.filter((t) => (t.status || 'new') === 'new').length;
  const badge = document.getElementById('staffPendingBadge');
  if (badge) badge.textContent = String(pendingCount);
  const tBadge = document.getElementById('staffTicketsBadge');
  if (tBadge) tBadge.textContent = String(newTicketsCount);

  renderStaffStatsGrid();
  renderStaffOrders();
  renderStaffContacts();
}

function filterStaffOrders(statusVal, btnEl) {
  staffOrdersFilterStatus = statusVal || 'ALL';
  document.querySelectorAll('#staffOrderFilterRow .pos-cat-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderStaffOrders();
}

function renderStaffOrders() {
  const box = document.getElementById('staffOrdersList');
  if (!box) return;

  const list = staffOrdersCache.filter((o) => {
    const matchStatus = staffOrdersFilterStatus === 'ALL' || o.status === staffOrdersFilterStatus;
    if (!matchStatus) return false;
    if (!staffSearchQuery) return true;
    const hay = `${o.orderCode || ''} ${o.buyerName || ''} ${o.buyerUsername || ''} ${o.buyerPhone || ''} ${o.buyerEmail || ''}`.toLowerCase();
    return hay.includes(staffSearchQuery);
  });

  if (list.length === 0) {
    box.innerHTML = `<div style="text-align:center; padding:24px; color:var(--text-muted);">Không tìm thấy đơn hàng nào phù hợp.</div>`;
    return;
  }

  box.innerHTML = list
    .map((o) => {
      const st = o.status || 'pending_approval';
      const stLabel =
        st === 'paid' ? '✅ Đã duyệt & Cấp License' : st === 'rejected' ? '✕ Đã từ chối' : '⏳ Chờ Nhân viên duyệt';
      const itemsHtml = (o.items || [])
        .map((it) => `<li>${escapeHtml(it.name)} × <strong>${it.qty}</strong></li>`)
        .join('');

      return `
        <div class="staff-order-card ${st}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
            <div>
              <div style="font-size:15px; font-weight:800; color:var(--text-dark);">
                Đơn #${escapeHtml(o.orderCode)}
                <span class="vault-status-badge ${st === 'paid' ? 'active' : st === 'rejected' ? 'rejected' : 'pending'}" style="margin-left:8px;">${stLabel}</span>
              </div>
              <div style="font-size:13px; color:var(--text-muted); margin-top:4px;">
                👤 Khách: <strong>${escapeHtml(o.buyerName || o.buyerUsername)}</strong> (${escapeHtml(o.buyerPhone || o.buyerEmail || '')}) • 💳 ${escapeHtml(o.paymentMethod)} • 🕒 ${escapeHtml(o.time)}
              </div>
              ${o.promoCode || o.referralCode || o.einvoiceEnabled ? `<div style="font-size:12px; color:var(--text-muted); margin-top:3px; display:flex; gap:8px; flex-wrap:wrap;">
                ${o.promoCode ? `<span>🎁 Mã ưu đãi: <strong>${escapeHtml(o.promoCode)}</strong></span>` : ''}
                ${o.referralCode ? `<span>🤝 Mã giới thiệu: <strong>${escapeHtml(o.referralCode)}</strong></span>` : ''}
                ${o.einvoiceEnabled ? `<span>🧾 Hóa đơn VAT: <strong>MST ${escapeHtml(o.einvoiceTaxCode || '—')}</strong>${o.einvoiceCompany ? ` (${escapeHtml(o.einvoiceCompany)})` : ''}</span>` : ''}
              </div>` : ''}
              ${o.reviewerName ? `<div style="font-size:12px; color:var(--onebs-blue); margin-top:2px;">🛡️ Người xử lý: <strong>${escapeHtml(o.reviewerName)}</strong></div>` : ''}
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px; font-weight:800; color:var(--onebs-blue);">${formatMoney(o.total)}</div>
              ${
                st === 'pending_approval'
                  ? `<div style="display:flex; gap:8px; margin-top:8px;">
                       <button type="button" class="btn btn-success" style="padding:6px 12px; font-size:12.5px;" onclick="staffOrderDecision('${escapeHtml(o.orderCode)}', 'approve')">✓ Duyệt &amp; Cấp Bản quyền</button>
                       <button type="button" class="btn btn-danger-outline" style="padding:6px 12px; font-size:12.5px;" onclick="staffOrderDecision('${escapeHtml(o.orderCode)}', 'reject')">✕ Từ chối</button>
                     </div>`
                  : ''
              }
            </div>
          </div>
          ${itemsHtml ? `<ul style="margin:2px 0 0 18px; font-size:13px; color:var(--text-dark);">${itemsHtml}</ul>` : ''}
        </div>
      `;
    })
    .join('');
}

async function staffOrderDecision(orderCode, decision) {
  if (!canAccessRolePanel('staff')) return;
  const nextStatus = decision === 'approve' ? 'paid' : 'rejected';
  const nextItemStatus = decision === 'approve' ? 'active' : 'rejected';

  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/staff/orders/${encodeURIComponent(orderCode)}/decision`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorUserId: currentUser.id, decision })
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        alert('❌ Không thể xử lý đơn: ' + (err.error || resp.status));
        return;
      }
    } catch (e) {}
  }

  // Đồng bộ fallback localStorage
  const orders = getOrdersDB().map((o) =>
    o.orderCode === orderCode ? { ...o, status: nextStatus, reviewerName: currentUser.fullName } : o
  );
  saveOrdersDB(orders);

  const purchased = getPurchasedDB().map((p) =>
    p.orderId === orderCode ? { ...p, status: nextItemStatus, orderStatus: nextStatus } : p
  );
  savePurchasedDB(purchased);

  showOnebsToast(
    decision === 'approve'
      ? `<span>✅ Đã duyệt đơn <strong>#${escapeHtml(orderCode)}</strong> và cấp License Key cho khách!</span>`
      : `<span>✕ Đã từ chối / hủy đơn <strong>#${escapeHtml(orderCode)}</strong>.</span>`
  );
  if (getCurrentPortalRole() === 'admin') {
    await loadAdminOverview();
  } else {
    await loadStaffOrdersAndContacts();
  }
}

function renderStaffContacts() {
  const box = document.getElementById('staffContactsList');
  if (!box) return;
  const list = staffContactsCache.filter((tk) => {
    const st = tk.status || 'new';
    const matchSt = staffContactFilterStatus === 'ALL' || st === staffContactFilterStatus;
    if (!matchSt) return false;
    if (!staffSearchQuery) return true;
    const hay = `${tk.id || ''} ${tk.fullName || ''} ${tk.contactInfo || ''} ${tk.topic || ''} ${tk.message || ''}`.toLowerCase();
    return hay.includes(staffSearchQuery);
  });

  if (!list.length) {
    box.innerHTML = `<div style="text-align:center; padding:18px; color:var(--text-muted);">Không có phiếu yêu cầu tư vấn nào phù hợp.</div>`;
    return;
  }
  box.innerHTML = list
    .map(
      (tk) => `
    <div class="staff-order-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong>#${escapeHtml(tk.id)} · ${escapeHtml(tk.fullName)}</strong>
          <small style="color:var(--text-muted); margin-left:6px;">(${escapeHtml(tk.channel)} · ${escapeHtml(tk.contactInfo)})</small>
          <div style="font-size:13px; color:var(--onebs-blue); font-weight:700; margin-top:3px;">Chủ đề: ${escapeHtml(tk.topic)}</div>
          ${tk.message ? `<div style="font-size:12.5px; color:var(--text-muted); margin-top:3px;">"${escapeHtml(tk.message)}"</div>` : ''}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <select class="input" style="padding:5px 8px; font-size:12px;" onchange="updateContactTicketStatus('${escapeHtml(tk.id)}', this.value)">
            <option value="new" ${tk.status === 'new' ? 'selected' : ''}>🔵 Mới tiếp nhận</option>
            <option value="processing" ${tk.status === 'processing' ? 'selected' : ''}>🟡 Đang tư vấn</option>
            <option value="done" ${tk.status === 'done' ? 'selected' : ''}>🟢 Đã hoàn tất</option>
          </select>
        </div>
      </div>
    </div>
  `
    )
    .join('');
}

async function updateContactTicketStatus(id, status) {
  if (!canAccessRolePanel('staff')) return;
  if (currentUser.id) {
    try {
      await onebsApiFetch(`/api/staff/contacts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorUserId: currentUser.id, status })
      });
    } catch (e) {}
  }
  staffContactsCache = staffContactsCache.map((c) => (String(c.id) === String(id) ? { ...c, status } : c));
  const updated = getContactsDB().map((c) => (String(c.id) === String(id) ? { ...c, status } : c));
  saveContactsDB(updated);
  const newCount = staffContactsCache.filter((t) => (t.status || 'new') === 'new').length;
  const tBadge = document.getElementById('staffTicketsBadge');
  if (tBadge) tBadge.textContent = String(newCount);
  renderStaffStatsGrid();
  renderStaffContacts();
  showOnebsToast(`<span>✔ Đã cập nhật trạng thái phiếu #${escapeHtml(id)}.</span>`);
}

function switchAdminTab(tabName = 'overview') {
  const valid = ['overview', 'users', 'products', 'orders', 'audit'].includes(tabName) ? tabName : 'overview';
  activeAdminTab = valid;

  const mapNav = {
    overview: 'adminNavOverview',
    users: 'adminNavUsers',
    products: 'adminNavProducts',
    orders: 'adminNavOrders',
    audit: 'adminNavAudit'
  };
  const mapPanel = {
    overview: 'adminTabOverview',
    users: 'adminTabUsers',
    products: 'adminTabProducts',
    orders: 'adminTabOrders',
    audit: 'adminTabAudit'
  };
  const mapMeta = {
    overview: ['Tổng quan Hệ thống', 'Báo cáo doanh thu, tình trạng xử lý đơn và phân bổ tài khoản.'],
    users: ['Quản lý Tài khoản & Phân quyền', 'Tạo mới và phân quyền tài khoản Khách hàng, Nhân viên, Admin.'],
    products: ['Quản lý Bảng giá & Tồn kho', 'Điều chỉnh giá niêm yết và số lượng tồn kho từng giải pháp.'],
    orders: ['Giám sát Đơn hàng Hệ thống', 'Theo dõi toàn bộ giao dịch và hỗ trợ xử lý đơn chờ duyệt.'],
    audit: ['Nhật ký Kiểm toán Hệ thống', 'Lịch sử đối soát và thay đổi trạng thái đơn hàng theo thời gian.']
  };

  Object.keys(mapNav).forEach((k) => {
    document.getElementById(mapNav[k])?.classList.toggle('active', k === valid);
    const pEl = document.getElementById(mapPanel[k]);
    if (pEl) pEl.style.display = k === valid ? 'block' : 'none';
  });

  const titleEl = document.getElementById('adminViewTitle');
  const subEl = document.getElementById('adminPortalMeta');
  if (titleEl) titleEl.textContent = mapMeta[valid][0];
  if (subEl) subEl.textContent = mapMeta[valid][1];
}

function handleAdminSearch(q) {
  adminSearchQuery = String(q || '').trim().toLowerCase();
  renderAdminOverview();
}

function filterAdminUsersRole(roleVal, btnEl) {
  adminUserRoleFilter = roleVal || 'ALL';
  document.querySelectorAll('#adminUserRoleFilterRow .pos-cat-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderAdminOverview();
}

function filterAdminOrdersStatus(stVal, btnEl) {
  adminOrderStatusFilter = stVal || 'ALL';
  document.querySelectorAll('#adminOrdersFilterRow .pos-cat-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderAdminOverview();
}

async function loadAdminOverview() {
  if (!canAccessRolePanel('admin')) return;
  let data = null;
  let ordersData = null;
  if (currentUser.id) {
    try {
      const [ovResp, ordResp] = await Promise.all([
        onebsApiFetch(`/api/admin/overview?actorUserId=${currentUser.id}`),
        onebsApiFetch(`/api/staff/orders?actorUserId=${currentUser.id}`)
      ]);
      if (ovResp.ok) data = await ovResp.json();
      if (ordResp.ok) {
        const od = await ordResp.json();
        ordersData = od.orders || [];
      }
    } catch (e) {}
  }

  if (!data) {
    const orders = getOrdersDB();
    data = {
      users: getUsersDB(),
      products: CATALOG_ITEMS.map((c) => ({ ...c, stock: 50 })),
      auditHistory: [],
      stats: {
        paidRevenue: orders.filter((o) => o.status === 'paid').reduce((s, o) => s + (Number(o.total) || 0), 0),
        pendingCount: orders.filter((o) => o.status === 'pending_approval').length,
        paidCount: orders.filter((o) => o.status === 'paid').length
      }
    };
  }
  data.orders = ordersData || getOrdersDB();
  adminOverviewCache = data;
  renderAdminOverview();
}

function renderAdminOverview() {
  const data = adminOverviewCache;
  if (!data) return;

  const allUsers = data.users || [];
  const allProducts = data.products || [];
  const allOrders = data.orders || [];
  const allLogs = data.auditHistory || [];

  const uBadge = document.getElementById('adminUsersBadge');
  if (uBadge) uBadge.textContent = String(allUsers.length);
  const pBadge = document.getElementById('adminProductsBadge');
  if (pBadge) pBadge.textContent = String(allProducts.length);
  const oBadge = document.getElementById('adminPendingBadge');
  if (oBadge) oBadge.textContent = String(data.stats?.pendingCount || 0);

  const statsEl = document.getElementById('adminStatsGrid');
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="admin-stat-box"><small>Doanh thu đã duyệt</small><strong>${formatMoney(data.stats?.paidRevenue || 0)}</strong></div>
      <div class="admin-stat-box"><small>Đơn chờ Nhân viên duyệt</small><strong style="color:#f59e0b;">${data.stats?.pendingCount || 0} đơn</strong></div>
      <div class="admin-stat-box"><small>Tổng tài khoản</small><strong>${allUsers.length} tài khoản</strong></div>
      <div class="admin-stat-box"><small>Giải pháp kinh doanh</small><strong>${allProducts.length} gói</strong></div>
    `;
  }

  const recentBox = document.getElementById('adminOverviewRecentOrders');
  if (recentBox) {
    const topOrders = allOrders.slice(0, 4);
    recentBox.innerHTML = topOrders.length
      ? topOrders
          .map((o) => {
            const st = o.status || 'pending_approval';
            const stLabel = st === 'paid' ? '✅ Đã duyệt' : st === 'rejected' ? '✕ Từ chối' : '⏳ Chờ duyệt';
            return `
              <div class="staff-order-card ${st}" style="padding:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
                  <div style="min-width:0; flex:1;">
                    <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                      <strong>#${escapeHtml(o.orderCode)}</strong> · ${escapeHtml(o.buyerName || o.buyerUsername)}
                    </div>
                    <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(o.time)}</div>
                  </div>
                  <div style="text-align:right; flex-shrink:0; white-space:nowrap;">
                    <div style="font-weight:800; color:var(--onebs-blue);">${formatMoney(o.total)}</div>
                    <small>${stLabel}</small>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div style="color:var(--text-muted); font-size:13px;">Chưa có đơn hàng nào.</div>`;
  }

  const rolesBox = document.getElementById('adminOverviewRolesBox');
  if (rolesBox) {
    const cntCustomer = allUsers.filter((u) => normalizeUserRole(u.role) === 'customer').length;
    const cntStaff = allUsers.filter((u) => normalizeUserRole(u.role) === 'staff').length;
    const cntAdmin = allUsers.filter((u) => normalizeUserRole(u.role) === 'admin').length;
    rolesBox.innerHTML = `
      <div class="staff-order-card" style="padding:12px 14px; flex-direction:row; justify-content:space-between; align-items:center;">
        <span>Khách Hàng (<code>customer</code>)</span><strong>${cntCustomer} tài khoản</strong>
      </div>
      <div class="staff-order-card" style="padding:12px 14px; flex-direction:row; justify-content:space-between; align-items:center;">
        <span>Nhân Viên (<code>staff</code>)</span><strong>${cntStaff} tài khoản</strong>
      </div>
      <div class="staff-order-card" style="padding:12px 14px; flex-direction:row; justify-content:space-between; align-items:center;">
        <span>Quản trị viên (<code>admin</code>)</span><strong>${cntAdmin} tài khoản</strong>
      </div>
    `;
  }

  const filteredUsers = allUsers.filter((u) => {
    const r = normalizeUserRole(u.role);
    if (adminUserRoleFilter !== 'ALL' && r !== adminUserRoleFilter) return false;
    if (!adminSearchQuery) return true;
    const hay = `${u.username || ''} ${u.fullName || u.name || ''} ${u.phone || ''} ${u.email || ''}`.toLowerCase();
    return hay.includes(adminSearchQuery);
  });

  const usersWrap = document.getElementById('adminUsersTableWrap');
  if (usersWrap) {
    usersWrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr><th>ID</th><th>Username</th><th>Họ và tên</th><th>Liên hệ</th><th>Vai trò</th></tr>
        </thead>
        <tbody>
          ${filteredUsers
            .map((u) => {
              const r = normalizeUserRole(u.role);
              const isSelf = currentUser && Number(currentUser.id) === Number(u.id);
              return `
              <tr>
                <td>#${u.id}</td>
                <td><strong>${escapeHtml(u.username)}</strong></td>
                <td>${escapeHtml(u.fullName || u.name)}</td>
                <td>${escapeHtml(u.phone || '')} · ${escapeHtml(u.email || '')}</td>
                <td>
                  <select class="input" style="padding:5px 8px; font-size:12.5px; max-width:190px;" onchange="adminUpdateUserRole(${u.id}, this.value)" ${isSelf ? 'disabled title="Không thể tự hạ quyền đang dùng"' : ''}>
                    <option value="customer" ${r === 'customer' ? 'selected' : ''}>Khách Hàng (customer)</option>
                    <option value="staff" ${r === 'staff' ? 'selected' : ''}>Nhân Viên (staff)</option>
                    <option value="admin" ${r === 'admin' ? 'selected' : ''}>Admin (admin)</option>
                  </select>
                </td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  const filteredProducts = allProducts.filter((pr) => {
    if (!adminSearchQuery) return true;
    return `${pr.id || ''} ${pr.name || ''}`.toLowerCase().includes(adminSearchQuery);
  });

  const prodWrap = document.getElementById('adminProductsTableWrap');
  if (prodWrap) {
    prodWrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr><th>Mã</th><th>Tên Sản phẩm / Dịch vụ</th><th>Giá bán (VNĐ)</th><th>Tồn kho</th><th>Lưu</th></tr>
        </thead>
        <tbody>
          ${filteredProducts
            .map(
              (pr) => `
            <tr>
              <td><strong>${escapeHtml(pr.id)}</strong></td>
              <td>${escapeHtml(pr.name)}</td>
              <td><input type="number" class="input" id="admPrice_${pr.id}" value="${pr.price}" style="width:130px; padding:5px 8px; font-size:12.5px;" /></td>
              <td><input type="number" class="input" id="admStock_${pr.id}" value="${pr.stock ?? 50}" style="width:80px; padding:5px 8px; font-size:12.5px;" /></td>
              <td><button type="button" class="btn btn-outline" style="padding:5px 10px; font-size:12px;" onclick="adminSaveProduct('${escapeHtml(pr.id)}')">💾 Lưu</button></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  const filteredOrders = allOrders.filter((o) => {
    if (adminOrderStatusFilter !== 'ALL' && o.status !== adminOrderStatusFilter) return false;
    if (!adminSearchQuery) return true;
    return `${o.orderCode || ''} ${o.buyerName || ''} ${o.buyerUsername || ''}`.toLowerCase().includes(adminSearchQuery);
  });

  const ordersWrap = document.getElementById('adminOrdersMonitorWrap');
  if (ordersWrap) {
    ordersWrap.innerHTML = filteredOrders.length
      ? filteredOrders
          .map((o) => {
            const st = o.status || 'pending_approval';
            const stLabel =
              st === 'paid' ? '✅ Đã duyệt' : st === 'rejected' ? '✕ Đã từ chối' : '⏳ Chờ Nhân viên duyệt';
            return `
              <div class="staff-order-card ${st}">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                  <div>
                    <strong>Đơn #${escapeHtml(o.orderCode)}</strong>
                    <span class="vault-status-badge ${st === 'paid' ? 'active' : st === 'rejected' ? 'rejected' : 'pending'}" style="margin-left:8px;">${stLabel}</span>
                    <div style="font-size:12.5px; color:var(--text-muted); margin-top:4px;">
                      👤 ${escapeHtml(o.buyerName || o.buyerUsername)} • 💳 ${escapeHtml(o.paymentMethod)} • 🕒 ${escapeHtml(o.time)}
                    </div>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <strong style="color:var(--onebs-blue); font-size:16px;">${formatMoney(o.total)}</strong>
                    ${
                      st === 'pending_approval'
                        ? `<button type="button" class="btn btn-success" style="padding:5px 10px; font-size:12px;" onclick="staffOrderDecision('${escapeHtml(o.orderCode)}', 'approve')">✓ Duyệt nhanh</button>`
                        : ''
                    }
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div style="font-size:13px; color:var(--text-muted); padding:8px 0;">Không tìm thấy đơn hàng nào phù hợp.</div>`;
  }

  const filteredLogs = allLogs.filter((h) => {
    if (!adminSearchQuery) return true;
    return `${h.orderCode || ''} ${h.actorName || ''} ${h.newStatus || ''}`.toLowerCase().includes(adminSearchQuery);
  });

  const auditWrap = document.getElementById('adminAuditList');
  if (auditWrap) {
    auditWrap.innerHTML = filteredLogs.length
      ? `<table class="admin-table">
           <thead><tr><th>Mã Đơn</th><th>Người xử lý</th><th>Quyền</th><th>Chuyển trạng thái</th><th>Thời gian</th></tr></thead>
           <tbody>
             ${filteredLogs
               .map(
                 (h) => `<tr>
                   <td><strong>#${escapeHtml(h.orderCode)}</strong></td>
                   <td>${escapeHtml(h.actorName)}</td>
                   <td>${escapeHtml(getRoleLabel(h.actorRole))}</td>
                   <td><code>${escapeHtml(h.oldStatus)}</code> → <strong>${escapeHtml(h.newStatus)}</strong></td>
                   <td>${escapeHtml(h.time)}</td>
                 </tr>`
               )
               .join('')}
           </tbody>
         </table>`
      : `<div style="font-size:13px; color:var(--text-muted); padding:8px 0;">Không có lịch sử kiểm toán phù hợp.</div>`;
  }
}

async function adminCreateUser(e) {
  e.preventDefault();
  if (!canAccessRolePanel('admin')) return;
  const fullName = document.getElementById('adminNewFullName').value.trim();
  const username = document.getElementById('adminNewUsername').value.trim();
  const pass = document.getElementById('adminNewPass').value;
  const phone = document.getElementById('adminNewPhone').value.trim();
  const email = document.getElementById('adminNewEmail').value.trim();
  const role = document.getElementById('adminNewRole').value;

  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorUserId: currentUser.id, fullName, username, pass, phone, email, role })
      });
      const d = await resp.json();
      if (!resp.ok) {
        alert('❌ ' + (d.error || 'Tạo tài khoản thất bại'));
        return;
      }
    } catch (err) {}
  }

  const localUsers = getUsersDB();
  localUsers.push({ id: localUsers.length + 1, username, pass, fullName, phone, email, role });
  saveUsersDB(localUsers);

  e.target.reset();
  showOnebsToast(`<span>✅ Đã tạo tài khoản <strong>${escapeHtml(username)}</strong> (${getRoleLabel(role)}).</span>`);
  await loadAdminOverview();
}

async function adminUpdateUserRole(targetId, role) {
  if (!canAccessRolePanel('admin')) return;
  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/admin/users/${targetId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorUserId: currentUser.id, role })
      });
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}));
        alert('❌ ' + (d.error || 'Cập nhật thất bại'));
        await loadAdminOverview();
        return;
      }
    } catch (e) {}
  }
  const users = getUsersDB().map((u) => (Number(u.id) === Number(targetId) ? { ...u, role } : u));
  saveUsersDB(users);
  showOnebsToast(`<span>🛡️ Đã cập nhật vai trò thành <strong>${getRoleLabel(role)}</strong>.</span>`);
  await loadAdminOverview();
}

async function adminSaveProduct(productId) {
  if (!canAccessRolePanel('admin')) return;
  const price = Number(document.getElementById('admPrice_' + productId)?.value) || 0;
  const stock = Number(document.getElementById('admStock_' + productId)?.value) || 0;
  if (currentUser.id) {
    try {
      const resp = await onebsApiFetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorUserId: currentUser.id, price, stock })
      });
      if (!resp.ok) {
        alert('❌ Không thể cập nhật sản phẩm');
        return;
      }
    } catch (e) {}
  }
  const cat = CATALOG_ITEMS.find((p) => p.id === productId);
  if (cat) cat.price = price;
  showOnebsToast(`<span>💾 Đã cập nhật giá &amp; tồn kho cho <strong>${escapeHtml(productId)}</strong>.</span>`);
  await loadAdminOverview();
}
