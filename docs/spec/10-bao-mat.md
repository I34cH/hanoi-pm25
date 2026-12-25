# SPEC 10: Bảo mật và kiểm thử

Dựa trên `CHECKLIST_PENTEST.docx` của bạn (18 nhóm) và [OWASP Top 10:2025](https://top10.owasp.org/2025).

## Được phép thử ở đâu

| Nơi | Được không |
| --- | --- |
| **Máy của bạn** (Docker, web chạy bằng `next start`) | Được, đây là nơi làm toàn bộ pentest |
| **Netlify, Render** | **Không.** Chưa đọc quy định của họ về pentest nên coi như không được phép. Trên link thật chỉ xem header, chứng chỉ và thử quyền bằng tay như người dùng bình thường |
| **Dự án Supabase của bạn** | [Được, không cần xin phép](https://supabase.com/docs/guides/security/security-testing.md), trừ gửi dồn dập, từ chối dịch vụ, đụng dự án người khác |
| OpenAQ, Open-Meteo, Google | Không |

## Tài sản cần bảo vệ, xếp theo mức quan trọng

1. Dự báo đã phát hành: mất hoặc bị sửa thì project mất ý nghĩa, và không làm lại được.
2. Khóa bí mật: chuỗi kết nối DB, khóa OpenAQ, mã `/revalidate`.
3. Email và ngưỡng của thành viên.
4. Quyền quản trị.

## Yêu cầu bảo mật

- **FR43** Header trên mọi trang: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`; CSP có `frame-ancestors 'none'`, `connect-src` chỉ gồm web và Supabase.
- **FR44** Giới hạn số lần gọi `/api/*` theo IP bằng [luật trong `netlify.toml`](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/),
  gói nào cũng dùng được. Chỉ đường đi qua web được giới hạn; gọi thẳng địa chỉ Render thì không, ghi vào báo cáo là rủi ro còn lại. Mọi API
  có giới hạn cứng: `days` ≤ 365, CSV ≤ 366 ngày, 50 dòng mỗi trang, thân yêu cầu ≤ 10 KB.
- **FR45** Không bật CORS. Tắt `/docs`, `/redoc`, `/openapi.json` khi chạy thật.
- **FR46** Mọi dữ liệu vào đi qua Pydantic, từ chối trường lạ. SQL luôn truyền tham số. Không dùng
  `dangerouslySetInnerHTML`. Ô chữ trong CSV bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu `'` ở trước, vì Excel có thể
  chạy nó như công thức.
- **FR47** Lỗi 500 chỉ trả câu chung và mã tra cứu. Chi tiết nằm trong log máy chủ, không có token hay chuỗi kết nối.
- **FR48** `/revalidate` so mã bằng hàm có thời gian không đổi, chỉ nhận POST.
- **FR49** Log của nơi chạy API không giữ lâu, nên người đã đăng nhập mà bị từ chối 403 thì ghi vào `audit_log`
  với `action = 'denied'`. Cùng người và cùng đường dẫn thì mỗi phút ghi một dòng, để không ai làm đầy DB.
- **FR50** Có file khóa phiên bản cho cả Python và npm. GitHub Actions ghim theo mã commit đầy đủ, mặc định chỉ
  `contents: read`. CI chạy `pip-audit`, `npm audit` và quét khóa bí mật.
- **FR51** Tắt Data API của Supabase. Bảng nằm trong schema `app`, thu hồi mọi quyền của `anon` và `authenticated`.
- **FR52** Mọi kết nối DB ra ngoài máy bắt buộc TLS, và Supabase bật *Enforce SSL* để từ chối kết nối không mã hóa. Postgres trong Docker trên máy bạn thì không cần. Mỗi nơi dùng tài khoản riêng theo [SPEC 03](03-database.md).
- **FR53** Sau khi phát hành, job ghi thêm dự báo vào `forecasts.csv` ở nhánh `forecast-log`. Đây vừa là bản sao lưu, vừa
  là bằng chứng công khai rằng dự báo có trước số đo. Các cột: `issued_on, target_date, sensor_id,
  model, pm25, lo80, hi80, created_at`. Chỉ bước này được cấp `contents: write`.

CSP cho phép `'unsafe-inline'` với script, vì cách chặt hơn (nonce) buộc Next.js bỏ trang dựng sẵn. Next.js có cách khác
là SRI nhưng còn thử nghiệm. Ghi điểm này là rủi ro chấp nhận, không ghi là "đã an toàn".

## Đối chiếu 18 nhóm của checklist

"Không có bề mặt" nghĩa là hệ thống không có chức năng đó. Vẫn phải xác nhận lại khi pentest.

| # | Nhóm | Ở hệ thống này | Cách thử |
| --- | --- | --- | --- |
| 1 | Information Gathering | FR45. Đường dẫn quản trị không bí mật, dựa vào kiểm tra quyền | Liệt kê endpoint từ code và từ JS của web, so hai danh sách |
| 2 | Authentication | Không có mật khẩu, OTP, quên mật khẩu: Weak Password Policy, Password Reset không có bề mặt. Còn Authentication Bypass, FR22 | Token hết hạn, sai chữ ký, `alg=none`, đổi sang HS256, sai `iss`, sai `aud`, token dự án khác: đều 401 |
| 3 | Authorization | FR23, FR24, FR26: IDOR / BOLA, Privilege Escalation | Chạy từng dòng của ma trận PRD 03 với khách, thành viên, tài khoản bị khóa, quản trị |
| 4 | Session Management | Supabase quản lý phiên. FR22, FR24, FR25: Session Management, JWT, CSRF | Khóa tài khoản rồi dùng token cũ; gọi API chỉ bằng cookie phải 401; ghi lại token còn hạn bao lâu sau đăng xuất |
| 5 | Injection | FR46: SQL Injection. NoSQL, LDAP, OS Command Injection, SSTI không có bề mặt | Ký tự đặc biệt ở `q`, `days`, `from`, `reason`; tìm chuỗi SQL ghép tay trong code |
| 6 | Cross-Site Scripting (XSS) | FR43, FR46. Lý do loại số đo là chữ do người nhập và hiện công khai | Lưu lý do chứa thẻ HTML, xem ở `/du-lieu` và trang quản trị |
| 7 | File Handling | Không nhận file tải lên. Unrestricted File Upload, Path Traversal / LFI / RFI không có bề mặt. CSV là dữ liệu công khai | Tham số lạ ở `export.csv`; công thức Excel trong lý do |
| 8 | Server-Side Vulnerabilities | Máy chủ chỉ gọi địa chỉ cố định (SSRF), không đọc XML (XXE), không dùng pickle hay joblib (Insecure Deserialization) | Tìm trong code mọi lời gọi mạng và hàm đọc dữ liệu |
| 9 | Security Misconfiguration | FR43, FR45, FR51: Missing Security Headers, CORS | Kiểm tra header; `Origin` lạ; phương thức HTTP lạ; gọi REST của Supabase bằng khóa công khai phải bị từ chối |
| 10 | Sensitive Data Exposure | Sensitive Information Disclosure, Exposed Credentials / Secrets. PRD 03: quản trị không thấy ngưỡng | Quét khóa trong toàn bộ lịch sử git và trong JS đã build; đọc kỹ JSON của `/api/admin/users` |
| 11 | Cryptography | FR52. Netlify, Render và Supabase lo HTTPS: SSL/TLS Weakness | Kiểm tra chứng chỉ; thử kết nối DB không TLS phải bị từ chối |
| 12 | Business Logic | FR8, FR28, bảng `forecasts` chỉ thêm: Business Logic, Race Condition | Hai quản trị cùng hạ quyền nhau một lúc; chạy job hai lần; `UPDATE forecasts` bằng cả hai tài khoản DB |
| 13 | API Security | FR23, FR26, FR44, FR46: BFLA (Broken Function Level Authorization), Mass Assignment | Gửi kèm `role`, `locked`, `user_id` vào `PUT /api/me/alert`: phải 422 |
| 14 | Client-side Security | FR21, FR43: Clickjacking, Open Redirect. Không dùng WebSocket | Nhúng trang vào iframe; `?next=https://...` ở đăng nhập không có tác dụng |
| 15 | Vulnerable Components | FR50 | `pip-audit`, `npm audit`. Còn lỗi mức cao thì sửa, hoặc ghi lý do chấp nhận |
| 16 | Error Handling | FR47: Improper Error Handling | Tắt DB rồi gọi API; gửi JSON hỏng |
| 17 | Logging & Monitoring | FR37, FR49: Insufficient Logging & Monitoring | Làm một thao tác quản trị và một lần bị từ chối, xem nhật ký; tìm email, token trong log |
| 18 | Resource Consumption | FR44: Brute Force / Rate Limiting, Unrestricted Resource Consumption | Vượt giới hạn từng tham số; thử dồn dập **chỉ trên máy bạn** |

## Đối chiếu OWASP Top 10:2025

| Mã | Yêu cầu |
| --- | --- |
| A01 Broken Access Control | FR23, FR24, FR25, FR26 |
| A02 Security Misconfiguration | FR43, FR45, FR51 |
| A03 Software Supply Chain Failures | FR50 |
| A04 Cryptographic Failures | FR22, FR52 |
| A05 Injection | FR46 |
| A06 Insecure Design | FR8, FR28, FR33, PRD 03 |
| A07 Authentication Failures | FR21, FR22 |
| A08 Software or Data Integrity Failures | FR50, FR53, bảng `forecasts` chỉ thêm |
| A09 Security Logging and Alerting Failures | FR37, FR49 |
| A10 Mishandling of Exceptional Conditions | FR7, FR47 |

## Báo cáo

Kết quả ghi vào [báo cáo bảo mật](../bao-cao-bao-mat.md): mỗi nhóm có cách thử, kết quả, bằng chứng (đã che token và email), mức độ, cách
sửa, kết quả thử lại. Mục không thử được phải ghi "chưa thử", không ghi "đạt". Làm hai lần: trước khi công khai R1 và sau R3.
Lần đầu chưa có đăng nhập và phân quyền nên các nhóm đó ghi "chưa thử". Header và chứng chỉ trên link thật kiểm tra ngay sau khi deploy.
