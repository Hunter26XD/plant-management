# 3. Quy trình xử lý Merge Conflict

## 3.1. Merge Conflict là gì?

Merge Conflict (xung đột khi hợp nhất mã nguồn) xảy ra khi Git không thể tự xác định cách kết hợp các thay đổi từ nhiều nhánh. Thường gặp khi nhiều thành viên sửa cùng một đoạn trong cùng file hoặc một người chỉnh sửa file trong khi nhánh khác cũng thay đổi file đó.

Conflict không có nghĩa repository bị hỏng. Đây là tình huống cần thành viên kiểm tra và quyết định nội dung cuối cùng.

## 3.2. Nguyên nhân thường gặp

- Hai nhánh cùng sửa một dòng hoặc một vùng code.
- Một nhánh sửa nội dung, nhánh khác xóa hoặc di chuyển nội dung đó.
- Nhánh làm việc chưa cập nhật trong thời gian dài.
- Nhiều thành viên cùng chỉnh sửa file cấu hình, route, component dùng chung hoặc file khai báo kiểu dữ liệu.
- Thay đổi lớn được tích hợp vào nhánh nền trong lúc thành viên vẫn làm việc trên code cũ.

## 3.3. Nguyên tắc xử lý

- Đọc và hiểu cả hai phần thay đổi trước khi chọn nội dung.
- Không chọn toàn bộ “Current” hoặc “Incoming” một cách máy móc.
- Không xóa code của thành viên khác nếu chưa hiểu ảnh hưởng.
- Nếu hai thay đổi đều cần thiết, kết hợp chúng thành một phiên bản hợp lý.
- Nếu không xác định được logic đúng, trao đổi với người tạo thay đổi hoặc người phụ trách module.
- Không dùng `git push --force` để xử lý conflict. Chỉ sử dụng thao tác ghi đè lịch sử khi nhóm đã thống nhất và người thực hiện hiểu rõ ảnh hưởng.

## 3.4. Các bước xử lý khi Merge

Giả sử nhánh nền là `develop` và nhánh đang làm là `feature/123-product-management`:

**Bước 1: Kiểm tra trạng thái**

```bash
git status
git branch
```

Nếu đang có thay đổi chưa commit, cần lưu lại bằng commit hoặc stash phù hợp trước khi tiếp tục.

**Bước 2: Cập nhật thông tin nhánh từ remote**

```bash
git fetch origin
```

**Bước 3: Đưa thay đổi mới nhất của nhánh nền vào nhánh làm việc**

```bash
git switch feature/123-product-management
git merge origin/develop
```

Thay `develop` bằng nhánh nền thực tế của nhóm.

**Bước 4: Xác định file bị conflict**

Git sẽ thông báo các file cần xử lý. Mở từng file và tìm các dấu phân cách:

```text
<<<<<<< HEAD
Nội dung ở nhánh hiện tại
=======
Nội dung từ nhánh được hợp nhất
>>>>>>> origin/develop
```

Ý nghĩa:

- `<<<<<<< HEAD`: bắt đầu phần nội dung ở nhánh hiện tại.
- `=======`: phân cách hai phần thay đổi.
- `>>>>>>> ...`: kết thúc phần nội dung từ nhánh được hợp nhất.

**Bước 5: Chỉnh sửa nội dung cuối cùng**

Đọc hai phần, đối chiếu yêu cầu và chọn hoặc kết hợp logic phù hợp. Sau khi xử lý, xóa toàn bộ các dấu phân cách conflict. File phải là code hợp lệ.

**Bước 6: Đánh dấu đã xử lý và hoàn tất Merge**

```bash
git add <ten-file>
git status
git commit
```

Với thao tác `git merge`, nếu Git đã tạo sẵn thông điệp merge thì `git commit` sẽ hoàn tất merge bằng thông điệp đó; có thể chỉnh sửa thông điệp nếu cần.

**Bước 7: Kiểm tra và Push**

```bash
# Chạy test/lint/build phù hợp với dự án
git push
```

Chỉ Push sau khi đã kiểm tra kết quả xử lý conflict.

## 3.5. Nếu nhóm sử dụng Rebase

Rebase có quy trình hoàn tất khác Merge. Khi đang rebase và gặp conflict:

```bash
git status
# Chỉnh sửa các file conflict
git add <ten-file>
git rebase --continue
```

Lặp lại nếu Git tiếp tục báo conflict. Nếu cần hủy toàn bộ quá trình rebase:

```bash
git rebase --abort
```

Sau rebase, lịch sử commit của nhánh có thể đã thay đổi. Nếu nhánh đã Push lên remote, hãy trao đổi với nhóm trước khi cập nhật remote; không tự ý force push. Nhóm cần thống nhất rõ khi nào dùng Merge và khi nào dùng Rebase.

## 3.6. Kiểm tra sau khi xử lý

- Kiểm tra không còn dấu `<<<<<<<`, `=======`, `>>>>>>>` trong file code.
- Chạy ứng dụng, test, lint hoặc build theo cấu hình dự án.
- Kiểm tra các chức năng liên quan đến file vừa sửa.
- Xem lại `git diff` để chắc chắn không vô tình xóa hoặc lặp code.
- Thông báo cho người liên quan nếu đã phải thay đổi logic của phần code họ phụ trách.

## 3.7. Cách hạn chế Conflict

- Cập nhật nhánh nền thường xuyên theo quy ước nhóm.
- Chia Task rõ ràng, hạn chế nhiều người sửa cùng một file.
- Trao đổi trước khi chỉnh sửa Common Components, cấu hình, route hoặc module dùng chung.
- Tạo PR sớm khi phần việc đã đủ để review.
- Giữ phạm vi commit nhỏ và tập trung.
