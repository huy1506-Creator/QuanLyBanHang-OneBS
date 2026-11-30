# Quy tắc đóng góp & Quản lý nhánh Git (OneBS POS System)

Dự án áp dụng mô hình **GitHub Flow** với nhánh `main` luôn ở trạng thái chạy được và được bảo vệ bằng **Rulesets + CI**.

---

## 1. Quy ước đặt tên nhánh

Định dạng: `<loai>/<so-issue>-<mo-ta-ngan>` *(viết thường, không dấu, nối bằng dấu `-`)*

| Tiền tố | Mục đích | Ví dụ |
| :--- | :--- | :--- |
| `feature/` | Thêm chức năng mới | `feature/1-dang-nhap` |
| `bugfix/` | Sửa lỗi trong quá trình phát triển | `bugfix/2-loi-tinh-vat` |
| `hotfix/` | Sửa lỗi gấp trên bản đang chạy | `hotfix/3-loi-ket-noi-db` |
| `docs/` | Cập nhật tài liệu, README | `docs/4-cap-nhat-readme` |
| `refactor/` | Tái cấu trúc mã nguồn | `refactor/5-tach-css-js` |
| `chore/` | Cấu hình repo, CI, thư viện | `chore/cau-hinh-repo` |

---

## 2. Quy ước viết Commit Message

Định dạng: `<type>(<scope>): <mô tả ngắn gọn dạng mệnh lệnh>`

- `feat`: Chức năng mới — VD: `feat(auth): thêm xác thực JWT`
- `fix`: Sửa lỗi — VD: `fix(cart): sửa tính thuế VAT 8%`
- `docs`: Tài liệu — VD: `docs: cập nhật hướng dẫn cài đặt`
- `style`: Định dạng code / CSS — VD: `style(sanpham): tách file sanpham.css`
- `refactor`: Tái cấu trúc code — VD: `refactor(server): tách module bảo mật`
- `test`: Kiểm thử — VD: `test(api): bổ sung kiểm thử tồn kho`
- `chore`: Cấu hình, thư viện — VD: `chore(ci): thêm workflow kiểm thử tự động`

**Nguyên tắc bắt buộc:**
- Mỗi commit chỉ làm một việc rõ ràng.
- Không commit file `.env`, mật khẩu, khóa bí mật hoặc thư mục `node_modules/`.

---

## 3. Quy trình làm việc (GitHub Flow)

1. Tạo **Issue** mô tả công việc cần làm.
2. Cập nhật `main` mới nhất và tạo nhánh riêng:
   ```bash
   git switch main
   git pull
   git switch -c feature/1-mo-ta
   ```
3. Code, chạy kiểm thử cục bộ (`npm test`), commit nhỏ và đẩy nhánh lên GitHub:
   ```bash
   git add .
   git commit -m "feat(pos): mô tả thay đổi"
   git push -u origin feature/1-mo-ta
   ```
4. Mở **Pull Request (PR)** vào `main`, ghi `Closes #<số-issue>` trong phần mô tả và điền đầy đủ checklist.
5. Chờ **CI (`build`) chạy xanh** và hoàn tất Review → **Squash and merge** (nhánh sẽ tự động xóa sau khi merge).

---

## 4. Xử lý xung đột (Merge Conflict)

- Với xung đột nhỏ: sử dụng nút **Resolve conflicts** trực tiếp trên giao diện PR của GitHub.
- Với xung đột trên máy cục bộ:
  ```bash
  git fetch origin
  git merge origin/main
  # Sửa xung đột (xóa các dấu <<<<<<< ======= >>>>>>>)
  git add <file-da-sua>
  git commit -m "chore: xử lý xung đột với main"
  git push
  ```
