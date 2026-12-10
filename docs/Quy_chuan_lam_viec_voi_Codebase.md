# 4. Quy chuẩn làm việc với Codebase

## 4.1. Mục đích

Quy định cách tổ chức và sử dụng các phần code dùng chung để source code dễ đọc, dễ bảo trì, hạn chế trùng lặp và giúp các thành viên phối hợp nhất quán.

Các quy định dưới đây là nguyên tắc áp dụng chung. Tên file, vị trí thư mục và cách triển khai cụ thể phải theo cấu trúc thực tế của repository.

## 4.2. Quy chuẩn code chung

- Đọc code và cách tổ chức hiện có trước khi thêm mới.
- Đặt tên biến, hàm, component và file thể hiện đúng mục đích.
- Một hàm hoặc component nên tập trung vào một trách nhiệm chính.
- Tránh lặp lại logic; cân nhắc tách hàm hoặc tái sử dụng phần dùng chung khi phù hợp.
- Không viết code khó hiểu chỉ để rút ngắn số dòng.
- Không để lại code chết, log debug hoặc comment không còn đúng.
- Không tự ý thay đổi cấu hình, dependency hoặc kiến trúc nếu chưa trao đổi với nhóm.
- Dùng formatter và linter theo cấu hình chung của repository; không tự tạo quy tắc riêng gây khác biệt giữa các thành viên.

## 4.3. Common Components (Thành phần giao diện dùng chung)

Common Components là các thành phần giao diện có thể được sử dụng ở nhiều màn hình, ví dụ Button, Input, Modal, Table, Loading, Pagination hoặc Confirm Dialog.

Nguyên tắc sử dụng:

- Kiểm tra component dùng chung hiện có trước khi tạo component mới.
- Nếu component hiện có đáp ứng nhu cầu, ưu tiên tái sử dụng thay vì viết lại.
- Component dùng chung cần có giao diện (props) rõ ràng, tên dễ hiểu và hành vi nhất quán.
- Không đưa nghiệp vụ riêng của một màn hình vào component dùng chung nếu điều đó làm component phụ thuộc vào module cụ thể.
- Chỉ bổ sung props cần thiết; tránh tạo quá nhiều tùy chọn khó sử dụng.
- Khi sửa component dùng chung, kiểm tra các màn hình khác đang sử dụng nó.

Ví dụ: nếu nhiều màn hình đều cần nút xác nhận, nên dùng một Button chung với các props phù hợp thay vì mỗi màn hình tự định nghĩa một nút có hành vi và giao diện khác nhau.

Vị trí và danh sách Common Components chính thức: cập nhật theo thư mục component thực tế của dự án.

## 4.4. Middlewares (Xử lý trung gian ở Backend)

Middleware là hàm được thực thi trong quá trình xử lý request, trước khi request đến controller hoặc trước khi response được gửi về. Middleware thường dùng cho các nhiệm vụ dùng chung như:

- Xác thực người dùng (Authentication).
- Kiểm tra quyền truy cập (Authorization).
- Kiểm tra dữ liệu đầu vào (Validation), nếu nhóm tổ chức theo cách này.
- Ghi log request hoặc xử lý lỗi tập trung.

Nguyên tắc:

- Chỉ đặt logic phù hợp với vai trò trung gian vào Middleware.
- Middleware xác thực cần kiểm tra thông tin đăng nhập hợp lệ trước khi cho phép truy cập tài nguyên được bảo vệ.
- Middleware phân quyền cần kiểm tra vai trò/quyền của người dùng; không chỉ dựa vào việc người dùng đã đăng nhập.
- Không lặp lại cùng một logic xác thực hoặc phân quyền trong nhiều route nếu có thể dùng middleware chung.
- Thứ tự gắn middleware phải hợp lý; ví dụ xác thực trước khi kiểm tra quyền.
- Không trả về thông tin nội bộ nhạy cảm trong thông báo lỗi.

Không phải mọi xử lý nghiệp vụ đều nên đặt trong Middleware. Nghiệp vụ như tạo đơn hàng hoặc cập nhật tồn kho nên được tổ chức ở tầng xử lý nghiệp vụ phù hợp.

## 4.5. Services (Tầng xử lý nghiệp vụ)

Service là nơi tổ chức các logic nghiệp vụ có thể được gọi từ nhiều controller hoặc nhiều luồng xử lý.

Ví dụ trong Plant Management:

- Product Service: xử lý nghiệp vụ sản phẩm/cây cảnh.
- Inventory Service: xử lý nghiệp vụ tồn kho và biến động kho.
- Purchase Service: xử lý nhập hàng và nhà cung cấp.
- Order Service: xử lý đơn hàng và bán hàng.

Nguyên tắc:

- Controller nên tập trung tiếp nhận request, gọi Service và trả response.
- Logic nghiệp vụ quan trọng nên được tổ chức tập trung, tránh viết trùng trong nhiều controller.
- Service cần kiểm tra các điều kiện nghiệp vụ trước khi ghi dữ liệu.
- Các thao tác liên quan nhiều bản ghi cần cân nhắc transaction để tránh dữ liệu cập nhật dở dang.
- Không để Service phụ thuộc trực tiếp vào chi tiết giao diện Frontend.

Tên Service và phạm vi trách nhiệm phải thống nhất với cách tổ chức Backend thực tế.

## 4.6. API và xử lý dữ liệu

- Endpoint cần có tên và phương thức HTTP thể hiện đúng mục đích.
- Thống nhất cách đặt URL, cấu trúc request và response giữa các module.
- Kiểm tra dữ liệu đầu vào ở phía Backend; không chỉ dựa vào kiểm tra trên giao diện.
- Trả status code phù hợp với kết quả xử lý.
- Thông báo lỗi cần đủ để phía gọi API hiểu vấn đề nhưng không làm lộ thông tin nội bộ.
- Không gửi dữ liệu nhạy cảm hoặc trường không cần thiết về Frontend.
- Với chức năng liên quan cửa hàng, cần kiểm tra dữ liệu thuộc đúng cửa hàng mà người dùng được phép truy cập; không chỉ dựa vào ID do client gửi lên.

## 4.7. Database và tính nhất quán dữ liệu

- Thay đổi cấu trúc Database cần được trao đổi và ghi nhận bằng migration hoặc cách quản lý schema mà nhóm đang sử dụng.
- Không tự ý sửa dữ liệu production hoặc chia sẻ thông tin kết nối Database.
- Thiết kế quan hệ và ràng buộc dữ liệu phù hợp với nghiệp vụ.
- Các nghiệp vụ như nhập kho, xuất kho, bán hàng cần bảo đảm số liệu tồn kho nhất quán.
- Khi thao tác nhiều bảng có liên quan, cân nhắc transaction và xử lý lỗi để tránh cập nhật một phần.

## 4.8. Kiểm thử và Code Review

Trước khi tạo PR:

- Kiểm tra chức năng theo các tiêu chí chấp nhận của Issue.
- Chạy các bài test, lint và build mà dự án đã cấu hình.
- Kiểm tra trường hợp dữ liệu hợp lệ, dữ liệu rỗng và dữ liệu không hợp lệ phù hợp với chức năng.
- Kiểm tra quyền truy cập đối với các chức năng có phân quyền.
- Không đánh dấu hoàn thành nếu còn lỗi đã biết ảnh hưởng đến yêu cầu chính.

Khi review PR, cần xem xét:

- Code có đúng yêu cầu không?
- Có tuân thủ cấu trúc và quy chuẩn chung không?
- Có thể tái sử dụng Common Components, Middleware hoặc Service hiện có không?
- Có xử lý lỗi và dữ liệu đầu vào phù hợp không?
- Có ảnh hưởng đến chức năng hoặc module khác không?
- Có kiểm thử hoặc minh chứng phù hợp không?

## 4.9. Bảo mật và thông tin cấu hình

- Không commit mật khẩu, token, API key hoặc thông tin kết nối thật vào Git.
- Dùng biến môi trường theo cách dự án cấu hình; cung cấp file mẫu như `.env.example` nếu phù hợp, không đưa giá trị bí mật vào file mẫu.
- Không tin tưởng dữ liệu gửi từ trình duyệt; Backend phải kiểm tra lại dữ liệu và quyền.
- Không hiển thị mật khẩu hoặc thông tin nhạy cảm trong log.
- Chỉ cấp quyền truy cập cần thiết cho từng vai trò.
- Khi phát hiện thông tin bí mật đã bị commit, cần báo ngay cho người phụ trách để xử lý; xóa dòng trong commit mới không đảm bảo bí mật cũ không còn trong lịch sử Git.

## 4.10. Cập nhật quy chuẩn

Khi nhóm bổ sung Common Components, Middleware, Service hoặc thay đổi cấu trúc codebase:

1. Thảo luận và thống nhất cách tổ chức.
2. Cập nhật code theo quyết định chung.
3. Bổ sung tài liệu và ví dụ sử dụng nếu cần.
4. Thông báo cho thành viên để áp dụng thống nhất.

Danh sách component, middleware, service và API cụ thể cần được bổ sung sau khi đối chiếu repository thực tế.
