# QUY CHUẨN CÁC THÀNH PHẦN TRONG CODEBASE

Tài liệu này quy định các quy tắc kỹ thuật bắt buộc phải tuân thủ đối với những thành phần lõi và dùng chung trong hệ thống **Plant Management** (`frontend/` và `backend/`), nhằm đảm bảo tính đồng nhất, dễ bảo trì và an toàn dữ liệu cho mô hình quản lý nhiều cửa hàng/doanh nghiệp.

---

## 1. Kiến trúc phân tầng Backend (`backend/src/`)

Mỗi tính năng nghiệp vụ được tổ chức thành một module độc lập tại `backend/src/modules/<ten-module>/` và bắt buộc tuân theo luồng dữ liệu một chiều:

`Request` $\rightarrow$ `Routes` $\rightarrow$ `Middlewares` $\rightarrow$ `Controller` $\rightarrow$ `Service` $\rightarrow$ `Prisma (MySQL)`

| Tệp tin trong Module | Trách nhiệm bắt buộc | Điều cấm (Không được làm) |
| :--- | :--- | :--- |
| **`*.routes.ts`** | Khai báo đường dẫn URL, phương thức HTTP và gắn các middleware xác thực, phân quyền trước khi gọi controller. | Không viết logic xử lý dữ liệu hay gọi trực tiếp Prisma trong file route. |
| **`*.controller.ts`** | Tiếp nhận `req`, kiểm tra tính hợp lệ của dữ liệu đầu vào (`body`, `params`, `query`), gọi hàm từ `service` và trả về HTTP status + JSON chuẩn. | Không viết câu lệnh truy vấn cơ sở dữ liệu (`prisma.*`) trực tiếp trong controller. |
| **`*.service.ts`** | Chứa toàn bộ logic nghiệp vụ (tính toán tồn kho, tạo đơn sỉ/lẻ, kiểm tra điều kiện) và thực hiện truy vấn qua Prisma Client. | Không truy cập trực tiếp vào đối tượng `req` hoặc `res` của Express trong service. |

---

## 2. Quy chuẩn Middlewares (`backend/src/middlewares/`)

Tất cả các API cần bảo vệ hoặc xử lý chung bắt buộc phải đi qua hệ thống Middleware chuẩn hóa của dự án:

1. **`auth.middleware.ts` (Xác thực người dùng):**
   - Kiểm tra JWT Token từ header `Authorization: Bearer <token>`.
   - Giải mã token và gán thông tin định danh (`userId`, `role`, `businessId`, `storeId`) vào `req.user`.
   - Trả về mã lỗi `401 Unauthorized` nếu token thiếu, sai định dạng hoặc đã hết hạn.
2. **`role.middleware.ts` (Phân quyền theo vai trò - RBAC):**
   - Kiểm tra quyền truy cập API dựa trên vai trò người dùng (`OWNER` - Chủ doanh nghiệp, `STORE_MANAGER` - Quản lý cửa hàng, `STAFF` - Nhân viên bán hàng/kho).
   - Trả về mã lỗi `403 Forbidden` nếu vai trò không được phép thực hiện hành động.
3. **`storeScope.middleware.ts` (Cô lập phạm vi dữ liệu chi nhánh):**
   - Đảm bảo nhân viên/quản lý của cửa hàng A chỉ truy xuất và thao tác được trên dữ liệu (`products`, `orders`, `inventory`) thuộc `storeId` của cửa hàng đó.
   - Chỉ tài khoản cấp `OWNER` mới có quyền xem tổng hợp hoặc chuyển đổi qua lại giữa các chi nhánh.
4. **`errorHandler.middleware.ts` (Xử lý lỗi tập trung):**
   - Đặt ở cuối chuỗi middleware trong `app.ts` để bắt toàn bộ lỗi phát sinh từ controller/service.
   - Mọi phản hồi lỗi trả về client phải tuân theo định dạng JSON thống nhất:
     ```json
     {
       "success": false,
       "message": "Mô tả lỗi rõ ràng cho người dùng",
       "errorCode": "INSUFFICIENT_STOCK"
     }
     ```

---

## 3. Quy chuẩn Common Components (`frontend/src/components/`)

Thư mục `frontend/src/components/` chỉ lưu trữ các thành phần giao diện dùng chung cho toàn hệ thống (từ 2 module trở lên sử dụng):

- **Danh mục Common Components chuẩn:** `Button`, `Input`, `Select`, `Modal`, `ConfirmDialog`, `DataTable`, `Pagination`, `SearchFilterBar`, `StatusBadge`, `LoadingSpinner`, `EmptyState`.
- **Quy tắc thiết kế:**
  - **Không nhúng nghiệp vụ:** Common Component không được gọi trực tiếp API hay chứa state nghiệp vụ riêng (ví dụ: component `DataTable` chỉ nhận `columns` và `data` qua `props`, không tự gọi API lấy danh sách cây cảnh).
  - **Định nghĩa TypeScript chặt chẽ:** Mọi component phải khai báo rõ `interface <ComponentName>Props`, hạn chế tối đa kiểu `any`.
  - **Phân tách component đặc thù:** Các component chỉ phục vụ riêng cho một màn hình/nghiệp vụ (ví dụ: `ConsultationChatBox`, `StockImportForm`) phải đặt trong `frontend/src/modules/<ten-module>/components/`.

---

## 4. Quy chuẩn tầng gọi API & Quản lý kiểu dữ liệu (`frontend/src/services/` & `types/`)

- **Sử dụng Axios Instance dùng chung (`services/apiClient.ts`):**
  - Không gọi `fetch()` hoặc `axios.get/post()` rải rác trong các component giao diện.
  - Mọi yêu cầu HTTP phải đi qua `apiClient` đã cấu hình sẵn `baseURL`, interceptor tự động gắn `Authorization` header và tự động xử lý khi gặp lỗi `401` (đăng xuất/refresh token).
- **Đồng bộ kiểu dữ liệu (`frontend/src/types/`):**
  - Dữ liệu gửi lên và nhận về từ backend phải được định nghĩa interface rõ ràng (`Product`, `Store`, `Order`, `InventoryTransaction`, `ApiResponse<T>`).

---

## 5. Quy chuẩn cấu hình môi trường & Cơ sở dữ liệu

1. **Biến môi trường (`backend/src/config/` & `.env.example`):**
   - Tuyệt đối không hardcode thông tin nhạy cảm (`DATABASE_URL`, `JWT_SECRET`, `PORT`, API keys) trong mã nguồn.
   - Mọi biến môi trường phải được đọc tập trung qua module `config/env.ts` để kiểm tra giá trị ngay khi khởi động server.
   - Khi thêm một biến mới vào file `.env` cá nhân, bắt buộc phải cập nhật tên biến (để trống giá trị thật) vào file `.env.example` và commit kèm theo.
2. **Quản lý Schema & Migration (`backend/prisma/`):**
   - Không tự ý thêm/xóa cột trực tiếp trên phần mềm quản lý MySQL (phpMyAdmin, MySQL Workbench, DBeaver) vì sẽ làm lệch cấu trúc database giữa các thành viên.
   - Mọi thay đổi CSDL đều phải xuất phát từ file `schema.prisma` và được lưu vết bằng thư mục migration qua lệnh `npx prisma migrate dev`.