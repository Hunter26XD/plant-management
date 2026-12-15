# CÔNG NGHỆ SỬ DỤNG

## 1. Ngôn ngữ lập trình

**TypeScript:** Là ngôn ngữ mở rộng của JavaScript, bổ sung hệ thống
kiểu dữ liệu giúp phát hiện lỗi trong quá trình phát triển. Do dự án có
nhiều nghiệp vụ và dữ liệu liên quan chặt chẽ với nhau, TypeScript giúp
kiểm soát kiểu dữ liệu tốt hơn, hạn chế lỗi và nâng cao khả năng bảo
trì, mở rộng hệ thống.

## 2. Công nghệ phát triển hệ thống

**Frontend: React**

Sử dụng React để xây dựng giao diện người dùng trực quan, có tính tương
tác cao, phù hợp với việc thao tác trên trình duyệt máy tính và máy tính
bảng tại cửa hàng, đặc biệt trong các nghiệp vụ tư vấn khách hàng, quản
lý sản phẩm và kiểm soát kho.

**Backend: Node.js + Express.js**

Sử dụng Node.js làm môi trường chạy JavaScript/TypeScript phía máy chủ
và Express.js để xây dựng REST API. Cách tiếp cận này giúp xử lý các
nghiệp vụ hệ thống, kết nối cơ sở dữ liệu và đồng bộ ngôn ngữ TypeScript
giữa Frontend và Backend, thuận tiện cho nhóm 2 thành viên phát triển.

**Cơ sở dữ liệu: PostgreSQL**

Sử dụng PostgreSQL để lưu trữ và quản lý dữ liệu có quan hệ chặt chẽ như
doanh nghiệp, cửa hàng, nhân viên, vai trò, danh mục cây cảnh, sản phẩm,
phiếu nhập hàng, tồn kho và đơn hàng sỉ/lẻ.

## 3. Công cụ quản lý mã nguồn và triển khai

**Git và GitHub:** Quản lý mã nguồn, theo dõi lịch sử thay đổi và hỗ trợ
làm việc nhóm thông qua Branch và Pull Request.

**GitHub Actions:** Tự động hóa các bước kiểm tra mã nguồn và hỗ trợ quy
trình CI/CD.

**Cloudflare Pages:** Dự kiến sử dụng để triển khai phần Frontend của hệ
thống React lên Internet. Backend và cơ sở dữ liệu MySQL sẽ được triển
khai trên các dịch vụ hosting phù hợp riêng.

## 4. Lý do lựa chọn công nghệ

-   Phù hợp với quy mô nhóm nhỏ.
-   Có cộng đồng sử dụng lớn, tài liệu hướng dẫn phong phú và dễ tiếp
    cận.
-   Các công nghệ có khả năng tích hợp tốt với nhau, sử dụng TypeScript
    thống nhất ở Frontend và Backend.
-   Chi phí phát triển và triển khai ban đầu thấp, có thể tận dụng các
    dịch vụ miễn phí phù hợp.
-   Đáp ứng được các nghiệp vụ quản lý nhiều doanh nghiệp, cửa hàng,
    nhân viên, sản phẩm, kho hàng và tư vấn khách hàng.
-   Có khả năng mở rộng khi hệ thống phát triển thêm cửa hàng hoặc
    nghiệp vụ mới.

## 5. Quy tắc làm việc và áp dụng vào mã nguồn

-   **Quản lý nhánh và commit:** Đặt tên nhánh và commit message theo
    đúng quy ước đã thống nhất trong tài liệu làm việc nhóm.
-   **Kiểm tra mã nguồn:** Kiểm tra định dạng và chất lượng mã nguồn
    trước khi commit/push.
-   **Quản lý thay đổi:** Mọi thay đổi mã nguồn được thực hiện thông qua
    Pull Request, sử dụng PR Template và được thành viên còn lại review
    trước khi hợp nhất vào nhánh chính.
-   **Tích hợp liên tục:** Sử dụng GitHub Actions để tự động chạy các
    bước kiểm tra cần thiết khi có Pull Request hoặc cập nhật mã nguồn.
