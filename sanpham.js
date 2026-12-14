// sanpham.js – mã riêng cho trang Sản phẩm
// Đảm bảo rằng script.js đã được tải trước (đã có trong sanpham.html).

document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('posItemsGrid');
  if (grid && !grid.children.length && typeof renderCatalog === 'function') {
    renderCatalog();
  }

  const filterSelect = document.getElementById('catalogCategory');
  if (filterSelect && typeof filterCatalog === 'function') {
    filterSelect.addEventListener('change', (e) => {
      filterCatalog(e.target.value, null);
    });
  }
});
