/**
 * ==========================================================================
 * layout.js — Giao diện dùng chung cho website đa trang OneBS
 * Gắn Header, Quick Search, Footer, Floating Contact & Modals đồng nhất
 * ==========================================================================
 */

(function () {
  const IS_FILE_PROTOCOL = window.location.protocol === 'file:';
  const IS_STATIC_HOST = IS_FILE_PROTOCOL || Boolean(window.location.port && window.location.port !== '3000');

  window.onebsPageUrl = function (target) {
    const raw = String(target || '/');
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) {
      return raw;
    }
    const qIdx = raw.indexOf('?');
    const hIdx = raw.indexOf('#');
    const splitIdx =
      qIdx !== -1 && hIdx !== -1 ? Math.min(qIdx, hIdx) : Math.max(qIdx, hIdx);

    const pathPart = splitIdx === -1 ? raw : raw.slice(0, splitIdx);
    const suffix = splitIdx === -1 ? '' : raw.slice(splitIdx);

    const slug = pathPart.replace(/^\/+|\/+$/g, '').replace(/\.html$/i, '') || 'index';
    const normalizedSlug = slug === 'home' ? 'index' : slug;

    if (IS_STATIC_HOST) {
      return `${normalizedSlug}.html${suffix}`;
    }
    return normalizedSlug === 'index' ? `/${suffix}` : `/${normalizedSlug}${suffix}`;
  };

  window.onebsApiUrl = function (apiPath) {
    const p = String(apiPath || '');
    if (!IS_STATIC_HOST) return p;
    return p.startsWith('/') ? `http://localhost:3000${p}` : p;
  };

  window.rewriteLinksForFileProtocol = function (root = document) {
    if (!IS_STATIC_HOST || !root || !root.querySelectorAll) return;
    root.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return;
      if (href.startsWith('/') || !/\.html(?:$|[?#])/i.test(href)) {
        a.setAttribute('href', window.onebsPageUrl(href));
      }
    });
  };

  if (IS_STATIC_HOST) {
    document.addEventListener(
      'click',
      (e) => {
        const link = e.target?.closest?.('a[href]');
        if (!link) return;
        const href = link.getAttribute('href');
        if (href && href.startsWith('/') && !href.startsWith('//')) {
          link.setAttribute('href', window.onebsPageUrl(href));
        }
      },
      true
    );
    document.addEventListener('DOMContentLoaded', () => {
      window.rewriteLinksForFileProtocol(document);
    });
  }

  function isCurrentPage(slug) {
    const clean = (location.pathname.split('/').pop() || 'index').replace(/\.html$/i, '').toLowerCase();
    return clean === slug.toLowerCase();
  }

  window.handleServiceNavClick = function (e, detailKey) {
    if (isCurrentPage('dichvu') && typeof selectServicePageItem === 'function') {
      e.preventDefault();
      selectServicePageItem(detailKey);
      return false;
    }
    return true;
  };

  window.handleProductNavClick = function (e, detailKey) {
    if (isCurrentPage('sanpham') && typeof openServiceDetail === 'function') {
      e.preventDefault();
      openServiceDetail(detailKey);
      return false;
    }
    return true;
  };

  window.mountOnebsHeader = function (activePage) {
    const navCls = (key) => (activePage === key ? 'nav-link active' : 'nav-link');
    const p = window.onebsPageUrl;

    const headerHtml = `
      <header class="site-header">
        <a href="${p('/')}" class="onebs-logo">
          <div class="logo-circle">
            <span>O</span>
          </div>
          <div class="logo-text-wrap">
            <div class="logo-brand-name">OneBS</div>
            <div class="logo-slogan">Your innovative companion</div>
          </div>
        </a>

        <nav class="main-nav">
          <a href="${p('/')}" class="${navCls('home')}" data-nav="home">TRANG CHỦ</a>
          <a href="${p('/gioithieu')}" class="${navCls('about')}" data-nav="about">GIỚI THIỆU</a>

          <div class="nav-dropdown">
            <a href="${p('/dichvu')}" class="${navCls('services')}" data-nav="services">DỊCH VỤ ▾</a>
            <div class="dropdown-menu">
              <a href="${p('/dichvu?detail=SVC_DX')}" onclick="return handleServiceNavClick(event, 'SVC_DX')" class="dropdown-item">Tư vấn chuyển đổi số &amp; ERP <span>→</span></a>
              <a href="${p('/dichvu?detail=SVC_SAP')}" onclick="return handleServiceNavClick(event, 'SVC_SAP')" class="dropdown-item">Tư vấn &amp; Triển khai SAP ERP <span>→</span></a>
              <a href="${p('/dichvu?detail=SVC_ORACLE')}" onclick="return handleServiceNavClick(event, 'SVC_ORACLE')" class="dropdown-item">Tư vấn &amp; Triển khai Oracle EBS <span>→</span></a>
              <a href="${p('/dichvu?detail=ERP02')}" onclick="return handleServiceNavClick(event, 'ERP02')" class="dropdown-item">Bảo trì &amp; Vận hành hệ thống ERP <span>→</span></a>
            </div>
          </div>

          <div class="nav-dropdown">
            <a href="${p('/sanpham')}" class="${navCls('products')}" data-nav="products">SẢN PHẨM ▾</a>
            <div class="dropdown-menu">
              <a href="${p('/sanpham?detail=PKG01')}" onclick="return handleProductNavClick(event, 'PKG01')" class="dropdown-item"><strong>One.POS</strong> - Bán lẻ tại quầy <span>→</span></a>
              <a href="${p('/sanpham?detail=PKG02')}" onclick="return handleProductNavClick(event, 'PKG02')" class="dropdown-item"><strong>One.DMS</strong> - Quản lý Kênh phân phối <span>→</span></a>
              <a href="${p('/sanpham?detail=PKG03')}" onclick="return handleProductNavClick(event, 'PKG03')" class="dropdown-item"><strong>One.CRM</strong> - Chăm sóc Khách hàng <span>→</span></a>
              <a href="${p('/sanpham?detail=PKG04')}" onclick="return handleProductNavClick(event, 'PKG04')" class="dropdown-item"><strong>One.EAM</strong> - Quản lý Tài sản <span>→</span></a>
              <a href="${p('/sanpham?detail=PKG05')}" onclick="return handleProductNavClick(event, 'PKG05')" class="dropdown-item"><strong>One.Ecommerce</strong> - Thương mại điện tử <span>→</span></a>
            </div>
          </div>

          <a href="${p('/giohang')}" class="${navCls('cart')}" data-nav="cart">GIỎ HÀNG</a>
          <a href="${p('/lienhe')}" class="${navCls('contact')}" data-nav="contact">LIÊN HỆ</a>
        </nav>

        <div class="header-actions">
          <button id="headerSearchBtn" class="btn-theme-toggle" onclick="toggleQuickSearch()" title="Tìm kiếm nhanh Dịch vụ &amp; Giải pháp OneBS" aria-label="Tìm kiếm">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
            </svg>
          </button>

          <button id="themeToggleBtn" class="btn-theme-toggle" onclick="toggleTheme()" title="Chuyển chế độ Sáng / Tối (Dark Mode)">
            🌙
          </button>

          <a href="${p('/giohang')}" class="btn-header-cart" title="Đi tới trang Giỏ hàng &amp; Thanh toán">
            🛒 <span id="headerCartCount" class="cart-count-pill">0</span>
          </a>

          <a id="quickReturnStaffBtn" href="${p('/nhanvien')}" class="btn btn-outline btn-quick-portal staff" style="display: none;" title="Quay lại Bàn làm việc Nhân Viên">↩️ Nhân Viên</a>
          <a id="quickReturnAdminBtn" href="${p('/admin')}" class="btn btn-outline btn-quick-portal admin" style="display: none;" title="Quay lại Admin Console">↩️ Admin</a>

          <div id="headerGuestBtns">
            <button type="button" class="btn-header-login" onclick="openAuthModal('LOGIN')">
              Đăng nhập
            </button>
          </div>

          <div id="headerUserBox" class="header-user-dropdown" style="display: none;">
            <button type="button" id="accountDropdownBtn" class="user-pill-trigger" onclick="toggleAccountMenu(event)" aria-expanded="false" aria-haspopup="true">
              <svg class="user-pill-avatar" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.42 0-8 2.24-8 5v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1c0-2.76-3.58-5-8-5Z"/>
              </svg>
              <span id="headerUserName" class="user-pill-name">Khách hàng</span>
              <span id="headerUserRoleBadge" class="user-role-pill">Khách Hàng</span>
              <svg class="user-pill-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6"/>
              </svg>
            </button>

            <div id="accountDropdownMenu" class="user-dropdown-menu" role="menu">
              <a href="${p('/donhang')}" class="user-dropdown-item" role="menuitem" style="text-decoration: none;" onclick="closeAccountMenu();">
                <span class="user-dropdown-left">📦 Đơn hàng của tôi</span>
                <span class="vault-pill"><span id="myAppsCountBadge">0</span> SP</span>
              </a>
              <div class="user-dropdown-divider"></div>
              <button type="button" class="user-dropdown-item danger" role="menuitem" onclick="closeAccountMenu(); logoutUser();">
                <span class="user-dropdown-left">Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div id="headerSearchPopover" class="quick-search-bar" aria-hidden="true">
        <div class="quick-search-inner">
          <div class="quick-search-input-wrap">
            <span>🔍</span>
            <input type="text" id="quickSearchInput" class="input" placeholder="Tìm nhanh dịch vụ, phần mềm OneBS (VD: One.POS, SAP, One.CRM, Giới thiệu)..." oninput="renderQuickSearchResults()" />
            <button type="button" class="btn btn-outline" style="padding: 6px 12px; font-size: 12px;" onclick="toggleQuickSearch(false)">Đóng</button>
          </div>
          <div id="quickSearchResults" class="quick-search-results"></div>
        </div>
      </div>
    `;

    if (document.currentScript && document.currentScript.parentNode) {
      document.currentScript.insertAdjacentHTML('afterend', headerHtml);
    } else if (document.body) {
      document.body.insertAdjacentHTML('afterbegin', headerHtml);
    }
  };

  window.mountOnebsFooterAndModals = function (activePage) {
    const p = window.onebsPageUrl;
    const paymentModalHtml =
      activePage === 'cart'
        ? ''
        : `
      <div id="paymentModal" class="modal-overlay">
        <div class="modal-box">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <h3 style="font-size: 19px; color: var(--text-dark);">💳 Cổng Thanh Toán OneBS</h3>
            <button class="btn btn-outline" style="padding: 4px 10px;" onclick="closePaymentModal()">✕</button>
          </div>

          <div class="pay-total-banner">
            <span style="font-weight: 700;">Tổng thanh toán (gồm VAT):</span>
            <strong id="payModalTotal" style="font-size: 22px; color: var(--onebs-blue);">0 ₫</strong>
          </div>

          <div class="pay-methods-row">
            <button type="button" class="pay-method-tab active" id="tabPayQr" onclick="selectPaymentTab('VIETQR')">📱 Mã VietQR</button>
            <button type="button" class="pay-method-tab" id="tabPayCard" onclick="selectPaymentTab('CARD')">💳 Thẻ Ngân hàng</button>
            <button type="button" class="pay-method-tab" id="tabPayCash" onclick="selectPaymentTab('CASH')">💵 Tiền mặt</button>
          </div>

          <div id="boxPayQr" class="pay-qr-box">
            <div style="font-weight: 700; color: #0095d9; margin-bottom: 8px;">Quét mã QR Ngân hàng để thanh toán &amp; nhận ứng dụng</div>
            <div style="width: 184px; margin: 0 auto 12px; background: #ffffff; padding: 12px 12px 10px; border-radius: 12px; border: 1.5px solid #cbd5e1; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08); text-align: center;">
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.5px; color: #005b9f; margin-bottom: 6px;">VIET<span style="color:#e11d48;">QR</span> • NAPAS 24/7</div>
              <svg viewBox="0 0 41 41" width="142" height="142" shape-rendering="crispEdges" role="img" aria-label="VietQR MBBank 0909888999">
                <rect width="41" height="41" fill="#ffffff"/>
                <path d="M2,2h1v1h-1zM3,2h1v1h-1zM4,2h1v1h-1zM5,2h1v1h-1zM6,2h1v1h-1zM7,2h1v1h-1zM8,2h1v1h-1zM12,2h1v1h-1zM14,2h1v1h-1zM16,2h1v1h-1zM22,2h1v1h-1zM23,2h1v1h-1zM24,2h1v1h-1zM25,2h1v1h-1zM26,2h1v1h-1zM28,2h1v1h-1zM32,2h1v1h-1zM33,2h1v1h-1zM34,2h1v1h-1zM35,2h1v1h-1zM36,2h1v1h-1zM37,2h1v1h-1zM38,2h1v1h-1zM2,3h1v1h-1zM8,3h1v1h-1zM10,3h1v1h-1zM12,3h1v1h-1zM16,3h1v1h-1zM17,3h1v1h-1zM23,3h1v1h-1zM27,3h1v1h-1zM29,3h1v1h-1zM30,3h1v1h-1zM32,3h1v1h-1zM38,3h1v1h-1zM2,4h1v1h-1zM4,4h1v1h-1zM5,4h1v1h-1zM6,4h1v1h-1zM8,4h1v1h-1zM14,4h1v1h-1zM16,4h1v1h-1zM17,4h1v1h-1zM20,4h1v1h-1zM22,4h1v1h-1zM23,4h1v1h-1zM26,4h1v1h-1zM29,4h1v1h-1zM32,4h1v1h-1zM34,4h1v1h-1zM35,4h1v1h-1zM36,4h1v1h-1zM38,4h1v1h-1zM2,5h1v1h-1zM4,5h1v1h-1zM5,5h1v1h-1zM6,5h1v1h-1zM8,5h1v1h-1zM10,5h1v1h-1zM11,5h1v1h-1zM12,5h1v1h-1zM14,5h1v1h-1zM16,5h1v1h-1zM17,5h1v1h-1zM18,5h1v1h-1zM22,5h1v1h-1zM25,5h1v1h-1zM27,5h1v1h-1zM29,5h1v1h-1zM30,5h1v1h-1zM32,5h1v1h-1zM34,5h1v1h-1zM35,5h1v1h-1zM36,5h1v1h-1zM38,5h1v1h-1zM2,6h1v1h-1zM4,6h1v1h-1zM5,6h1v1h-1zM6,6h1v1h-1zM8,6h1v1h-1zM11,6h1v1h-1zM15,6h1v1h-1zM20,6h1v1h-1zM22,6h1v1h-1zM24,6h1v1h-1zM25,6h1v1h-1zM26,6h1v1h-1zM28,6h1v1h-1zM32,6h1v1h-1zM34,6h1v1h-1zM35,6h1v1h-1zM36,6h1v1h-1zM38,6h1v1h-1zM2,7h1v1h-1zM8,7h1v1h-1zM10,7h1v1h-1zM11,7h1v1h-1zM13,7h1v1h-1zM14,7h1v1h-1zM15,7h1v1h-1zM16,7h1v1h-1zM17,7h1v1h-1zM18,7h1v1h-1zM20,7h1v1h-1zM23,7h1v1h-1zM26,7h1v1h-1zM28,7h1v1h-1zM29,7h1v1h-1zM32,7h1v1h-1zM38,7h1v1h-1zM2,8h1v1h-1zM3,8h1v1h-1zM4,8h1v1h-1zM5,8h1v1h-1zM6,8h1v1h-1zM7,8h1v1h-1zM8,8h1v1h-1zM10,8h1v1h-1zM12,8h1v1h-1zM14,8h1v1h-1zM16,8h1v1h-1zM18,8h1v1h-1zM20,8h1v1h-1zM22,8h1v1h-1zM24,8h1v1h-1zM26,8h1v1h-1zM28,8h1v1h-1zM30,8h1v1h-1zM32,8h1v1h-1zM33,8h1v1h-1zM34,8h1v1h-1zM35,8h1v1h-1zM36,8h1v1h-1zM37,8h1v1h-1zM38,8h1v1h-1zM11,9h1v1h-1zM12,9h1v1h-1zM13,9h1v1h-1zM16,9h1v1h-1zM17,9h1v1h-1zM21,9h1v1h-1zM22,9h1v1h-1zM23,9h1v1h-1zM24,9h1v1h-1zM26,9h1v1h-1zM29,9h1v1h-1zM2,10h1v1h-1zM3,10h1v1h-1zM4,10h1v1h-1zM5,10h1v1h-1zM6,10h1v1h-1zM8,10h1v1h-1zM9,10h1v1h-1zM10,10h1v1h-1zM11,10h1v1h-1zM13,10h1v1h-1zM16,10h1v1h-1zM18,10h1v1h-1zM19,10h1v1h-1zM20,10h1v1h-1zM27,10h1v1h-1zM29,10h1v1h-1zM30,10h1v1h-1zM31,10h1v1h-1zM32,10h1v1h-1zM34,10h1v1h-1zM35,10h1v1h-1zM36,10h1v1h-1zM37,10h1v1h-1zM38,10h1v1h-1zM2,11h1v1h-1zM4,11h1v1h-1zM5,11h1v1h-1zM6,11h1v1h-1zM12,11h1v1h-1zM14,11h1v1h-1zM15,11h1v1h-1zM22,11h1v1h-1zM24,11h1v1h-1zM25,11h1v1h-1zM26,11h1v1h-1zM28,11h1v1h-1zM31,11h1v1h-1zM35,11h1v1h-1zM37,11h1v1h-1zM3,12h1v1h-1zM5,12h1v1h-1zM6,12h1v1h-1zM7,12h1v1h-1zM8,12h1v1h-1zM15,12h1v1h-1zM16,12h1v1h-1zM17,12h1v1h-1zM18,12h1v1h-1zM23,12h1v1h-1zM26,12h1v1h-1zM29,12h1v1h-1zM30,12h1v1h-1zM32,12h1v1h-1zM38,12h1v1h-1zM2,13h1v1h-1zM4,13h1v1h-1zM6,13h1v1h-1zM9,13h1v1h-1zM14,13h1v1h-1zM17,13h1v1h-1zM18,13h1v1h-1zM21,13h1v1h-1zM23,13h1v1h-1zM26,13h1v1h-1zM30,13h1v1h-1zM31,13h1v1h-1zM32,13h1v1h-1zM35,13h1v1h-1zM38,13h1v1h-1zM2,14h1v1h-1zM4,14h1v1h-1zM8,14h1v1h-1zM9,14h1v1h-1zM10,14h1v1h-1zM11,14h1v1h-1zM14,14h1v1h-1zM16,14h1v1h-1zM17,14h1v1h-1zM18,14h1v1h-1zM19,14h1v1h-1zM20,14h1v1h-1zM27,14h1v1h-1zM29,14h1v1h-1zM30,14h1v1h-1zM32,14h1v1h-1zM33,14h1v1h-1zM34,14h1v1h-1zM36,14h1v1h-1zM38,14h1v1h-1zM6,15h1v1h-1zM10,15h1v1h-1zM12,15h1v1h-1zM22,15h1v1h-1zM24,15h1v1h-1zM25,15h1v1h-1zM26,15h1v1h-1zM28,15h1v1h-1zM31,15h1v1h-1zM35,15h1v1h-1zM37,15h1v1h-1zM2,16h1v1h-1zM3,16h1v1h-1zM6,16h1v1h-1zM7,16h1v1h-1zM8,16h1v1h-1zM10,16h1v1h-1zM12,16h1v1h-1zM13,16h1v1h-1zM14,16h1v1h-1zM16,16h1v1h-1zM17,16h1v1h-1zM19,16h1v1h-1zM20,16h1v1h-1zM22,16h1v1h-1zM23,16h1v1h-1zM29,16h1v1h-1zM32,16h1v1h-1zM35,16h1v1h-1zM38,16h1v1h-1zM2,17h1v1h-1zM3,17h1v1h-1zM4,17h1v1h-1zM6,17h1v1h-1zM12,17h1v1h-1zM13,17h1v1h-1zM16,17h1v1h-1zM18,17h1v1h-1zM23,17h1v1h-1zM26,17h1v1h-1zM32,17h1v1h-1zM35,17h1v1h-1zM2,18h1v1h-1zM3,18h1v1h-1zM4,18h1v1h-1zM6,18h1v1h-1zM7,18h1v1h-1zM8,18h1v1h-1zM9,18h1v1h-1zM11,18h1v1h-1zM13,18h1v1h-1zM14,18h1v1h-1zM16,18h1v1h-1zM19,18h1v1h-1zM20,18h1v1h-1zM21,18h1v1h-1zM27,18h1v1h-1zM29,18h1v1h-1zM30,18h1v1h-1zM31,18h1v1h-1zM32,18h1v1h-1zM33,18h1v1h-1zM34,18h1v1h-1zM36,18h1v1h-1zM38,18h1v1h-1zM2,19h1v1h-1zM4,19h1v1h-1zM5,19h1v1h-1zM10,19h1v1h-1zM12,19h1v1h-1zM14,19h1v1h-1zM17,19h1v1h-1zM18,19h1v1h-1zM22,19h1v1h-1zM24,19h1v1h-1zM25,19h1v1h-1zM26,19h1v1h-1zM28,19h1v1h-1zM32,19h1v1h-1zM35,19h1v1h-1zM37,19h1v1h-1zM2,20h1v1h-1zM4,20h1v1h-1zM6,20h1v1h-1zM8,20h1v1h-1zM9,20h1v1h-1zM10,20h1v1h-1zM11,20h1v1h-1zM12,20h1v1h-1zM14,20h1v1h-1zM15,20h1v1h-1zM17,20h1v1h-1zM20,20h1v1h-1zM23,20h1v1h-1zM29,20h1v1h-1zM30,20h1v1h-1zM32,20h1v1h-1zM38,20h1v1h-1zM3,21h1v1h-1zM4,21h1v1h-1zM9,21h1v1h-1zM11,21h1v1h-1zM13,21h1v1h-1zM14,21h1v1h-1zM18,21h1v1h-1zM20,21h1v1h-1zM21,21h1v1h-1zM23,21h1v1h-1zM26,21h1v1h-1zM30,21h1v1h-1zM31,21h1v1h-1zM32,21h1v1h-1zM33,21h1v1h-1zM35,21h1v1h-1zM38,21h1v1h-1zM4,22h1v1h-1zM5,22h1v1h-1zM7,22h1v1h-1zM8,22h1v1h-1zM9,22h1v1h-1zM10,22h1v1h-1zM12,22h1v1h-1zM14,22h1v1h-1zM16,22h1v1h-1zM17,22h1v1h-1zM18,22h1v1h-1zM19,22h1v1h-1zM20,22h1v1h-1zM22,22h1v1h-1zM27,22h1v1h-1zM29,22h1v1h-1zM30,22h1v1h-1zM32,22h1v1h-1zM33,22h1v1h-1zM34,22h1v1h-1zM36,22h1v1h-1zM38,22h1v1h-1zM2,23h1v1h-1zM3,23h1v1h-1zM4,23h1v1h-1zM7,23h1v1h-1zM10,23h1v1h-1zM12,23h1v1h-1zM16,23h1v1h-1zM17,23h1v1h-1zM18,23h1v1h-1zM22,23h1v1h-1zM24,23h1v1h-1zM25,23h1v1h-1zM26,23h1v1h-1zM28,23h1v1h-1zM31,23h1v1h-1zM35,23h1v1h-1zM37,23h1v1h-1zM2,24h1v1h-1zM3,24h1v1h-1zM4,24h1v1h-1zM5,24h1v1h-1zM7,24h1v1h-1zM8,24h1v1h-1zM9,24h1v1h-1zM10,24h1v1h-1zM12,24h1v1h-1zM14,24h1v1h-1zM15,24h1v1h-1zM17,24h1v1h-1zM19,24h1v1h-1zM20,24h1v1h-1zM22,24h1v1h-1zM23,24h1v1h-1zM26,24h1v1h-1zM27,24h1v1h-1zM28,24h1v1h-1zM29,24h1v1h-1zM32,24h1v1h-1zM33,24h1v1h-1zM35,24h1v1h-1zM38,24h1v1h-1zM3,25h1v1h-1zM5,25h1v1h-1zM9,25h1v1h-1zM11,25h1v1h-1zM16,25h1v1h-1zM23,25h1v1h-1zM24,25h1v1h-1zM26,25h1v1h-1zM29,25h1v1h-1zM32,25h1v1h-1zM33,25h1v1h-1zM35,25h1v1h-1zM38,25h1v1h-1zM2,26h1v1h-1zM3,26h1v1h-1zM8,26h1v1h-1zM9,26h1v1h-1zM11,26h1v1h-1zM12,26h1v1h-1zM14,26h1v1h-1zM15,26h1v1h-1zM17,26h1v1h-1zM18,26h1v1h-1zM19,26h1v1h-1zM20,26h1v1h-1zM22,26h1v1h-1zM27,26h1v1h-1zM29,26h1v1h-1zM30,26h1v1h-1zM32,26h1v1h-1zM33,26h1v1h-1zM34,26h1v1h-1zM36,26h1v1h-1zM38,26h1v1h-1zM2,27h1v1h-1zM4,27h1v1h-1zM5,27h1v1h-1zM7,27h1v1h-1zM9,27h1v1h-1zM10,27h1v1h-1zM16,27h1v1h-1zM22,27h1v1h-1zM24,27h1v1h-1zM25,27h1v1h-1zM26,27h1v1h-1zM27,27h1v1h-1zM28,27h1v1h-1zM31,27h1v1h-1zM35,27h1v1h-1zM37,27h1v1h-1zM2,28h1v1h-1zM5,28h1v1h-1zM6,28h1v1h-1zM7,28h1v1h-1zM8,28h1v1h-1zM9,28h1v1h-1zM10,28h1v1h-1zM11,28h1v1h-1zM15,28h1v1h-1zM16,28h1v1h-1zM17,28h1v1h-1zM19,28h1v1h-1zM23,28h1v1h-1zM26,28h1v1h-1zM29,28h1v1h-1zM32,28h1v1h-1zM35,28h1v1h-1zM36,28h1v1h-1zM38,28h1v1h-1zM2,29h1v1h-1zM6,29h1v1h-1zM9,29h1v1h-1zM11,29h1v1h-1zM14,29h1v1h-1zM17,29h1v1h-1zM23,29h1v1h-1zM24,29h1v1h-1zM25,29h1v1h-1zM26,29h1v1h-1zM28,29h1v1h-1zM29,29h1v1h-1zM32,29h1v1h-1zM34,29h1v1h-1zM35,29h1v1h-1zM38,29h1v1h-1zM2,30h1v1h-1zM4,30h1v1h-1zM5,30h1v1h-1zM7,30h1v1h-1zM8,30h1v1h-1zM12,30h1v1h-1zM15,30h1v1h-1zM17,30h1v1h-1zM18,30h1v1h-1zM19,30h1v1h-1zM20,30h1v1h-1zM21,30h1v1h-1zM22,30h1v1h-1zM27,30h1v1h-1zM29,30h1v1h-1zM30,30h1v1h-1zM31,30h1v1h-1zM32,30h1v1h-1zM33,30h1v1h-1zM34,30h1v1h-1zM36,30h1v1h-1zM38,30h1v1h-1zM10,31h1v1h-1zM13,31h1v1h-1zM14,31h1v1h-1zM16,31h1v1h-1zM21,31h1v1h-1zM24,31h1v1h-1zM25,31h1v1h-1zM26,31h1v1h-1zM28,31h1v1h-1zM30,31h1v1h-1zM34,31h1v1h-1zM35,31h1v1h-1zM37,31h1v1h-1zM2,32h1v1h-1zM3,32h1v1h-1zM4,32h1v1h-1zM5,32h1v1h-1zM6,32h1v1h-1zM7,32h1v1h-1zM8,32h1v1h-1zM12,32h1v1h-1zM14,32h1v1h-1zM15,32h1v1h-1zM17,32h1v1h-1zM20,32h1v1h-1zM23,32h1v1h-1zM26,32h1v1h-1zM27,32h1v1h-1zM28,32h1v1h-1zM30,32h1v1h-1zM32,32h1v1h-1zM34,32h1v1h-1zM38,32h1v1h-1zM2,33h1v1h-1zM8,33h1v1h-1zM10,33h1v1h-1zM11,33h1v1h-1zM14,33h1v1h-1zM16,33h1v1h-1zM17,33h1v1h-1zM20,33h1v1h-1zM23,33h1v1h-1zM24,33h1v1h-1zM25,33h1v1h-1zM26,33h1v1h-1zM28,33h1v1h-1zM29,33h1v1h-1zM30,33h1v1h-1zM34,33h1v1h-1zM35,33h1v1h-1zM38,33h1v1h-1zM2,34h1v1h-1zM4,34h1v1h-1zM5,34h1v1h-1zM6,34h1v1h-1zM8,34h1v1h-1zM15,34h1v1h-1zM18,34h1v1h-1zM19,34h1v1h-1zM20,34h1v1h-1zM22,34h1v1h-1zM27,34h1v1h-1zM29,34h1v1h-1zM30,34h1v1h-1zM31,34h1v1h-1zM32,34h1v1h-1zM33,34h1v1h-1zM34,34h1v1h-1zM36,34h1v1h-1zM37,34h1v1h-1zM38,34h1v1h-1zM2,35h1v1h-1zM4,35h1v1h-1zM5,35h1v1h-1zM6,35h1v1h-1zM8,35h1v1h-1zM10,35h1v1h-1zM13,35h1v1h-1zM14,35h1v1h-1zM16,35h1v1h-1zM21,35h1v1h-1zM23,35h1v1h-1zM24,35h1v1h-1zM25,35h1v1h-1zM26,35h1v1h-1zM28,35h1v1h-1zM29,35h1v1h-1zM32,35h1v1h-1zM33,35h1v1h-1zM34,35h1v1h-1zM35,35h1v1h-1zM2,36h1v1h-1zM4,36h1v1h-1zM5,36h1v1h-1zM6,36h1v1h-1zM8,36h1v1h-1zM12,36h1v1h-1zM14,36h1v1h-1zM17,36h1v1h-1zM18,36h1v1h-1zM23,36h1v1h-1zM26,36h1v1h-1zM29,36h1v1h-1zM31,36h1v1h-1zM37,36h1v1h-1zM38,36h1v1h-1zM2,37h1v1h-1zM8,37h1v1h-1zM10,37h1v1h-1zM12,37h1v1h-1zM17,37h1v1h-1zM18,37h1v1h-1zM20,37h1v1h-1zM21,37h1v1h-1zM23,37h1v1h-1zM30,37h1v1h-1zM32,37h1v1h-1zM33,37h1v1h-1zM34,37h1v1h-1zM35,37h1v1h-1zM38,37h1v1h-1zM2,38h1v1h-1zM3,38h1v1h-1zM4,38h1v1h-1zM5,38h1v1h-1zM6,38h1v1h-1zM7,38h1v1h-1zM8,38h1v1h-1zM15,38h1v1h-1zM17,38h1v1h-1zM18,38h1v1h-1zM19,38h1v1h-1zM20,38h1v1h-1zM22,38h1v1h-1zM27,38h1v1h-1zM29,38h1v1h-1zM32,38h1v1h-1zM36,38h1v1h-1zM37,38h1v1h-1zM38,38h1v1h-1z" fill="#0f172a"/>
              </svg>
              <div style="font-size: 10.5px; font-weight: 700; color: #1e293b; margin-top: 6px;">MB BANK • 0909888999</div>
            </div>
            <div style="font-size: 13px;">Thụ hưởng: <strong>CÔNG TY CỔ PHẦN ONEBS (MBBank)</strong></div>
            <div style="font-size: 14px; margin-top: 4px;">Số tiền: <strong id="qrPayAmount" style="color: #dc2626;">0 ₫</strong></div>
          </div>

          <div id="boxPayCard" style="display: none;">
            <div class="form-group">
              <label>Số thẻ Ngân hàng (Visa / MasterCard / Napas)</label>
              <input type="text" class="input" value="4221 •••• •••• 8899" />
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <div class="form-group">
                <label>Ngày hết hạn</label>
                <input type="text" class="input" value="12/28" />
              </div>
              <div class="form-group">
                <label>Mã bảo mật CVV</label>
                <input type="password" class="input" value="888" />
              </div>
            </div>
          </div>

          <div id="boxPayCash" style="display: none;">
            <div class="form-group">
              <label>Số tiền khách thanh toán (VNĐ)</label>
              <input type="number" id="cashGivenInput" class="input" />
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px;">
            <button class="btn btn-outline" onclick="closePaymentModal()">Hủy</button>
            <button class="btn btn-success" onclick="confirmPaymentSuccess()">✓ Xác nhận Thanh toán &amp; Nhận Sản phẩm</button>
          </div>
        </div>
      </div>
    `;

    const vaultModalHtml =
      activePage === 'orders'
        ? ''
        : `
      <div id="accountVaultModal" class="modal-overlay">
        <div class="account-vault-modal">
          <div class="app-workspace-header">
            <div>
              <h3 style="font-size: 18px; display: flex; align-items: center; gap: 8px;">
                📦 Kho Lưu Trữ Sản Phẩm Tài Khoản
              </h3>
              <div id="vaultUserMeta" style="font-size: 12px; color: #bae6fd;">
                Tài khoản OneBS • Đồng bộ PostgreSQL
              </div>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <a href="${p('/donhang')}" class="btn btn-warning" style="padding: 6px 12px; text-decoration: none; font-size: 12px;">↗ Mở trang Đơn hàng</a>
              <button class="btn btn-outline" style="padding: 6px 14px;" onclick="closeAccountVaultModal()">✕ Đóng</button>
            </div>
          </div>

          <div class="account-vault-body">
            <div id="vaultNoticeBanner" class="vault-notice" style="display: none;"></div>

            <div class="vault-toolbar">
              <div class="vault-stats-group">
                <span class="vault-stat-chip">📦 Đang lưu: <strong id="vaultTotalPackages">0</strong> gói</span>
                <span class="vault-stat-chip">👥 Tổng SL: <strong id="vaultTotalQty">0</strong></span>
                <span id="vaultDupBadge" class="vault-stat-chip dup" style="display: none;">⚠️ Có gói trùng lặp</span>
              </div>

              <div class="vault-controls-group">
                <input type="text" id="vaultSearchInput" class="input vault-search" placeholder="🔍 Tìm tên gói / License..." oninput="renderAccountVaultList()" />
                <select id="vaultStatusFilter" class="input vault-select" onchange="renderAccountVaultList()">
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="active">Đang kích hoạt</option>
                  <option value="paused">Tạm khóa</option>
                </select>
                <button type="button" id="btnDedupeVault" class="btn btn-warning" style="padding: 8px 12px; font-size: 12.5px; display: none;" onclick="dedupeVaultItems()">
                  🧹 Dọn gói trùng cũ
                </button>
              </div>
            </div>

            <form id="vaultEditPanel" class="vault-edit-panel" style="display: none;" onsubmit="saveVaultItemEdit(event)">
              <input type="hidden" id="editVaultItemKey" />
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <strong id="editVaultTitle" style="font-size: 14.5px; color: var(--onebs-blue);">✏️ Chỉnh sửa thông tin gói lưu trữ</strong>
                <button type="button" class="btn btn-outline" style="padding: 3px 10px; font-size: 12px;" onclick="closeVaultEditForm()">✕ Hủy sửa</button>
              </div>
              <div class="vault-edit-grid">
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Tên chi nhánh / Không gian triển khai</label>
                  <input type="text" id="editWorkspaceName" class="input" placeholder="VD: Quầy Thu ngân Chi nhánh Q1" required />
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Số lượng gói / Tài khoản</label>
                  <input type="number" id="editVaultQty" class="input" min="1" max="999" required />
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Trạng thái bản quyền</label>
                  <select id="editVaultStatus" class="input">
                    <option value="active">✔ Đang kích hoạt</option>
                    <option value="paused">⏸️ Tạm khóa / Bảo lưu</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Ghi chú sử dụng</label>
                  <input type="text" id="editVaultNote" class="input" placeholder="VD: Cài máy POS quầy 2, đã bàn giao..." />
                </div>
              </div>
              <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px;">
                <button type="button" class="btn btn-outline" onclick="closeVaultEditForm()">Hủy</button>
                <button type="submit" class="btn btn-success">💾 Lưu thay đổi</button>
              </div>
            </form>

            <div id="accountVaultList" class="vault-list"></div>
          </div>
        </div>
      </div>
    `;

    const footerAndModalsHtml = `
      <footer class="site-footer">
        <div class="footer-grid">
          <div>
            <h3 style="color: #ffffff; font-size: 18px; margin-bottom: 12px;">CÔNG TY CỔ PHẦN ONEBS</h3>
            <p style="font-size: 13.5px; margin-bottom: 8px;">
              <a class="footer-link" href="https://maps.google.com/?q=Số+2+Nguyễn+Hoàng,+Mỹ+Đình+2,+Nam+Từ+Liêm,+Hà+Nội" target="_blank" rel="noopener">
                📍 Trụ sở: Số 2 Nguyễn Hoàng, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội
              </a>
            </p>
            <p style="font-size: 13.5px; margin-bottom: 8px;">
              📞 Hotline:
              <a class="footer-link" href="${p('/lienhe?channel=PHONE')}">0912.381.828</a>
              /
              <a class="footer-link" href="${p('/lienhe?channel=PHONE')}">0982.300.211</a>
            </p>
            <p style="font-size: 13.5px; margin-bottom: 10px;">
              ✉️ Email: <a class="footer-link" href="${p('/lienhe?channel=EMAIL')}">Hongth@onebs.vn</a>
              | Website: <a class="footer-link" href="${p('/')}">https://onebs.vn</a>
            </p>
            <p style="font-size: 12.5px;">
              <a class="footer-link" href="${p('/gioithieu')}">• Giới thiệu về OneBS →</a>
              &nbsp;|&nbsp;
              <a class="footer-link" href="${p('/giohang')}">• Giỏ hàng &amp; Thanh toán →</a>
            </p>
          </div>
          <div>
            <h4 style="color: #ffffff; margin-bottom: 12px;">SẢN PHẨM CHỦ LỰC</h4>
            <p style="font-size: 13.5px; margin-bottom: 6px;"><a class="footer-link" href="${p('/sanpham?q=One.POS')}">• Hệ thống Bán lẻ tại quầy One.POS →</a></p>
            <p style="font-size: 13.5px; margin-bottom: 6px;"><a class="footer-link" href="${p('/sanpham?q=One.DMS')}">• Hệ thống Quản lý phân phối One.DMS →</a></p>
            <p style="font-size: 13.5px; margin-bottom: 6px;"><a class="footer-link" href="${p('/sanpham?q=One.CRM')}">• Hệ thống Chăm sóc khách hàng One.CRM →</a></p>
            <p style="font-size: 13.5px;"><a class="footer-link" href="${p('/sanpham?q=One.EAM')}">• Quản lý Tài sản Doanh nghiệp One.EAM →</a></p>
          </div>
          <div>
            <h4 style="color: #ffffff; margin-bottom: 12px;">DỊCH VỤ TƯ VẤN ERP</h4>
            <p style="font-size: 13.5px; margin-bottom: 6px;"><a class="footer-link" href="${p('/dichvu?detail=SVC_DX')}">• Tư vấn Chuyển đổi số toàn diện →</a></p>
            <p style="font-size: 13.5px; margin-bottom: 6px;"><a class="footer-link" href="${p('/dichvu?detail=SVC_SAP')}">• Triển khai SAP ERP &amp; Oracle EBS →</a></p>
            <p style="font-size: 13.5px; margin-bottom: 10px;"><a class="footer-link" href="${p('/dichvu?detail=ERP02')}">• Bảo trì &amp; Nâng cấp hệ thống CNTT →</a></p>
            <a href="${p('/lienhe?topic=ERP')}" class="btn btn-primary" style="padding: 7px 14px; font-size: 12.5px; text-decoration: none; display: inline-flex;">
              💬 Đăng ký Tư vấn &amp; Demo ngay
            </a>
          </div>
        </div>
      </footer>

      <div class="floating-contact-left">
        <button class="float-circle-btn float-mail" onclick="openContactModal('EMAIL')" title="Gửi Email &amp; Yêu cầu Tư vấn" aria-label="Gửi Email &amp; Tư vấn">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
          </svg>
        </button>
        <button class="float-circle-btn float-zalo" onclick="openContactModal('ZALO')" title="Chat Zalo Tư vấn OneBS" aria-label="Chat Zalo Tư vấn OneBS">
          <svg width="23" height="23" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 4C9.1 4 3.5 8.8 3.5 14.8c0 3.3 1.7 6.3 4.5 8.3-.3 1.6-1 3.1-1.9 4.2-.2.3 0 .7.4.6 2.1-.4 4.2-1.2 5.9-2.2 1.1.3 2.4.5 3.6.5 6.9 0 12.5-4.8 12.5-10.8S22.9 4 16 4Z" fill="#ffffff"/>
            <text x="16" y="18.2" text-anchor="middle" fill="#0068ff" font-family="Segoe UI, Arial, sans-serif" font-size="8.6" font-weight="800" letter-spacing="-0.2">Zalo</text>
          </svg>
        </button>
        <button class="float-circle-btn float-phone" onclick="openContactModal('PHONE')" title="Gọi Hotline 0912.381.828 / 0982.300.211" aria-label="Gọi Hotline">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z"/>
          </svg>
        </button>
      </div>

      <button class="scroll-top-btn" onclick="window.scrollTo({top:0, behavior:'smooth'})" title="Lên đầu trang" aria-label="Lên đầu trang">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m18 15-6-6-6 6"/>
        </svg>
      </button>

      <div id="onebsToast" class="onebs-toast" aria-live="polite"></div>

      <div id="authModal" class="modal-overlay">
        <div class="modal-box">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
            <h3 style="font-size: 19px; color: var(--text-dark);">🔐 Tài khoản OneBS</h3>
            <button class="btn btn-outline" style="padding: 4px 10px;" onclick="closeAuthModal()">✕</button>
          </div>

          <div id="authGateWarning" style="display: none; background: #fffbeb; border: 1px solid #fde68a; color: #b45309; padding: 10px 12px; border-radius: 9px; font-size: 13px; font-weight: 600; margin-bottom: 14px;"></div>

          <div class="auth-tabs">
            <button type="button" class="auth-tab-btn active" id="tabBtnLogin" onclick="switchAuthTab('LOGIN')">🔐 Đăng nhập</button>
            <button type="button" class="auth-tab-btn" id="tabBtnRegister" onclick="switchAuthTab('REGISTER')">📝 Đăng ký mới</button>
          </div>

          <div id="authErrorBox" style="display: none; background: #fef2f2; color: #dc2626; padding: 10px; border-radius: 8px; font-size: 13px; margin-bottom: 12px;"></div>

          <form id="formLoginSection" onsubmit="submitLogin(event)" novalidate>
            <div class="form-group">
              <label>Tên đăng nhập / Email / Số điện thoại *</label>
              <input type="text" id="loginUsername" class="input" placeholder="Nhập username, email hoặc SĐT" />
            </div>

            <div class="form-group">
              <label>Mật khẩu *</label>
              <div class="app-pass-wrap">
                <input type="password" id="loginPassword" class="input" placeholder="Nhập mật khẩu" />
                <button type="button" class="app-pass-toggle" onclick="togglePasswordInput('loginPassword', this)" title="Hiện / ẩn mật khẩu">👁️</button>
              </div>
            </div>

            <div style="margin-bottom: 14px;">
              <button type="button" class="btn btn-outline role-quick-btn role-customer" style="width: 100%; flex-direction: row; justify-content: space-between; padding: 8px 12px;" onclick="fillQuickAccount('thungan01','OnePos@2025')">
                <span>⚡ Điền nhanh Tài khoản Khách hàng mẫu</span>
                <strong>thungan01</strong>
              </button>
            </div>

            <button type="submit" class="btn btn-primary" style="width: 100%; padding: 12px; font-size: 14.5px;">
              🔐 Đăng nhập Hệ thống OneBS
            </button>
          </form>

          <form id="formRegisterSection" style="display: none;" onsubmit="submitRegister(event)" novalidate>
            <div class="form-group">
              <label>Họ và tên / Tên doanh nghiệp *</label>
              <input type="text" id="regFullName" class="input" placeholder="VD: Công ty TNHH Minh Phát" />
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <div class="form-group">
                <label>Tên đăng nhập *</label>
                <input type="text" id="regUsername" class="input" placeholder="VD: minhphat2026" />
              </div>
              <div class="form-group">
                <label>Số điện thoại *</label>
                <input type="text" id="regPhone" class="input" placeholder="VD: 0912381828" />
              </div>
            </div>

            <div class="form-group">
              <label>Địa chỉ Email *</label>
              <input type="email" id="regEmail" class="input" placeholder="VD: contact@minhphat.vn" />
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <div class="form-group">
                <label>Mật khẩu (&gt;= 6 ký tự) *</label>
                <div class="app-pass-wrap">
                  <input type="password" id="regPassword" class="input" placeholder="Nhập mật khẩu" />
                  <button type="button" class="app-pass-toggle" onclick="togglePasswordInput('regPassword', this)" title="Hiện / ẩn mật khẩu">👁️</button>
                </div>
              </div>
              <div class="form-group">
                <label>Nhập lại mật khẩu *</label>
                <div class="app-pass-wrap">
                  <input type="password" id="regConfirmPassword" class="input" placeholder="Xác nhận mật khẩu" />
                  <button type="button" class="app-pass-toggle" onclick="togglePasswordInput('regConfirmPassword', this)" title="Hiện / ẩn mật khẩu">👁️</button>
                </div>
              </div>
            </div>

            <button type="submit" class="btn btn-success" style="width: 100%; padding: 12px; font-size: 14.5px; margin-top: 4px;">
              📝 Hoàn tất Đăng ký &amp; Mua hàng ngay
            </button>
          </form>
        </div>
      </div>

      ${paymentModalHtml}
      ${vaultModalHtml}

      <div id="contactSupportModal" class="modal-overlay">
        <div class="modal-box" style="max-width: 540px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <h3 style="font-size: 19px; color: var(--text-dark);">💬 Liên hệ &amp; Tư vấn Nhanh OneBS</h3>
            <button class="btn btn-outline" style="padding: 4px 10px;" onclick="closeContactModal()">✕</button>
          </div>

          <div class="contact-channel-grid">
            <div class="contact-channel-card" id="channelCardEMAIL">
              <div style="font-weight: 800; font-size: 13px; color: var(--onebs-blue);">✉️ Email Hỗ trợ</div>
              <div style="font-size: 12.5px; margin: 4px 0;">Hongth@onebs.vn</div>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <a class="btn btn-outline" style="padding: 4px 8px; font-size: 11px; text-decoration: none;" href="mailto:Hongth@onebs.vn">Mở Mail</a>
                <button type="button" class="btn btn-outline" style="padding: 4px 8px; font-size: 11px;" onclick="copySupportInfo('Hongth@onebs.vn', 'Email')">Copy</button>
              </div>
            </div>

            <div class="contact-channel-card" id="channelCardZALO">
              <div style="font-weight: 800; font-size: 13px; color: #0284c7;">💬 Zalo OA / Kỹ thuật</div>
              <div style="font-size: 12.5px; margin: 4px 0;">0912.381.828 (24/7)</div>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <a class="btn btn-primary" style="padding: 4px 8px; font-size: 11px; text-decoration: none;" href="https://zalo.me/0912381828" target="_blank" rel="noopener">Mở Zalo</a>
                <button type="button" class="btn btn-outline" style="padding: 4px 8px; font-size: 11px;" onclick="copySupportInfo('0912381828', 'Số Zalo')">Copy</button>
              </div>
            </div>

            <div class="contact-channel-card" id="channelCardPHONE">
              <div style="font-weight: 800; font-size: 13px; color: #22c55e;">📞 Hotline Trực tiếp</div>
              <div style="font-size: 12.5px; margin: 4px 0;">0912.381.828 / 0982.300.211</div>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <a class="btn btn-success" style="padding: 4px 8px; font-size: 11px; text-decoration: none;" href="tel:0912381828">Gọi ngay</a>
                <button type="button" class="btn btn-outline" style="padding: 4px 8px; font-size: 11px;" onclick="copySupportInfo('0912381828', 'Hotline')">Copy</button>
              </div>
            </div>
          </div>

          <div id="contactSuccessBanner" class="vault-notice" style="display: none; margin-top: 12px;"></div>

          <form onsubmit="submitContactRequest(event)" style="margin-top: 14px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <div class="form-group">
                <label>Họ tên / Doanh nghiệp *</label>
                <input type="text" id="contactNameInput" class="input" placeholder="Nhập họ tên..." required />
              </div>
              <div class="form-group">
                <label>Số điện thoại / Email *</label>
                <input type="text" id="contactPhoneEmailInput" class="input" placeholder="VD: 0912... hoặc email" required />
              </div>
            </div>
            <div class="form-group">
              <label>Sản phẩm / Dịch vụ cần tư vấn</label>
              <select id="contactTopicSelect" class="input">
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
              <label>Nội dung yêu cầu</label>
              <textarea id="contactMsgInput" class="input" rows="2" placeholder="Nhập nhu cầu triển khai, báo giá hoặc hỗ trợ..."></textarea>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 8px; align-items: center;">
              <a href="${p('/lienhe')}" class="footer-link" style="color: var(--onebs-blue); font-size: 12.5px; margin-right: auto;">↗ Trang Liên hệ đầy đủ</a>
              <button type="button" class="btn btn-outline" onclick="closeContactModal()">Đóng</button>
              <button type="submit" class="btn btn-primary">📨 Gửi Yêu cầu Tư vấn ngay</button>
            </div>
          </form>
        </div>
      </div>

      <div id="serviceDetailModal" class="modal-overlay" onclick="if (event.target === this) closeServiceDetailModal()">
        <div class="detail-modal-box">
          <div class="detail-modal-header">
            <div>
              <span id="detailModalBadge" class="detail-badge">💼 Dịch vụ OneBS</span>
              <h3 id="detailModalTitle" style="font-size: 20px; color: var(--text-dark); margin-top: 6px;">Chi tiết Giải pháp OneBS</h3>
            </div>
            <button class="btn btn-outline" style="padding: 5px 12px;" onclick="closeServiceDetailModal()">✕</button>
          </div>

          <div id="detailModalBody" class="detail-modal-body"></div>

          <div class="detail-modal-footer">
            <button type="button" class="btn btn-outline" onclick="closeServiceDetailModal()">Đóng</button>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" id="detailBtnConsult" class="btn btn-outline" style="border-color: var(--onebs-blue); color: var(--onebs-blue);">
                💬 Tư vấn &amp; Demo
              </button>
              <button type="button" id="detailBtnCatalog" class="btn btn-outline">
                🔎 Xem trong Bảng giá
              </button>
              <button type="button" id="detailBtnOrder" class="btn btn-success">
                🛒 Đặt mua Gói này
              </button>
            </div>
          </div>
        </div>
      </div>

      <div id="serviceAppModal" class="modal-overlay">
        <div class="app-workspace-modal">
          <div class="app-workspace-header">
            <div>
              <h3 id="appWorkspaceTitle" style="font-size: 18px;">🚀 Đang chạy Ứng dụng Dịch vụ OneBS</h3>
              <div id="appWorkspaceLicense" style="font-size: 12px; color: #bae6fd;">Bản quyền đã kích hoạt</div>
            </div>
            <button class="btn btn-outline" style="padding: 6px 14px;" onclick="closeServiceAppModal()">✕ Đóng Ứng dụng</button>
          </div>
          <div id="appWorkspaceBody" class="app-workspace-body"></div>
        </div>
      </div>
    `;

    if (document.currentScript && document.currentScript.parentNode) {
      document.currentScript.insertAdjacentHTML('afterend', footerAndModalsHtml);
    } else if (document.body) {
      document.body.insertAdjacentHTML('beforeend', footerAndModalsHtml);
    }
    window.rewriteLinksForFileProtocol(document);
  };

  // Tự động nạp Widget Chatbot Hỗ trợ OneBS trên mọi trang
  function ensureOnebsChatbotAssets() {
    if (document.body?.dataset?.page === 'chatbot') return;
    if (!document.querySelector('link[href*="chatbot.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'chatbot.css';
      document.head.appendChild(link);
    }
    if (!document.querySelector('script[src*="chatbot.js"]')) {
      const script = document.createElement('script');
      script.src = 'chatbot.js';
      script.defer = true;
      document.body.appendChild(script);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureOnebsChatbotAssets);
  } else {
    ensureOnebsChatbotAssets();
  }
})();
