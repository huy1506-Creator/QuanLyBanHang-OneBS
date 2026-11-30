# Hệ thống Quản trị & Thương mại Giải pháp Doanh nghiệp OneBS

Website đa trang kết hợp Backend **Node.js + Express + PostgreSQL** giới thiệu và phân phối hệ sinh thái giải pháp doanh nghiệp **OneBS** (`One.POS`, `One.DMS`, `One.CRM`, `One.EAM`, `One.Ecommerce`, Thiết bị POS và Dịch vụ tư vấn triển khai SAP/Oracle ERP).

---

## ✨ Tính năng chính

### 1. Phân quyền 3 cổng làm việc độc lập
- **Cổng Khách hàng** (`index.html`, `gioithieu.html`, `dichvu.html`, `sanpham.html`, `giohang.html`, `donhang.html`, `lienhe.html`):
  - Xem danh mục sản phẩm, lọc theo nhóm giải pháp, tìm kiếm nhanh toàn trang.
  - Giỏ hàng 3 bước: áp mã ưu đãi (`ONEBS10`, `VIP500`), tự động tính **VAT 8%**, hỗ trợ hóa đơn điện tử, thanh toán qua **VietQR**, **Thẻ Ngân hàng** hoặc **Tiền mặt / Hợp đồng**.
  - Kho sản phẩm đã mua & quản lý **License Key**.
- **Cổng Nhân viên vận hành** (`nhanvien.html`):
  - Kiểm tra và phê duyệt / từ chối đơn hàng VietQR (tự động trừ hoặc hoàn tồn kho).
  - Xử lý phiếu yêu cầu tư vấn & đặt lịch Demo từ khách hàng.
- **Cổng Quản trị viên (Admin Console)** (`admin.html`):
  - Thống kê tổng quan doanh thu, đơn hàng, tồn kho.
  - Quản lý tài khoản & phân quyền (`customer`, `staff`, `admin`).
  - Cập nhật giá bán, tồn kho sản phẩm trực tiếp trên PostgreSQL.
  - Theo dõi nhật ký kiểm toán (`order_history`).

### 2. Bảo mật & Toàn vẹn dữ liệu
- **Mã hóa mật khẩu**: Sử dụng `crypto.scryptSync` + salt ngẫu nhiên (tự động nâng cấp mật khẩu cũ, không lưu plaintext).
- **Xác thực & Phân quyền**: Sử dụng **JWT (HMAC-SHA256 Bearer Token)**, kiểm tra quyền chặt chẽ phía Server, chống lỗ hổng IDOR.
- **Tính giá phía Server**: Server tự tra cứu bảng giá, mã giảm giá, VAT 8% và kiểm tra tồn kho (chặn đặt vượt tồn kho với HTTP `409 Conflict`).
- **Chặn lộ mã nguồn**: Chặn truy cập HTTP tĩnh tới `server.js`, `auth-security.js`, `database.sql`, `.env`, `package.json`, `CHAY_WEB.bat`.
- **Hỗ trợ chế độ Demo Offline**: Khi mở trực tiếp file HTML mà chưa bật Backend, Frontend tự chuyển sang chế độ xác thực Demo cục bộ bằng mã băm (`h64$`).

---

## 🛠️ Công nghệ sử dụng

- **Frontend**: HTML5, CSS3 (Dark/Light mode, tách CSS/JS theo trang), Vanilla JavaScript.
- **Backend**: Node.js, Express.js, CORS, Dotenv.
- **Cơ sở dữ liệu**: PostgreSQL (`pg`).
- **Kiểm thử**: Bộ kiểm thử tích hợp tự động (`tests/api.test.js` — 11/11 test cases).

---

## 📁 Cấu trúc thư mục chính

```text
onebs-pos-system/
├── index.html, gioithieu.html, dichvu.html, sanpham.html
├── giohang.html, donhang.html, lienhe.html
├── nhanvien.html, admin.html
├── style.css, sanpham.css, giohang.css
├── layout.js, script.js, sanpham.js
├── server.js               # Backend API Express + PostgreSQL
├── auth-security.js        # Mã hóa scrypt, ký/xác thực JWT, sinh mã đơn & License Key
├── database.sql            # Schema PostgreSQL, ràng buộc, chỉ mục & dữ liệu mẫu
├── tests/api.test.js       # Bộ kiểm thử bảo mật & nghiệp vụ (11 test cases)
├── .env.example            # File cấu hình biến môi trường mẫu
├── .gitignore              # Loại trừ node_modules và file .env chứa bí mật
├── CHAY_WEB.bat            # Script khởi động nhanh trên Windows
└── package.json
```

---

## 🚀 Hướng dẫn cài đặt & chạy dự án

### 1. Yêu cầu hệ thống
- [Node.js](https://nodejs.org/) v18 trở lên.
- [PostgreSQL](https://www.postgresql.org/) v14 trở lên (tạo sẵn database tên `onebs_db`).

### 2. Cài đặt thư viện
```bash
npm install
```

### 3. Cấu hình biến môi trường
Sao chép file `.env.example` thành `.env` và điền thông tin PostgreSQL của bạn:
```env
DATABASE_URL=postgresql://postgres:MAT_KHAU_CUA_BAN@localhost:5432/onebs_db
PORT=3000
AUTH_SECRET=thay-bang-chuoi-bi-mat-dai-toi-thieu-32-ky-tu
```

### 4. Khởi chạy hệ thống
- **Cách 1 (Terminal)**:
  ```bash
  npm start
  ```
- **Cách 2 (Windows)**: Nhấp đúp file `CHAY_WEB.bat`.

Hệ thống sẽ tự động nạp schema từ `database.sql` và chạy tại: **http://localhost:3000**

### 5. Chạy kiểm thử tự động
```bash
npm test
```

---

## 👤 Tài khoản thử nghiệm (Demo)

| Vai trò | Tên đăng nhập | Mật khẩu | Trang truy cập |
| :--- | :--- | :--- | :--- |
| **Khách hàng** | `thungan01` | `OnePos@2025` | `http://localhost:3000/` |
| **Nhân viên** | `nhanvien01` | `Staff@2025` | `http://localhost:3000/nhanvien` |
| **Quản trị viên** | `admin` | `123456` | `http://localhost:3000/admin` |

---

## 🔒 Lưu ý bảo mật
- Không commit file `.env` lên Git (đã được chặn trong `.gitignore`).
- Khi triển khai thực tế, hãy thay đổi `AUTH_SECRET` và mật khẩu các tài khoản mẫu.

---
> C?p nh?t qu?n l� nh�nh theo chu?n GitHub Flow.
