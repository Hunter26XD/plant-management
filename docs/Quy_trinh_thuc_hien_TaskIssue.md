# 2. Quy trình thực hiện Task/Issue

## 2.1. Mục đích

Thống nhất cách tiếp nhận, triển khai, kiểm tra và bàn giao một Task/Issue. Quy trình giúp nhóm theo dõi tiến độ, hạn chế sửa trùng code và bảo đảm thay đổi được review trước khi nhập vào nhánh chung.

## 2.2. Tiếp nhận Task/Issue

Trước khi code, thành viên cần:

1. Đọc mô tả Issue và xác định mục tiêu cần hoàn thành.
2. Kiểm tra yêu cầu chức năng, phạm vi thực hiện và tiêu chí chấp nhận (Acceptance Criteria).
3. Xác định các màn hình, API, dữ liệu hoặc module có liên quan.
4. Trao đổi với người giao việc nếu yêu cầu chưa rõ hoặc có điểm mâu thuẫn.
5. Nhận hoặc tự gán người phụ trách và cập nhật trạng thái Issue theo quy ước nhóm.

Không bắt đầu triển khai khi chưa hiểu kết quả cần đạt hoặc khi có phụ thuộc chưa được làm rõ.

## 2.3. Tạo nhánh làm việc

Mỗi Task/Issue nên được thực hiện trên một nhánh riêng, tạo từ nhánh nền mà nhóm quy định.

Ví dụ, nếu nhóm dùng `develop` làm nhánh nền:

```bash
git switch develop
git pull origin develop
git switch -c feature/123-product-management
```

Quy ước tên nhánh đề xuất:

- `feature/ten-chuc-nang`: phát triển chức năng.
- `fix/mo-ta-loi`: sửa lỗi.
- `docs/mo-ta-tai-lieu`: cập nhật tài liệu.
- `refactor/mo-ta`: tái cấu trúc code không đổi hành vi.

Có thể gắn mã Issue vào tên nhánh, ví dụ `feature/123-product-management`. Nếu nhóm sử dụng `main` hoặc nhánh khác làm nhánh nền, hãy thay `develop` bằng nhánh đã thống nhất.

## 2.4. Thực hiện code

Trong quá trình triển khai:

- Đọc code hiện có và quy chuẩn tại tài liệu Codebase Standards trước khi sửa.
- Tái sử dụng Common Components, Services và Middleware hiện có khi phù hợp.
- Chỉ thay đổi các file thuộc phạm vi Task; tránh chỉnh sửa không liên quan.
- Không hard-code thông tin nhạy cảm như mật khẩu, token hoặc khóa API.
- Xử lý các trạng thái thường gặp: đang tải, thành công, dữ liệu rỗng và lỗi.
- Nếu phát sinh yêu cầu ngoài phạm vi, trao đổi và cập nhật Issue trước khi mở rộng công việc.

## 2.5. Kiểm tra trước khi Commit

Trước khi lưu thay đổi, cần:

1. Chạy ứng dụng và kiểm tra chức năng vừa thực hiện.
2. Chạy các lệnh lint, test hoặc build mà dự án đã cấu hình.
3. Kiểm tra các luồng liên quan để tránh làm hỏng chức năng cũ.
4. Xem lại thay đổi bằng `git diff` và `git status`.
5. Loại bỏ log debug, file tạm, dữ liệu thử nghiệm và thông tin bí mật.

Ví dụ:

```bash
git status
git diff
```

## 2.6. Commit và Push

Commit nên thể hiện rõ nội dung thay đổi, viết ngắn gọn và nhất quán.

Ví dụ:

```bash
git add .
git commit -m "feat: add product management"
git push -u origin feature/123-product-management
```

Một số tiền tố có thể thống nhất:

- `feat`: thêm chức năng.
- `fix`: sửa lỗi.
- `docs`: cập nhật tài liệu.
- `refactor`: tái cấu trúc code.
- `test`: thêm hoặc sửa kiểm thử.
- `style`: thay đổi định dạng, không đổi logic.

Nên chia thành các commit có ý nghĩa; tránh một commit chứa quá nhiều thay đổi không liên quan.

## 2.7. Tạo Pull Request (PR)

Sau khi Push, tạo Pull Request trên GitHub:

- Chọn đúng nhánh nguồn (branch vừa làm) và nhánh đích theo quy ước nhóm.
- Đặt tiêu đề mô tả rõ thay đổi.
- Mô tả mục tiêu, phần đã thực hiện và cách kiểm tra.
- Liên kết Issue liên quan, ví dụ `Closes #123` nếu PR sẽ đóng Issue đó khi được merge.
- Đính kèm ảnh hoặc video minh chứng nếu thay đổi giao diện hoặc cần thiết.
- Nêu rõ phần còn hạn chế hoặc chưa hoàn thành (nếu có).

Không tự chọn nhánh đích theo thói quen; phải dùng nhánh tích hợp mà nhóm đã thống nhất.

## 2.8. Review, cập nhật và Merge

- Người review kiểm tra logic, cách tổ chức code, khả năng tái sử dụng, lỗi tiềm ẩn và tiêu chí chấp nhận.
- Người thực hiện tiếp nhận nhận xét, trao đổi khi chưa rõ và cập nhật code trên chính nhánh của PR.
- Sau khi cập nhật, Push commit mới để PR tự cập nhật.
- Chỉ Merge khi PR đáp ứng quy định phê duyệt và các kiểm tra bắt buộc của nhóm.
- Sau khi Merge, kiểm tra thay đổi trên nhánh đích và cập nhật trạng thái Issue.

Không tự Merge PR của mình nếu quy định nhóm yêu cầu người khác review/phê duyệt.

## 2.9. Checklist hoàn thành Task

- [ ] Đã hiểu yêu cầu và tiêu chí chấp nhận.
- [ ] Đã tạo nhánh riêng từ đúng nhánh nền.
- [ ] Code tuân thủ quy chuẩn dự án.
- [ ] Đã chạy kiểm tra phù hợp và xử lý lỗi.
- [ ] Commit có nội dung rõ ràng.
- [ ] Đã Push và tạo PR đúng nhánh đích.
- [ ] PR có mô tả, liên kết Issue và minh chứng khi cần.
- [ ] Đã xử lý review và được phép Merge.
- [ ] Đã kiểm tra sau Merge và cập nhật Issue.
