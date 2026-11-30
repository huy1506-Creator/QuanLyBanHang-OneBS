// sanpham.js – mã riêng cho trang Sản phẩm
// Đảm bảo rằng script.js đã được tải trước (đã có trong sanpham.html).

// Khi DOM sẵn sàng, khởi chạy các hàm hiển thị catalog và thiết lập bộ lọc.
document.addEventListener('DOMContentLoaded', () => {
  // Đảm bảo hàm renderCatalog được định nghĩa trong script.js
  if (typeof renderCatalog === 'function') {
    renderCatalog();
  }

  // Thiết lập bộ lọc nhanh nếu có các phần tử filter trong HTML.
  const filterSelect = document.getElementById('catalogCategory');
  if (filterSelect) {
    filterSelect.addEventListener('change', (e) => {
      const cat = e.target.value;
      filterCatalog(cat, null);
    });
  }
});
