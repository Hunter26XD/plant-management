# QUY TRÌNH HOÀN THÀNH TASK VÀ ISSUE

Tài liệu này quy định luồng làm việc chuẩn cho toàn bộ thành viên trong dự án **Plant Management** từ lúc nhận nhiệm vụ trên bảng công việc (GitHub Projects) cho đến khi mã nguồn được kiểm duyệt và hợp nhất (merge) vào nhánh chính (`main`).

---

## 1. Quy trình 6 bước xử lý một Task / Issue

### Bước 1: Nhận việc và phân tích yêu cầu trên GitHub
1. Truy cập **GitHub Issues** hoặc **GitHub Projects** của repository `Hunter26XD/plant-management`.
2. Chọn Issue đã được phân công (hoặc tạo Issue mới sử dụng mẫu tại `.github/ISSUE_TEMPLATE/`), gán người thực hiện (`Assignees`) là bản thân và chuyển trạng thái cột sang **In Progress**.
3. Đọc kỹ mô tả bài toán, tiêu chí nghiệm thu (**Acceptance Criteria**) và xác định phạm vi tác động:
   - Giao diện người dùng (`frontend/`)
   - Xử lý nghiệp vụ & API (`backend/src/modules/`)
   - Cấu trúc cơ sở dữ liệu (`backend/prisma/schema.prisma`)

### Bước 2: Đồng bộ nhánh `main` và tạo nhánh làm việc mới
Tuyệt đối **không** viết code trực tiếp trên nhánh `main`. Trước khi bắt đầu mỗi task, luôn kéo phiên bản mới nhất của `main` về máy local:

```bash
git checkout main
git pull origin main
git checkout -b <type>/<ten-nhanh-ngan-gon>
```

**Quy ước đặt tên nhánh (`<type>/<ten-nhanh-ngan-gon>`):**
- `feat/`: Phát triển tính năng mới (Ví dụ: `feat/inventory-export`, `feat/multi-store-filter`)
- `fix/`: Sửa lỗi phát sinh (Ví dụ: `fix/auth-token-expired`, `fix/negative-stock-check`)
- `docs/`: Viết hoặc cập nhật tài liệu (Ví dụ: `docs/api-specification`)
- `refactor/`: Tối ưu cấu trúc code nhưng không làm thay đổi nghiệp vụ (Ví dụ: `refactor/order-service`)
- `chore/`: Cấu hình hệ thống, cài đặt thư viện, CI/CD (Ví dụ: `chore/setup-eslint`)

### Bước 3: Phát triển tính năng và kiểm tra cục bộ (Local Check)
1. **Tuân thủ kiến trúc phân tầng:** Viết code đúng vị trí module và tuân thủ các quy ước trong tài liệu `docs/codebase-standards.md`.
2. **Thay đổi cơ sở dữ liệu (nếu có):**
   - Chỉnh sửa file `backend/prisma/schema.prisma`.
   - Chạy lệnh tạo migration và cập nhật Prisma Client:
     ```bash
     cd backend
     npx prisma migrate dev --name <ten_thay_doi_ngan_gon>
     ```
   - Kiểm tra kỹ file SQL vừa sinh ra trong `backend/prisma/migrations/` trước khi commit.
3. **Kiểm tra lỗi biên dịch & quy chuẩn code trước khi commit:**
   - Tại thư mục `backend/` và `frontend/`, chạy kiểm tra TypeScript và build thử để đảm bảo không lỗi cú pháp trước khi đẩy lên GitHub Actions:
     ```bash
     npm run build
     ```
   - Kiểm thử các luồng nghiệp vụ chính (luồng thành công, dữ liệu rỗng, sai quyền truy cập, vượt quá tồn kho...).

### Bước 4: Commit mã nguồn theo chuẩn (Conventional Commits)
Chia nhỏ các lần commit theo từng đơn vị công việc logic rõ ràng, không dồn toàn bộ thay đổi của cả tuần vào một commit duy nhất.

**Cú pháp commit:**
```bash
git add <danh-sach-file-thay-doi>
git commit -m "<type>(<scope>): <mô tả ngắn gọn nội dung thay đổi>"
```

**Ví dụ minh họa:**
- `feat(product): thêm API tạo mới và cập nhật thông tin cây cảnh`
- `feat(pos): xây dựng giao diện tạo đơn bán lẻ tại quầy`
- `fix(inventory): chặn xuất kho khi số lượng vượt tồn thực tế`
- `docs(workflow): bổ sung hướng dẫn xử lý conflict`

### Bước 5: Đẩy nhánh lên Remote và tạo Pull Request (PR)
1. Đẩy nhánh làm việc lên GitHub:
   ```bash
   git push -u origin <ten-nhanh-cua-ban>
   ```
2. Truy cập repository trên GitHub, bấm **Compare & pull request** hướng vào nhánh `main`.
3. Điền đầy đủ thông tin theo **Pull Request Template** của dự án:
   - **Mô tả thay đổi:** Tóm tắt những gì đã làm và lý do.
   - **Liên kết Issue:** Sử dụng từ khóa `Closes #<số_issue>` (ví dụ: `Closes #15`) để GitHub tự động đóng Issue khi PR được merge.
   - **Cách kiểm thử:** Các bước để người review có thể chạy và kiểm tra lại tính năng.
   - **Minh chứng (nếu sửa UI/API):** Đính kèm ảnh chụp màn hình giao diện hoặc kết quả test API (Postman/Thunder Client).
4. Gắn **Reviewer** là thành viên còn lại trong nhóm (`Hunter26XD` hoặc thành viên phụ trách chéo).

### Bước 6: Review chéo, cập nhật phản hồi và Merge
1. **Đối với người tạo PR:**
   - Theo dõi kết quả kiểm tra tự động của **GitHub Actions CI**. Nếu CI báo đỏ, đọc log lỗi, sửa trên máy local và `git push` lại.
   - Khi Reviewer để lại bình luận góp ý, trao đổi trực tiếp trên PR, chỉnh sửa code trên chính nhánh đó và đẩy commit bổ sung (PR sẽ tự động cập nhật).
2. **Đối với Reviewer:**
   - Kiểm tra tính đúng đắn của nghiệp vụ, độ sạch của code, việc tuân thủ `codebase-standards.md` và khả năng phát sinh lỗi bảo mật/dữ liệu.
   - Bấm **Approve** nếu đạt yêu cầu hoặc **Request changes** nếu cần chỉnh sửa.
3. **Điều kiện Merge vào `main`:**
   - Tất cả kiểm tra CI/CD (`Checks`) đều xanh.
   - Không có xung đột mã nguồn (`No conflicts with base branch`).
   - Đã được ít nhất 01 thành viên trong nhóm **Approve**.
4. Sau khi bấm **Merge pull request**, bấm **Delete branch** trên GitHub để giữ repository gọn gàng, đồng thời xóa nhánh cũ ở máy local (`git branch -d <ten-nhanh>`).