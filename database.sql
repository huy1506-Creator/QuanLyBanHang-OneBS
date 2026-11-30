-- ==========================================================================
-- FILE: database.sql
-- Lược đồ Cơ sở dữ liệu PostgreSQL cho Hệ thống OneBS (POS / DMS / CRM / ERP)
-- Tích hợp ràng buộc toàn vẹn (CHECK), chỉ mục (INDEX) & mật khẩu băm scrypt
-- ==========================================================================

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    role VARCHAR(30) DEFAULT 'customer',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(20) PRIMARY KEY,
    app_type VARCHAR(20) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    price BIGINT NOT NULL CHECK (price >= 0),
    stock INT NOT NULL DEFAULT 100 CHECK (stock >= 0)
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(30) NOT NULL UNIQUE,
    user_id INT NOT NULL REFERENCES users(id),
    total BIGINT NOT NULL CHECK (total >= 0),
    payment_method VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending_approval',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    deleted_by INT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id VARCHAR(20) NOT NULL REFERENCES products(id),
    qty INT NOT NULL DEFAULT 1 CHECK (qty > 0),
    unit_price BIGINT NOT NULL CHECK (unit_price >= 0),
    license_key VARCHAR(60) NOT NULL UNIQUE,
    workspace_name VARCHAR(150),
    note TEXT DEFAULT '',
    status VARCHAR(30) DEFAULT 'active',
    deleted_at TIMESTAMPTZ NULL
);

-- Bổ sung cột tương thích nâng cấp (idempotent cho DB đã tồn tại)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reviewed_by INT NULL REFERENCES users(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code VARCHAR(30) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount BIGINT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vat_amount BIGINT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS referral_code VARCHAR(80) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gift_recipient VARCHAR(200) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS checkout_email VARCHAR(150) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS einvoice_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS einvoice_tax_code VARCHAR(50) DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS einvoice_company VARCHAR(200) DEFAULT '';

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS workspace_name VARCHAR(150);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE order_items ALTER COLUMN license_key TYPE VARCHAR(60);

CREATE TABLE IF NOT EXISTS order_history (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    actor_user_id INT NOT NULL REFERENCES users(id),
    old_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    changed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_requests (
    id SERIAL PRIMARY KEY,
    user_id INT NULL REFERENCES users(id),
    channel VARCHAR(30) DEFAULT 'EMAIL',
    full_name VARCHAR(150) NOT NULL,
    contact_info VARCHAR(150) NOT NULL,
    topic VARCHAR(150) NOT NULL,
    message TEXT DEFAULT '',
    status VARCHAR(30) DEFAULT 'new',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE support_requests ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'new';

-- Ràng buộc toàn vẹn dữ liệu cho các bảng đã tạo từ trước
DO $$
BEGIN
    ALTER TABLE products ADD CONSTRAINT chk_products_price_nonneg CHECK (price >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE products ADD CONSTRAINT chk_products_stock_nonneg CHECK (stock >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE orders ADD CONSTRAINT chk_orders_total_nonneg CHECK (total >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER TABLE order_items ADD CONSTRAINT chk_order_items_qty_pos CHECK (qty > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Chỉ mục tăng tốc truy vấn đơn hàng, bản quyền và phiếu hỗ trợ
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_history_order_id ON order_history(order_id);
CREATE INDEX IF NOT EXISTS idx_support_requests_status ON support_requests(status);

-- Tài khoản mẫu khởi tạo (mật khẩu đã băm bằng scrypt + salt, không lưu plaintext)
INSERT INTO users (username, password_hash, name, phone, email, role) VALUES
('admin', 'scrypt$a1b2c3d4e5f60718293a4b5c6d7e8f90$bf6bdd1693dc31289e14d0eca9d8dd21d9e5d6945a99a798b2bbd904873d4578962b2471595c04a15459dab8ff124511d0288e7e5d3c60b4a850d8211c4903db', 'Phạm Hoàng Triều (Quản trị OneBS)', '0982300211', 'admin@onebs.vn', 'admin'),
('nhanvien01', 'scrypt$1029384756aabbccddeeff0011223344$b0d6adbf7da64d8778c4065f6ff0e124f7bca7c1a419aacef9eb549b563dc21be97e87d595f1ce17b273cf8dacab9cd14218cfba957a4cdbae4a89942195648e', 'Nguyễn Minh Khang (Nhân viên OneBS)', '0912381999', 'staff@onebs.vn', 'staff'),
('thungan01', 'scrypt$99887766554433221100ffeeddccbbaa$6913943d764ffe361470872b05a4621dc23e28ea95a97b137eb6d4a8e75f9a9d030e8d22e140470c138cde235c469ee4e5c4f37eba8550e96211b7b141601928', 'Lê Thu Ngân', '0912381828', 'Hongth@onebs.vn', 'customer')
ON CONFLICT (username) DO NOTHING;

-- Danh mục 8 sản phẩm & dịch vụ chuẩn OneBS
INSERT INTO products (id, app_type, name, category, price, stock) VALUES
('PKG01', 'POS', 'Phần mềm Bán lẻ tại quầy One.POS (Gói Pro 12 Tháng)', 'Phần mềm OneBS', 3600000, 100),
('PKG02', 'DMS', 'Hệ thống Quản lý Kênh phân phối One.DMS (Cloud)', 'Phần mềm OneBS', 8500000, 100),
('PKG03', 'CRM', 'Hệ thống Quản lý & Chăm sóc Khách hàng One.CRM', 'Phần mềm OneBS', 4800000, 100),
('PKG04', 'EAM', 'Phần mềm Quản lý Tài sản Doanh nghiệp One.EAM', 'Phần mềm OneBS', 9200000, 100),
('PKG05', 'ECOM', 'Hệ thống Thương mại Điện tử Đa kênh One.Ecommerce', 'Phần mềm OneBS', 6500000, 100),
('HW01', 'POS', 'Trọn bộ Máy POS Cảm ứng 2 Màn hình + Phần mềm One.POS', 'Thiết bị POS', 7900000, 50),
('ERP01', 'ERP', 'Dịch vụ Tư vấn Chuyển đổi số & Triển khai SAP / Oracle ERP', 'Dịch vụ ERP', 15000000, 50),
('ERP02', 'ERP', 'Dịch vụ Kiểm tra, Đánh giá & Bảo trì Vận hành Hệ thống ERP', 'Dịch vụ ERP', 9500000, 50)
ON CONFLICT (id) DO NOTHING;
