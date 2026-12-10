# QUY TRÌNH XỬ LÝ XUNG ĐỘT MÃ NGUỒN (GIT CONFLICT)

Trong quá trình làm việc nhóm song song trên nhiều nhánh tính năng, xung đột mã nguồn (Git Conflict) xảy ra khi hai thành viên cùng chỉnh sửa một vùng dữ liệu trên cùng một tệp tin và lần lượt hợp nhất vào nhánh `main`. Tài liệu này hướng dẫn cách phòng tránh và xử lý xung đột an toàn, không làm mất mã nguồn của đồng đội.

---

## 1. Các vị trí dễ phát sinh Conflict trong dự án

Thành viên cần đặc biệt lưu ý khi chỉnh sửa các tệp dùng chung sau:
1. **`backend/prisma/schema.prisma`**: Khi hai người cùng thêm bảng (model) mới hoặc sửa quan hệ giữa các bảng cùng thời điểm.
2. **`backend/src/app.ts` & các file đăng ký Route**: Khi cùng khai báo endpoint mới vào file tổng hợp.
3. **`frontend/src/App.tsx` / file cấu hình Router**: Khi cùng thêm đường dẫn trang (route) mới.
4. **`frontend/src/components/` & `frontend/src/services/`**: Khi cùng chỉnh sửa các thành phần UI hoặc hàm gọi API dùng chung.
5. **`package.json` & `package-lock.json`**: Khi hai người cùng cài đặt thêm thư viện mới bằng `npm install`.

---

## 2. Nguyên tắc phòng tránh Conflict

- **Cập nhật `main` thường xuyên:** Đầu mỗi buổi làm việc, luôn chạy `git pull origin main` và merge `main` vào nhánh đang làm nếu nhánh đó kéo dài nhiều ngày.
- **Chia nhỏ phạm vi công việc:** Mỗi Issue/PR chỉ tập trung vào một module hoặc chức năng cụ thể, tránh sửa lan man sang các module khác không liên quan.
- **Thông báo trước khi sửa file lõi:** Khi cần thay đổi `schema.prisma` hoặc cấu trúc middleware dùng chung, nhắn tin thông báo nhanh cho thành viên còn lại trong nhóm.

---

## 3. Quy trình 5 bước xử lý Conflict chuẩn

Khi Pull Request trên GitHub báo *"This branch has conflicts that must be resolved"* hoặc khi gộp nhánh bị báo `CONFLICT (content)`, thực hiện theo 5 bước sau trên máy local:

### Bước 1: Kéo mã nguồn mới nhất từ nhánh `main` về nhánh hiện tại
```bash
git checkout main
git pull origin main
git checkout <ten-nhanh-dang-lam>
git merge main
```

### Bước 2: Kiểm tra danh sách các file bị xung đột
Chạy lệnh sau để xác định chính xác các file đang ở trạng thái xung đột (`both modified`):
```bash
git status
```

### Bước 3: Mở file và phân tích vùng đánh dấu xung đột
Mở từng file bị xung đột trong VS Code. Git sẽ chèn các ký hiệu đánh dấu vào đoạn mã trùng lặp:

```text
<<<<<<< HEAD
// Đoạn code hiện tại trên nhánh làm việc của bạn
=======
// Đoạn code mới đã được merge trước đó trên nhánh main
>>>>>>> main
```

**Quy tắc bắt buộc khi giải quyết xung đột:**
1. **Tuyệt đối không** bấm chọn mù quáng *Accept Current Change* hoặc *Accept Incoming Change* nếu chưa đọc hiểu cả hai đoạn mã, vì sẽ làm ghi đè và mất tính năng của đồng đội.
2. **Trường hợp hai đoạn code độc lập** (ví dụ: cùng thêm 2 route mới hoặc 2 model mới ở cuối file): Giữ lại **cả hai** đoạn code (tương đương *Accept Both Changes*) và sắp xếp lại cho đúng cú pháp.
3. **Trường hợp cùng sửa một hàm/logic nghiệp vụ:** Trao đổi trực tiếp với người đã viết đoạn code trên `main` để thống nhất giữ logic đúng nhất trước khi chốt.
4. **Trường hợp xung đột file `backend/prisma/schema.prisma`:**
   - Gộp đầy đủ các `model` và `enum` của cả hai nhánh.
   - Chạy lại `npx prisma format` và `npx prisma generate` để kiểm tra tính hợp lệ của schema.
5. **Trường hợp xung đột `package-lock.json`:**
   - Giữ lại đầy đủ các thư viện mới khai báo trong `package.json`, sau đó chạy lại `npm install` để Git/npm tự tái tạo `package-lock.json` chuẩn xác.
6. **Xóa sạch toàn bộ ký tự đánh dấu** (`<<<<<<< HEAD`, `=======`, `>>>>>>> main`).

### Bước 4: Kiểm tra lại ứng dụng sau khi gộp code
Sau khi đã sửa hết các file xung đột, bắt buộc phải chạy kiểm tra lại để đảm bảo việc gộp code không tạo ra lỗi biên dịch hoặc sai lệch kiểu dữ liệu TypeScript:
```bash
npm run build
```
Chạy thử server backend và giao diện frontend ở local để xác nhận ứng dụng hoạt động bình thường.

### Bước 5: Lưu kết quả gộp và đẩy lại lên Pull Request
```bash
git add .
git commit -m "chore: resolve merge conflicts with main"
git push origin <ten-nhanh-dang-lam>
```
Sau khi push, quay lại trang Pull Request trên GitHub kiểm tra trạng thái đã chuyển sang xanh (`This branch has no conflicts with the base branch`) và chờ GitHub Actions CI chạy lại.