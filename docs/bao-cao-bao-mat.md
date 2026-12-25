# Báo cáo kiểm thử bảo mật

**Lượt 1, 25/12/2026**, trước khi công khai R1. Phạm vi và cách thử theo [SPEC 10](spec/10-bao-mat.md), 18 nhóm theo `CHECKLIST_PENTEST.docx`.

- **Nơi thử:** máy cá nhân. API thật nối Postgres tạm bằng đúng tài khoản `api`, web chạy bằng `next start`, khóa ký token và dữ liệu đều giả.
- **Không thử trên** Netlify, Render, OpenAQ, Open-Meteo, Google.
- **Kết quả:** 70 phép thử tự động, thêm phần thử bằng Chrome và đọc code. Tìm thấy 3 lỗi (1 vừa, 2 thấp), đã sửa và thử lại. Không có lỗi mức cao.
- "Đạt" nghĩa là các phép thử ghi ở đây không tìm ra lỗi, không có nghĩa là hệ thống an toàn tuyệt đối.

## 18 nhóm

| # | Nhóm | Đã thử | Kết quả |
| --- | --- | --- | --- |
| 1 | Information Gathering | Liệt kê endpoint từ code (20 đường dẫn) và từ JS của web (0, vì trang dựng sẵn ở máy chủ); xem header | **Đạt.** API có header `server: uvicorn`, không có số phiên bản |
| 2 | Authentication | 13 kiểu token giả: hết hạn, khóa khác, `alg=none`, HS256 bằng khóa công khai, sai `iss`, sai `aud`, sửa `sub`, thiếu trường; token đúng nhưng tài khoản không tồn tại | **Đạt** ở API, đều trả 401. **Chưa thử** đăng nhập Google thật |
| 3 | Authorization | Khách, thành viên, tài khoản bị khóa gọi 8 đường quản trị; khách và tài khoản bị khóa gọi 6 đường tài khoản; đọc, sửa ngưỡng người khác | **Đạt** ở API: 401 hoặc 403 ở mọi ô. **Chưa thử** trên giao diện vì chưa có trang đăng nhập |
| 4 | Session Management | Chỉ gửi cookie; khóa tài khoản rồi dùng lại token cũ; `Cache-Control` | **Đạt:** cookie bị bỏ qua (401), khóa có tác dụng ngay (403), `no-store`. **Chưa thử** token còn dùng được bao lâu sau khi đăng xuất |
| 5 | Injection | 13 chuỗi lạ × 4 chỗ nhận tham số; ô tìm tài khoản; `pg_sleep`; SQL trong lý do loại số đo; đọc mọi câu SQL trong code | **Đạt:** 52/52 lần trả 422, không câu SQL nào ghép dữ liệu người dùng |
| 6 | Cross-Site Scripting | Mã HTML ở địa chỉ và sau dấu `#`; lưu lý do chứa `<script>` rồi mở các trang bằng Chrome | **Đạt:** không script nào chạy. Trang công khai chưa hiện lý do, lý do chỉ có trong CSV. **Chưa thử** trang quản trị (chưa có) |
| 7 | File Handling | `../`, `.env`, `.git`, tham số lạ ở `export.csv`, `/_next/image`; công thức Excel trong CSV | **Đạt:** 400, 404 hoặc 422; công thức được thêm dấu `'` |
| 8 | Server-Side Vulnerabilities | Tìm trong code mọi lời gọi mạng, đọc XML, pickle, chạy lệnh; ép `/_next/image` gọi địa chỉ trong máy | **Đạt:** chỉ gọi địa chỉ cố định, không dùng các hàm kia |
| 9 | Security Misconfiguration | Header, `Origin` lạ, 5 phương thức lạ, `/docs`, `/openapi.json`; gọi REST của Supabase bằng khóa công khai | **Đã sửa** lỗi 3. Còn lại đạt: đủ 5 header ở mọi trang, không có CORS, Data API đã tắt (503) |
| 10 | Sensitive Data Exposure | Quét khóa trong 24 commit và trong JS đã build; đọc JSON của `/api/admin/users` và nhật ký | **Đạt:** 0 khóa, quản trị không thấy ngưỡng, nhật ký không có email |
| 11 | Cryptography | Kết nối Supabase không TLS bằng cả hai tài khoản, cả hai cổng | **Đạt:** đều bị từ chối. Link web thật: TLS 1.3, chứng chỉ hợp lệ, `http` tự chuyển sang `https` |
| 12 | Business Logic | `UPDATE`, `DELETE`, `TRUNCATE` dự báo và nhật ký bằng cả hai tài khoản DB; hai quản trị hạ quyền nhau cùng lúc 15 lượt; chạy job hai lần | **Đạt:** đều bị chặn, luôn còn ít nhất một quản trị, dự báo không đổi |
| 13 | API Security | Gửi kèm `role`, `locked`, `user_id`; token tự khai là quản trị; `/revalidate` sai mã | **Đạt:** 422, vẫn là thành viên, 401. **Chưa thử** giới hạn theo IP trên Netlify |
| 14 | Client-side Security | Nhúng 3 trang vào iframe; `//ten-mien-khac`; `?next=`; kho lưu trữ của trình duyệt | **Đạt:** iframe bị chặn 3/3, không chuyển ra ngoài, không lưu gì. **Chưa thử** `?next=` ở đăng nhập (chưa có) |
| 15 | Vulnerable Components | `npm audit` trên máy; `pip-audit` trong CI | **Đạt:** không có lỗ hổng đã biết ở ngày thử |
| 16 | Error Handling | Tắt DB; JSON hỏng; ngày cực hạn | **Đã sửa** lỗi 1. Lỗi 500 chỉ có câu chung và mã tra cứu |
| 17 | Logging & Monitoring | Tìm token, email, mật khẩu trong log; xem nhật ký sau khi bị từ chối và sau khi đổi quyền | **Đã sửa** lỗi 2. Nhật ký ghi đủ, gọi liên tục 20 lần chỉ thêm 1 dòng. Không có cảnh báo tự động |
| 18 | Resource Consumption | Vượt giới hạn từng tham số; thân trên 10 KB, cả kiểu chunked; 200 lần gọi bằng 20 luồng; 50 token có `kid` lạ | **Đạt trên máy:** 422, 413; 200/200 lần thành công; `kid` lạ không làm API gọi dồn ra ngoài |

## Lỗi đã tìm thấy

| # | Lỗi | Mức | Cách sửa | Thử lại |
| --- | --- | --- | --- | --- |
| 1 | `export.csv` với `to=9999-12-31` làm API lỗi 500, vì cộng thêm một ngày thì tràn | Vừa | Từ chối ngày đó khi kiểm tra tham số | Trả 422, có test |
| 2 | Log truy cập ghi cả phần sau dấu `?`, nên email quản trị gõ vào ô tìm nằm lại trong log của nơi chạy API | Thấp | Log chỉ ghi đường dẫn | Không còn email, có test |
| 3 | Phản hồi của `/api/*` thiếu `X-Content-Type-Options` | Thấp | API gắn `nosniff` vào mọi phản hồi, kể cả lỗi | Có ở 200, 404, 413, 500, có test |

## Rủi ro chấp nhận

- CSP cho phép `'unsafe-inline'` với script. Cách chặt hơn làm mất trang dựng sẵn.
- Gọi thẳng địa chỉ Render thì không qua giới hạn theo IP của Netlify. Ai đó có thể làm API chậm hoặc hết giờ miễn phí; trang công khai vẫn mở được vì đã dựng sẵn.
- `/api/*` chỉ có `nosniff`, không có 4 header còn lại, vì trả JSON và CSV chứ không phải trang web.
- Lỗi và đăng nhập bất thường chưa có cảnh báo tự động, phải tự xem nhật ký.

## Chưa thử

Làm ở lượt 2, sau khi có đăng nhập và trang quản trị: đăng nhập Google thật, đăng xuất, `?next=`, XSS ở trang quản trị. Giới hạn theo IP trên Netlify cũng chưa thử, vì muốn thử phải gọi dồn dập lên máy chủ của họ.

## Xem trên link thật, 25/12/2026

Chỉ mở như người dùng thường ở https://hanoi-pm25.netlify.app: đủ 5 header, `/revalidate` không mã hoặc sai mã trả 401, `/api/me` trả 401,
`/docs` trả 404, file nội bộ của bản dựng trả 404, Chrome không báo lỗi ở ba trang.
