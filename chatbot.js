/**
 * ==========================================================================
 * FILE: chatbot.js
 * Chatbot Hỗ trợ & Tư vấn Tự động nội bộ OneBS (100% tự vận hành, không cần API ngoài)
 * Hỗ trợ đồng thời:
 *   1. Toàn màn hình tại chatbot.html (/chatbot)
 *   2. Cửa sổ Chatbot nổi (Floating Widget) trên tất cả các trang OneBS
 * ==========================================================================
 */

(function () {
  if (window.__ONEBS_CHATBOT_LOADED__) return;
  window.__ONEBS_CHATBOT_LOADED__ = true;

  const STORAGE_KEYS = {
    SESSIONS: 'ONEBS_CHATBOT_SESSIONS_V1',
    ACTIVE_ID: 'ONEBS_CHATBOT_ACTIVE_ID_V1',
    THEME: 'OneBS_THEME'
  };

  const QUICK_TOPICS = [
    { label: '💰 Bảng giá', prompt: 'Xem toàn bộ bảng giá OneBS' },
    { label: '🛒 One.POS', prompt: 'Chi tiết phần mềm One.POS' },
    { label: '🌐 One.DMS', prompt: 'Chi tiết phần mềm One.DMS' },
    { label: '👑 One.CRM', prompt: 'Chi tiết phần mềm One.CRM' },
    { label: '🎁 Mã ưu đãi', prompt: 'Mã giảm giá OneBS hiện có' },
    { label: '💳 VietQR', prompt: 'Hướng dẫn thanh toán VietQR' },
    { label: '📦 Tra cứu đơn', prompt: 'Kiểm tra đơn hàng của tôi' },
    { label: '📅 Đặt lịch Demo', prompt: 'Đặt lịch Demo miễn phí' }
  ];

  const STARTER_CARDS = [
    {
      tag: '💰 Bảng giá & Ưu đãi',
      text: 'Xem toàn bộ bảng giá OneBS và mã giảm giá ONEBS10 / VIP500'
    },
    {
      tag: '📊 So sánh giải pháp',
      text: 'So sánh One.POS, One.DMS và One.CRM — cửa hàng bán lẻ nên chọn gói nào?'
    },
    {
      tag: '🧮 Tính báo giá nhanh',
      text: 'Tính giá 2 gói One.POS và 1 gói One.CRM áp mã ONEBS10'
    },
    {
      tag: '📦 Tra cứu & Hỗ trợ',
      text: 'Kiểm tra đơn hàng của tôi và hướng dẫn thanh toán VietQR'
    }
  ];

  const CHAT_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/>
    </svg>
  `;

  // Dữ liệu dự phòng khi chạy offline không bật server Node.js
  const LOCAL_PRODUCTS = [
    { id: 'PKG01', name: 'Phần mềm Bán lẻ tại quầy One.POS (Gói Pro 12 Tháng)', price: 3600000, stock: 100 },
    { id: 'PKG02', name: 'Hệ thống Quản lý Kênh phân phối One.DMS (Cloud)', price: 8500000, stock: 100 },
    { id: 'PKG03', name: 'Hệ thống Quản lý & Chăm sóc Khách hàng One.CRM', price: 4800000, stock: 100 },
    { id: 'PKG04', name: 'Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM', price: 9200000, stock: 100 },
    { id: 'PKG05', name: 'Hệ thống Thương mại Điện tử Đa kênh One.Ecommerce', price: 6500000, stock: 100 },
    { id: 'HW01', name: 'Trọn bộ Máy POS Cảm ứng 2 Màn hình + Phần mềm One.POS', price: 7900000, stock: 50 },
    { id: 'ERP01', name: 'Dịch vụ Tư vấn Chuyển đổi số & Triển khai SAP / Oracle ERP', price: 15000000, stock: 50 },
    { id: 'ERP02', name: 'Dịch vụ Kiểm tra, Đánh giá & Bảo trì Vận hành Hệ thống ERP', price: 9500000, stock: 50 }
  ];

  function apiUrl(path) {
    if (typeof window.onebsApiUrl === 'function') return window.onebsApiUrl(path);
    if (window.location.protocol === 'file:') return `http://localhost:3000${path}`;
    return path;
  }

  function pageUrl(path) {
    if (typeof window.onebsPageUrl === 'function') return window.onebsPageUrl(path);
    if (window.location.protocol === 'file:') {
      const slug = String(path || '/').replace(/^\/+|\/+$/g, '') || 'index';
      return `${slug}.html`;
    }
    return path;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatVnd(n) {
    return Number(n || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function genId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function getLoggedInOnebsUser() {
    const keys = ['OneBS_SESSION_CUSTOMER_V3', 'OneBS_SESSION_STAFF_V3', 'OneBS_SESSION_ADMIN_V3'];
    for (const k of keys) {
      const u = readJson(k, null);
      if (u && (u.id || u.username)) return u;
    }
    return null;
  }

  function showToast(msg) {
    if (typeof window.showOnebsToast === 'function') {
      window.showOnebsToast(msg);
      return;
    }
    let el = document.getElementById('cbFallbackToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cbFallbackToast';
      el.style.cssText =
        'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#041e42;color:#fff;padding:9px 16px;border-radius:10px;font-size:13px;font-weight:600;z-index:12000;box-shadow:0 10px 25px rgba(0,0,0,0.28);transition:opacity .2s;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el.__t);
    el.__t = setTimeout(() => {
      el.style.opacity = '0';
    }, 2600);
  }

  // =========================================================================
  // SAFE MARKDOWN RENDERER
  // =========================================================================
  function renderMarkdown(rawText) {
    const src = String(rawText || '').replace(/\r\n/g, '\n');
    if (!src.trim()) return '';

    const formatInline = (line) => {
      let s = escapeHtml(line);
      s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
      return s;
    };

    const lines = src.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i++;
        continue;
      }

      const head = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (head) {
        const lv = Math.max(3, head[1].length);
        out.push(`<h${lv}>${formatInline(head[2])}</h${lv}>`);
        i++;
        continue;
      }

      if (
        trimmed.includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
      ) {
        const parseRow = (r) =>
          r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const headers = parseRow(lines[i]);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows
          .map((r) => `<tr>${headers.map((_, idx) => `<td>${formatInline(r[idx] || '')}</td>`).join('')}</tr>`)
          .join('')}</tbody>`;
        out.push(`<div class="cb-table-wrap"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      if (trimmed.startsWith('>')) {
        const q = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          q.push(formatInline(lines[i].trim().replace(/^>\s?/, '')));
          i++;
        }
        out.push(`<blockquote>${q.join('<br/>')}</blockquote>`);
        continue;
      }

      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      const p = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4})\s+/.test(lines[i].trim()) &&
        !/^[-*+]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith('>')
      ) {
        p.push(formatInline(lines[i]));
        i++;
      }
      out.push(`<p>${p.join('<br/>')}</p>`);
    }

    return out.join('');
  }

  // =========================================================================
  // OFFLINE FALLBACK ENGINE (KHI MỞ TĨNH KHÔNG CHẠY SERVER NODE.JS)
  // =========================================================================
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

  function generateOfflineReply(rawMessage) {
    const norm = normalizeVi(rawMessage);
    if (/(bang gia|bao gia|san pham|gia ca)/.test(norm)) {
      const rows = LOCAL_PRODUCTS.map((p) => `| \`${p.id}\` | **${p.name}** | ${formatVnd(p.price)} |`).join('\n');
      return {
        reply: `### 💰 Bảng giá Hệ sinh thái OneBS\n\n| Mã | Sản phẩm | Giá niêm yết |\n| :--- | :--- | ---: |\n${rows}\n\n> 🎁 Áp mã **\`ONEBS10\`** (giảm 10%) hoặc **\`VIP500\`** (giảm 500.000 ₫) tại trang Giỏ hàng.`,
        actions: [
          { label: '🛒 Trang Sản phẩm', type: 'navigate', url: '/sanpham' },
          { label: '🧾 Mở Giỏ hàng', type: 'navigate', url: '/giohang' }
        ],
        suggestions: ['Mã giảm giá OneBS', 'Hướng dẫn thanh toán VietQR', 'Liên hệ Hotline OneBS']
      };
    }

    if (/(one\.?pos|pkg01|ban le|thu ngan)/.test(norm)) {
      return {
        reply: '### 💡 Phần mềm Bán lẻ One.POS (`PKG01`)\n- **Giá:** **3.600.000 ₫ / năm**\n- Quản lý thu ngân, in hóa đơn, quét mã vạch, thanh toán VietQR & tồn kho đa chi nhánh.',
        actions: [
          { label: '🔍 Xem chi tiết One.POS', type: 'detail', productId: 'PKG01' },
          { label: '🛒 Đặt mua ngay', type: 'order', productId: 'PKG01' }
        ],
        suggestions: ['Xem toàn bộ bảng giá OneBS', 'Mã giảm giá OneBS', 'Hướng dẫn thanh toán VietQR']
      };
    }

    if (/(khuyen mai|giam gia|onebs10|vip500|voucher)/.test(norm)) {
      return {
        reply: '### 🎁 Mã ưu đãi OneBS\n- **`ONEBS10`**: Giảm **10%** tổng đơn hàng.\n- **`VIP500`**: Giảm thẳng **500.000 ₫**.',
        actions: [{ label: '🧾 Mở Giỏ hàng áp mã', type: 'navigate', url: '/giohang' }],
        suggestions: ['Xem toàn bộ bảng giá OneBS', 'Hướng dẫn thanh toán VietQR']
      };
    }

    if (/(thanh toan|vietqr|chuyen khoan|ngan hang)/.test(norm)) {
      return {
        reply: '### 💳 Thanh toán OneBS\nHỗ trợ **VietQR (MB Bank — STK `0909888999`)**, **Thẻ Ngân hàng** và **Tiền mặt**. Áp dụng Thuế GTGT (**VAT 8%**) và hỗ trợ xuất hóa đơn điện tử đầy đủ.',
        actions: [{ label: '🧾 Mở Giỏ hàng & Thanh toán', type: 'navigate', url: '/giohang' }],
        suggestions: ['Mã giảm giá OneBS', 'Liên hệ Hotline OneBS']
      };
    }

    if (/(lien he|hotline|zalo|email|demo)/.test(norm)) {
      return {
        reply: '### 📞 Liên hệ OneBS 24/7\n- **Hotline / Zalo OA:** `0912.381.828` / `0982.300.211`\n- **Email:** `Hongth@onebs.vn`\n- **Trụ sở:** Số 2 Nguyễn Hoàng, Mỹ Đình 2, Nam Từ Liêm, Hà Nội.',
        actions: [
          { label: '💬 Mở Form Liên hệ', type: 'contact', channel: 'ZALO', topic: 'Tư vấn Giải pháp OneBS' },
          { label: '📄 Trang Liên hệ', type: 'navigate', url: '/lienhe' }
        ],
        suggestions: ['Xem toàn bộ bảng giá OneBS', 'Giới thiệu về công ty OneBS']
      };
    }

    return {
      reply: 'Xin chào! 👋 Tôi là **Chatbot Tư vấn Tự động OneBS**. Bạn có thể hỏi về **Bảng giá**, **One.POS / One.DMS / One.CRM / One.EAM / ERP**, **Mã giảm giá (`ONEBS10`, `VIP500`)**, **Thanh toán VietQR** hoặc **Liên hệ đặt lịch Demo**.',
      actions: [
        { label: '💰 Xem Bảng giá', type: 'prompt', text: 'Xem toàn bộ bảng giá OneBS' },
        { label: '🛒 Trang Sản phẩm', type: 'navigate', url: '/sanpham' }
      ],
      suggestions: ['Xem toàn bộ bảng giá OneBS', 'Mã giảm giá OneBS', 'Hướng dẫn thanh toán VietQR', 'Liên hệ Hotline OneBS']
    };
  }

  // =========================================================================
  // STATE
  // =========================================================================
  const state = {
    isStudio: false,
    drawerOpen: false,
    isBusy: false,
    searchQuery: '',
    sessions: readJson(STORAGE_KEYS.SESSIONS, []),
    activeSessionId: localStorage.getItem(STORAGE_KEYS.ACTIVE_ID) || '',
    speechRecognition: null,
    isRecording: false
  };

  function createSession() {
    return {
      id: genId('cb'),
      title: 'Hội thoại mới',
      updatedAt: Date.now(),
      messages: []
    };
  }

  function ensureActiveSession() {
    if (!Array.isArray(state.sessions)) state.sessions = [];
    let current = state.sessions.find((s) => s.id === state.activeSessionId);
    if (!current) {
      current = state.sessions[0] || createSession();
      if (!state.sessions.includes(current)) state.sessions.unshift(current);
      state.activeSessionId = current.id;
      persistSessions();
    }
    return current;
  }

  function persistSessions() {
    try {
      const compact = state.sessions.slice(0, 25).map((s) => ({
        id: s.id,
        title: s.title,
        updatedAt: s.updatedAt,
        messages: (s.messages || []).slice(-60)
      }));
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(compact));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, state.activeSessionId);
    } catch {}
  }

  // =========================================================================
  // BUILD UI (STUDIO & FLOATING WIDGET)
  // =========================================================================
  function buildComposerHtml() {
    return `
      <div class="cb-composer-dock">
        <div class="cb-composer-box">
          <button type="button" class="cb-icon-btn" id="cbMicBtn" title="Nhập bằng giọng nói (Tiếng Việt)">🎙️</button>
          <textarea id="cbInput" class="cb-textarea" rows="1" placeholder="Nhập câu hỏi về bảng giá, One.POS, mã giảm giá, tra cứu đơn hàng..."></textarea>
          <button type="button" class="cb-send-btn" id="cbSendBtn" title="Gửi tin nhắn">Gửi ➤</button>
        </div>
      </div>
    `;
  }

  function mountStudioUI(root) {
    state.isStudio = true;
    document.body.classList.add('cb-page-body');

    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const topicsHtml = QUICK_TOPICS.map(
      (t) => `<button type="button" class="cb-topic-pill" data-send-prompt="${escapeHtml(t.prompt)}">${t.label}</button>`
    ).join('');

    root.innerHTML = `
      <div class="cb-studio-shell">
        <aside class="cb-sidebar" id="cbSidebar">
          <div class="cb-sidebar-top">
            <div class="cb-brand-row">
              <a href="${pageUrl('/')}" class="cb-brand-link" title="Quay về OneBS">
                <span class="cb-brand-logo">💬</span>
                <div>
                  <div class="cb-brand-title">Chatbot OneBS</div>
                  <div class="cb-brand-sub">Tư vấn &amp; Hỗ trợ 24/7</div>
                </div>
              </a>
              <button type="button" class="cb-btn cb-mobile-menu-btn" id="cbCloseSidebar" style="padding:4px 8px;">✕</button>
            </div>
            <button type="button" class="cb-new-btn" id="cbNewChatBtn">＋ Cuộc trò chuyện mới</button>
            <input type="text" id="cbSearchInput" class="cb-search-input" placeholder="🔍 Tìm lịch sử trò chuyện..." />
          </div>

          <div class="cb-sidebar-section-label">Chủ đề hỏi nhanh</div>
          <div class="cb-quick-topics" id="cbQuickTopics">${topicsHtml}</div>

          <div class="cb-sidebar-section-label">Lịch sử hội thoại</div>
          <div class="cb-session-list" id="cbSessionList"></div>

          <div class="cb-sidebar-footer">
            <a href="${pageUrl('/')}" class="cb-back-link">← Về Trang chủ OneBS</a>
          </div>
        </aside>

        <main class="cb-main">
          <header class="cb-topbar">
            <div class="cb-topbar-left">
              <button type="button" class="cb-btn cb-mobile-menu-btn" id="cbOpenSidebar" style="padding:6px 10px;">☰</button>
              <strong style="font-size:15px;">💬 Trợ lý Chatbot OneBS</strong>
              <span class="cb-status-pill"><span class="cb-online-dot"></span> Trực tuyến 24/7</span>
            </div>
            <div class="cb-topbar-right">
              <button type="button" class="cb-btn" id="cbExportBtn" title="Tải lịch sử chat (.md)">⬇️ Xuất .md</button>
              <button type="button" class="cb-btn" id="cbThemeBtn" title="Chuyển chế độ Sáng / Tối">${savedTheme === 'dark' ? '☀️' : '🌙'}</button>
            </div>
          </header>

          <div class="cb-messages-wrap" id="cbMessagesWrap">
            <div class="cb-messages-inner" id="cbMessagesInner"></div>
          </div>

          ${buildComposerHtml()}
        </main>
      </div>
    `;

    bindCommonEvents();
    bindStudioEvents();
    renderSessionList();
    renderMessages();
  }

  function mountFloatingWidgetUI() {
    state.isStudio = false;
    if (document.getElementById('cbFabWrap')) return;

    const fabWrap = document.createElement('div');
    fabWrap.id = 'cbFabWrap';
    fabWrap.className = 'cb-fab-wrap';
    fabWrap.innerHTML = `
      <button type="button" class="cb-fab" id="cbFabBtn" title="Mở Chatbot Tư vấn OneBS 24/7" aria-label="Mở Chatbot OneBS">
        <span class="cb-fab-icon">${CHAT_SVG}</span>
        <span class="cb-fab-label">Chatbot OneBS</span>
        <span class="cb-fab-dot"></span>
      </button>
    `;

    const drawer = document.createElement('section');
    drawer.id = 'cbDrawer';
    drawer.className = 'cb-drawer';
    drawer.setAttribute('aria-label', 'Chatbot Hỗ trợ OneBS');
    drawer.innerHTML = `
      <div class="cb-drawer-header">
        <div class="cb-drawer-brand">
          <span class="cb-bot-badge">💬</span>
          <div>
            <div class="cb-drawer-title">Trợ lý Chatbot OneBS</div>
            <div class="cb-drawer-sub"><span class="cb-online-dot"></span> Sẵn sàng hỗ trợ 24/7</div>
          </div>
        </div>
        <div class="cb-drawer-actions">
          <button type="button" class="cb-hdr-btn" id="cbWidgetNewBtn" title="Cuộc trò chuyện mới">＋</button>
          <a href="${pageUrl('/chatbot')}" class="cb-hdr-btn" title="Mở toàn màn hình Chatbot">⛶</a>
          <button type="button" class="cb-hdr-btn" id="cbWidgetCloseBtn" title="Thu gọn">✕</button>
        </div>
      </div>

      <div class="cb-messages-wrap" id="cbMessagesWrap">
        <div class="cb-messages-inner" id="cbMessagesInner"></div>
      </div>

      ${buildComposerHtml()}
    `;

    document.body.appendChild(fabWrap);
    document.body.appendChild(drawer);

    document.getElementById('cbFabBtn').addEventListener('click', () => toggleDrawer());
    document.getElementById('cbWidgetCloseBtn').addEventListener('click', () => toggleDrawer(false));
    document.getElementById('cbWidgetNewBtn').addEventListener('click', startNewChat);

    bindCommonEvents();
    renderMessages();
  }

  function toggleDrawer(force) {
    const drawer = document.getElementById('cbDrawer');
    const fabWrap = document.getElementById('cbFabWrap');
    if (!drawer) return;
    state.drawerOpen = typeof force === 'boolean' ? force : !state.drawerOpen;
    drawer.classList.toggle('open', state.drawerOpen);
    if (fabWrap) fabWrap.style.display = state.drawerOpen ? 'none' : 'flex';
    if (state.drawerOpen) {
      scrollToBottom(true);
      setTimeout(() => document.getElementById('cbInput')?.focus(), 100);
    }
  }

  // =========================================================================
  // EVENTS
  // =========================================================================
  function bindStudioEvents() {
    document.getElementById('cbNewChatBtn')?.addEventListener('click', startNewChat);
    document.getElementById('cbSearchInput')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      renderSessionList();
    });
    const sidebar = document.getElementById('cbSidebar');
    document.getElementById('cbOpenSidebar')?.addEventListener('click', () => sidebar?.classList.add('open'));
    document.getElementById('cbCloseSidebar')?.addEventListener('click', () => sidebar?.classList.remove('open'));
    document.getElementById('cbExportBtn')?.addEventListener('click', exportChatMarkdown);
    document.getElementById('cbThemeBtn')?.addEventListener('click', () => {
      const html = document.documentElement;
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      localStorage.setItem(STORAGE_KEYS.THEME, next);
      const btn = document.getElementById('cbThemeBtn');
      if (btn) btn.textContent = next === 'dark' ? '☀️' : '🌙';
    });
    document.getElementById('cbQuickTopics')?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-send-prompt]');
      if (!pill) return;
      sidebar?.classList.remove('open');
      sendMessage(pill.getAttribute('data-send-prompt'));
    });
  }

  function bindCommonEvents() {
    const input = document.getElementById('cbInput');
    const sendBtn = document.getElementById('cbSendBtn');
    const micBtn = document.getElementById('cbMicBtn');

    if (input) {
      input.addEventListener('input', () => autoResize(input));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSendFromInput();
        }
      });
    }

    sendBtn?.addEventListener('click', handleSendFromInput);

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec && micBtn) {
      micBtn.style.display = 'none';
    } else if (micBtn) {
      micBtn.addEventListener('click', toggleVoiceInput);
    }

    document.getElementById('cbMessagesInner')?.addEventListener('click', (e) => {
      const promptEl = e.target.closest('[data-send-prompt]');
      if (promptEl) {
        sendMessage(promptEl.getAttribute('data-send-prompt'));
        return;
      }

      const actionEl = e.target.closest('[data-cb-action]');
      if (actionEl) {
        handleBotAction(actionEl);
      }
    });
  }

  function handleBotAction(el) {
    const type = el.getAttribute('data-cb-action');
    if (type === 'prompt') {
      sendMessage(el.getAttribute('data-text') || '');
      return;
    }
    if (type === 'navigate') {
      const url = el.getAttribute('data-url') || '/';
      window.location.href = pageUrl(url);
      return;
    }
    if (type === 'detail') {
      const pid = el.getAttribute('data-product-id');
      if (typeof window.openServiceDetail === 'function') {
        toggleDrawer(false);
        window.openServiceDetail(pid);
      } else {
        window.location.href = pageUrl(`/sanpham?detail=${encodeURIComponent(pid || '')}`);
      }
      return;
    }
    if (type === 'order') {
      const pid = el.getAttribute('data-product-id');
      if (typeof window.quickOrderProduct === 'function') {
        toggleDrawer(false);
        window.quickOrderProduct(pid);
      } else {
        window.location.href = pageUrl(`/sanpham?detail=${encodeURIComponent(pid || '')}`);
      }
      return;
    }
    if (type === 'contact') {
      const channel = el.getAttribute('data-channel') || 'ZALO';
      const topic = el.getAttribute('data-topic') || '';
      if (typeof window.openContactModal === 'function') {
        toggleDrawer(false);
        window.openContactModal(channel, topic);
      } else {
        window.location.href = pageUrl(`/lienhe?channel=${encodeURIComponent(channel)}`);
      }
      return;
    }
    if (type === 'auth') {
      if (typeof window.openAuthModal === 'function') {
        toggleDrawer(false);
        window.openAuthModal('LOGIN');
      } else {
        window.location.href = pageUrl('/');
      }
    }
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(130, Math.max(24, el.scrollHeight)) + 'px';
  }

  function toggleVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micBtn = document.getElementById('cbMicBtn');
    if (!SpeechRec) return;
    if (state.isRecording && state.speechRecognition) {
      state.speechRecognition.stop();
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'vi-VN';
    rec.interimResults = false;
    state.speechRecognition = rec;
    state.isRecording = true;
    micBtn?.classList.add('recording');
    showToast('🎙️ Đang nghe giọng nói...');

    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      const inp = document.getElementById('cbInput');
      if (inp && text) {
        inp.value = (inp.value ? inp.value + ' ' : '') + text;
        autoResize(inp);
        inp.focus();
      }
    };
    rec.onerror = () => showToast('⚠️ Không nhận diện được giọng nói.');
    rec.onend = () => {
      state.isRecording = false;
      micBtn?.classList.remove('recording');
    };
    rec.start();
  }

  // =========================================================================
  // SESSION ACTIONS
  // =========================================================================
  function startNewChat() {
    const s = createSession();
    state.sessions.unshift(s);
    state.activeSessionId = s.id;
    persistSessions();
    renderSessionList();
    renderMessages();
    document.getElementById('cbSidebar')?.classList.remove('open');
    document.getElementById('cbInput')?.focus();
  }

  function selectSession(id) {
    state.activeSessionId = id;
    persistSessions();
    renderSessionList();
    renderMessages();
    document.getElementById('cbSidebar')?.classList.remove('open');
  }

  function deleteSession(id) {
    state.sessions = state.sessions.filter((s) => s.id !== id);
    if (state.activeSessionId === id) {
      state.activeSessionId = state.sessions[0]?.id || '';
    }
    ensureActiveSession();
    persistSessions();
    renderSessionList();
    renderMessages();
  }

  function renderSessionList() {
    const list = document.getElementById('cbSessionList');
    if (!list) return;
    ensureActiveSession();

    const filtered = state.sessions.filter((s) => {
      if (!state.searchQuery) return true;
      return (
        String(s.title || '').toLowerCase().includes(state.searchQuery) ||
        (s.messages || []).some((m) => String(m.text || '').toLowerCase().includes(state.searchQuery))
      );
    });

    if (filtered.length === 0) {
      list.innerHTML = `<div style="text-align:center;color:var(--cb-muted);font-size:12px;padding:16px 8px;">Chưa tìm thấy hội thoại phù hợp.</div>`;
      return;
    }

    list.innerHTML = filtered
      .map(
        (s) => `
        <div class="cb-session-item ${s.id === state.activeSessionId ? 'active' : ''}" data-pick-session="${s.id}">
          <div class="cb-session-info">
            <div class="cb-session-title">${escapeHtml(s.title || 'Hội thoại mới')}</div>
            <div class="cb-session-meta">${(s.messages || []).length} tin nhắn · ${formatTime(s.updatedAt)}</div>
          </div>
          <button type="button" class="cb-session-del" data-del-session="${s.id}" title="Xóa">🗑️</button>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('[data-pick-session]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-session]')) return;
        selectSession(row.getAttribute('data-pick-session'));
      });
    });
    list.querySelectorAll('[data-del-session]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteSession(btn.getAttribute('data-del-session'));
      });
    });
  }

  function exportChatMarkdown() {
    const session = ensureActiveSession();
    if (!session.messages.length) {
      showToast('⚠️ Chưa có tin nhắn để xuất!');
      return;
    }
    const lines = [`# ${session.title}`, ''];
    for (const m of session.messages) {
      lines.push(`## ${m.role === 'user' ? 'Bạn' : 'Chatbot OneBS'} (${formatTime(m.ts)})`, m.text || '', '');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `onebs-chatbot-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // =========================================================================
  // RENDER MESSAGES
  // =========================================================================
  function renderActionButtons(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return '';
    return `<div class="cb-action-row">${actions
      .map((a) => {
        const attrs = [`data-cb-action="${escapeHtml(a.type)}"`];
        if (a.url) attrs.push(`data-url="${escapeHtml(a.url)}"`);
        if (a.productId) attrs.push(`data-product-id="${escapeHtml(a.productId)}"`);
        if (a.channel) attrs.push(`data-channel="${escapeHtml(a.channel)}"`);
        if (a.topic) attrs.push(`data-topic="${escapeHtml(a.topic)}"`);
        if (a.text) attrs.push(`data-text="${escapeHtml(a.text)}"`);
        return `<button type="button" class="cb-action-btn" ${attrs.join(' ')}>${escapeHtml(a.label)}</button>`;
      })
      .join('')}</div>`;
  }

  function renderSuggestions(suggestions, isLatest) {
    if (!isLatest || !Array.isArray(suggestions) || suggestions.length === 0) return '';
    return `<div class="cb-suggestions">${suggestions
      .map((s) => `<button type="button" class="cb-chip" data-send-prompt="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
      .join('')}</div>`;
  }

  function renderMessages() {
    const inner = document.getElementById('cbMessagesInner');
    if (!inner) return;
    const session = ensureActiveSession();

    if (session.messages.length === 0) {
      const starters = STARTER_CARDS.map(
        (c) => `
          <button type="button" class="cb-starter-card" data-send-prompt="${escapeHtml(c.text)}">
            <div class="cb-starter-tag">${c.tag}</div>
            <div class="cb-starter-text">${escapeHtml(c.text)}</div>
          </button>
        `
      ).join('');

      inner.innerHTML = `
        <div class="cb-welcome">
          <div class="cb-welcome-badge">💬 Trợ lý Hỗ trợ Tự động OneBS · 24/7</div>
          <h1>Xin chào! Tôi có thể giúp gì cho bạn?</h1>
          <p>
            Hỏi nhanh bảng giá <strong>One.POS, One.DMS, One.CRM, One.EAM, ERP</strong>, tính báo giá áp mã ưu đãi,
            tra cứu đơn hàng hoặc đặt lịch Demo 1-1 ngay tại đây.
          </p>
          <div class="cb-starter-grid">${starters}</div>
        </div>
      `;
      return;
    }

    const lastIdx = session.messages.length - 1;
    inner.innerHTML = session.messages
      .map((m, idx) => {
        if (m.role === 'user') {
          return `
            <article class="cb-msg user">
              <div class="cb-msg-avatar">👤</div>
              <div class="cb-msg-body">
                <div class="cb-msg-meta"><span>Bạn</span><span>${formatTime(m.ts)}</span></div>
                <div class="cb-bubble">${escapeHtml(m.text).replace(/\n/g, '<br/>')}</div>
              </div>
            </article>
          `;
        }
        if (m.typing) {
          return `
            <article class="cb-msg bot">
              <div class="cb-msg-avatar">💬</div>
              <div class="cb-msg-body">
                <div class="cb-msg-meta"><span>Chatbot OneBS</span></div>
                <div class="cb-bubble">
                  <div class="cb-typing">
                    <span class="cb-typing-dots"><span></span><span></span><span></span></span>
                    <span>Đang trả lời...</span>
                  </div>
                </div>
              </div>
            </article>
          `;
        }
        return `
          <article class="cb-msg bot">
            <div class="cb-msg-avatar">💬</div>
            <div class="cb-msg-body">
              <div class="cb-msg-meta"><span>Chatbot OneBS</span><span>${formatTime(m.ts)}</span></div>
              <div class="cb-bubble cb-md">${renderMarkdown(m.text)}</div>
              ${renderActionButtons(m.actions)}
              ${renderSuggestions(m.suggestions, idx === lastIdx)}
            </div>
          </article>
        `;
      })
      .join('');

    scrollToBottom(true);
  }

  function scrollToBottom(force) {
    const wrap = document.getElementById('cbMessagesWrap');
    if (!wrap) return;
    if (force || wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 140) {
      wrap.scrollTop = wrap.scrollHeight;
    }
  }

  // =========================================================================
  // SEND MESSAGE
  // =========================================================================
  function handleSendFromInput() {
    const inp = document.getElementById('cbInput');
    const text = String(inp?.value || '').trim();
    if (!text) return;
    inp.value = '';
    autoResize(inp);
    sendMessage(text);
  }

  async function sendMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || state.isBusy) return;

    const session = ensureActiveSession();
    if (session.messages.length === 0) {
      session.title = text.slice(0, 44) + (text.length > 44 ? '…' : '');
    }

    session.messages.push({ id: genId('u'), role: 'user', text, ts: Date.now() });
    const typingId = genId('t');
    session.messages.push({ id: typingId, role: 'bot', typing: true, ts: Date.now() });
    session.updatedAt = Date.now();
    state.isBusy = true;
    renderSessionList();
    renderMessages();

    const user = getLoggedInOnebsUser();
    let botData = null;

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (user?.token) {
        headers.Authorization = `Bearer ${user.token}`;
      }
      const [resp] = await Promise.all([
        fetch(apiUrl('/api/chatbot/message'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: text,
            userName: user?.fullName || user?.username || ''
          })
        }),
        new Promise((r) => setTimeout(r, 220))
      ]);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      botData = await resp.json();
    } catch {
      await new Promise((r) => setTimeout(r, 180));
      botData = generateOfflineReply(text);
    } finally {
      session.messages = session.messages.filter((m) => m.id !== typingId);
      session.messages.push({
        id: genId('b'),
        role: 'bot',
        text: botData?.reply || 'Xin lỗi, tôi chưa hiểu yêu cầu này. Bạn thử hỏi về bảng giá OneBS nhé!',
        actions: botData?.actions || [],
        suggestions: botData?.suggestions || [],
        ts: Date.now()
      });
      session.updatedAt = Date.now();
      state.isBusy = false;
      persistSessions();
      renderSessionList();
      renderMessages();
    }
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  function init() {
    ensureActiveSession();
    const root = document.getElementById('onebsChatbotRoot');
    if (root) {
      mountStudioUI(root);
    } else {
      mountFloatingWidgetUI();
    }

    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.THEME && state.isStudio) {
        document.documentElement.setAttribute('data-theme', localStorage.getItem(STORAGE_KEYS.THEME) || 'light');
      }
    });
  }

  window.OneBSChatbot = {
    open: () => toggleDrawer(true),
    close: () => toggleDrawer(false),
    toggle: () => toggleDrawer(),
    ask: (promptText) => {
      if (!state.isStudio) toggleDrawer(true);
      sendMessage(promptText);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
