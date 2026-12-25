# SPEC 06: Đăng nhập và kiểm tra quyền

Quy tắc nghiệp vụ: [PRD 03](../prd/03-phan-quyen.md). Kiểm thử bảo mật: [SPEC 10](10-bao-mat.md).

## Cách đăng nhập

Dùng **Supabase Auth**, chỉ bật **Google**. Người dùng bấm "Đăng nhập bằng Google" với email họ đang có. Lần đầu
thì tài khoản được tạo luôn. Không có mật khẩu, không có form đăng ký, hệ thống không gửi email nào.

| Cách khác | Vì sao chưa làm |
| --- | --- |
| Email và mật khẩu, không gửi mã | Không gửi mã thì không biết email có thật là của người đăng ký. Ai cũng đăng ký được bằng email người khác |
| Mã hoặc liên kết qua email | Cần dịch vụ gửi email |
| GitHub, Microsoft | Bật thêm sau được trong Supabase, chưa ai cần |

## Luồng

```text
Trình duyệt ─> Supabase Auth ─> Google ─> /auth/callback (Next.js) đổi mã lấy phiên
           ─> POST /api/me  : tạo dòng trong app.users nếu chưa có ─> /tai-khoan
Mỗi lần gọi API: header Authorization: Bearer <access token>
           ─> FastAPI kiểm tra chữ ký ─> đọc quyền và trạng thái khóa từ DB
```

Supabase cho biết **người đó là ai**. **Được làm gì** do FastAPI và bảng `app.users` quyết định.

## Yêu cầu

- **FR21** Chỉ bật nhà cung cấp Google trong Supabase, tắt đăng ký bằng email. Sau khi đăng nhập luôn về
  `/tai-khoan`. Không nhận địa chỉ quay về từ tham số, để tránh chuyển hướng tới trang lạ.
- **FR22** FastAPI kiểm tra token bằng khóa công khai (JWKS) của dự án: chữ ký, danh sách thuật toán bất đối xứng cố
  định, `iss`, `aud`, `exp`. Khóa được lưu tạm, không tải lại ở mỗi lần gọi.
- **FR23** Ba hàm phụ thuộc: `token_user` (token hợp lệ, chỉ dùng cho `POST /api/me`), `require_member`, `require_admin`. Router `/api/admin` gắn
  `require_admin` ở cấp router, để thêm endpoint mới không thể quên.
- **FR24** Đọc quyền và trạng thái khóa từ DB ở **mỗi** lần gọi. Không đọc quyền từ token hay `user_metadata`, vì
  người dùng tự sửa được `user_metadata`.
- **FR25** API chỉ nhận token qua header `Authorization`, không đọc cookie. Nhờ vậy trang khác không mượn được phiên
  của người dùng (CSRF).
- **FR26** API của thành viên luôn lấy id từ token, không nhận `user_id` từ trình duyệt.
- **FR27** Cấp quản trị viên đầu tiên bằng `python -m app.accounts.grant_admin <email>`, sau khi người đó đã đăng nhập
  một lần. Không có đúng một tài khoản khớp, hoặc tài khoản đang bị khóa, thì từ chối. Tài khoản Google của quản trị phải bật xác minh hai bước.
- **FR28** Khóa, hạ quyền hoặc tự xóa quản trị viên cuối cùng trả 409. Kiểm tra và ghi trong một transaction có khóa
  dòng, để hai thao tác cùng lúc không lọt qua.
- **FR33** Xóa tài khoản là xóa người dùng trong Supabase, dữ liệu trong `app` mất theo. Token cũ còn hạn cũng không
  tạo lại được tài khoản, vì `app.users.id` tham chiếu `auth.users`. Tài khoản đang bị khóa không tự xóa được, để
  không thể xóa rồi đăng ký lại nhằm thoát khóa.

**Đánh đổi đã biết:** token của Supabase nằm trong cookie mà JavaScript đọc được. Nếu trang dính XSS thì token có thể
bị lấy, dùng được tối đa đến khi hết hạn (mặc định 1 giờ). Vì vậy FR43 và FR46 là bắt buộc.

## Cảnh báo trên web

- **FR29** Thành viên chọn ngưỡng 25, 50, 80 hoặc không đặt, và có thể bật báo sớm. Khi mở web, hệ thống so dự báo
  mới nhất với ngưỡng: bình thường dùng `pm25`, báo sớm dùng `hi80`. Trang chủ dựng sẵn nên trình duyệt tự so; lịch sử ở FR30 do máy chủ tính. Cách so: [SPEC 04](04-mo-hinh.md).
- **FR30** `/tai-khoan` liệt kê những ngày trong 30 ngày qua có dự báo báo trước một ngày vượt ngưỡng, kèm số đo thật.
  Tính lúc xem, không lưu riêng.

## Quản trị

- **FR34** Mỗi bước trong job hằng ngày ghi `pipeline_runs`, kể cả khi lỗi.
- **FR35** Loại và khôi phục số đo theo khoảng giờ. Tính trung bình ngày, huấn luyện và chấm điểm đều bỏ các giờ bị
  loại. Dự báo đã phát hành không đổi.
- **FR36** Danh sách tài khoản tìm theo email, 50 dòng mỗi trang. Nhật ký cũng 50 dòng mỗi trang.
- **FR37** Mọi thay đổi của quản trị ghi `audit_log` trong cùng transaction. Ghi nhật ký lỗi thì thay đổi cũng bị hủy.
