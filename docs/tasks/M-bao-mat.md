# Giai đoạn M: Kiểm thử bảo mật (R1 và R3)

Phạm vi và cách thử từng nhóm: cột "Cách thử" trong [SPEC 10](../spec/10-bao-mat.md). Làm hai lượt: M1-M7 trước khi đưa R1 lên mạng, M8-M16 sau giai đoạn K.

**Luật:**
- Mọi thử chủ động làm trên **máy của bạn** (Docker, web chạy bằng `next start`).
- **Không bao giờ** pentest hay thử tải trên Vercel. Trên link thật chỉ xem header, chứng chỉ, thử quyền bằng tay như người dùng thường.
- Supabase: chỉ dự án của bạn, không gửi dồn dập, không từ chối dịch vụ. Không thử gì trên OpenAQ, Open-Meteo, Google.
- Mục chưa thử được ghi **"chưa thử"**, không bao giờ ghi "đạt".
- Bằng chứng phải che token và email.

## Lượt 1 (trước khi công khai R1)

### M1. Môi trường thử và khung báo cáo
- **Mục tiêu:** Có nơi thử trên máy và báo cáo đủ 18 dòng.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Chạy DB bằng Docker, API, và web bằng `next start`, với dữ liệu và khóa giả.
  2. Lập bảng 18 nhóm, mỗi nhóm có: cách thử, kết quả, bằng chứng, mức độ, cách sửa, thử lại.
  3. Ghi mọi nhóm là "chưa thử". Ghi `'unsafe-inline'` trong CSP là rủi ro chấp nhận.
- **Xong khi:**
  - Bảng đủ 18 nhóm, không ô nào ghi "đạt".
  - Môi trường thử không trỏ tới Supabase thật hay Vercel.
- **Yêu cầu:** SC6
- **Phụ thuộc:** G7, G8, E5

### M2. Lượt 1: thu thập thông tin và quyền
- **Mục tiêu:** Kiểm tra Nhóm 1, 2, 3, 4 trên bản R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Liệt kê endpoint từ code và từ JS của web, so hai danh sách.
  2. Xác nhận R1 không có đăng nhập, phiên, cookie hay endpoint ghi ngoài `/revalidate`.
  3. Phần đăng nhập, quyền, phiên chưa tồn tại thì ghi "chưa thử, có ở R2".
- **Xong khi:**
  - Hai danh sách endpoint khớp, hoặc chênh lệch được giải thích.
  - 4 nhóm có kết quả và bằng chứng.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M1

### M3. Lượt 1: injection, XSS, file, phía máy chủ
- **Mục tiêu:** Kiểm tra Nhóm 5, 6, 7, 8 trên bản R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Gửi ký tự đặc biệt vào `days`, `from`, `to`, `kind`; tìm SQL ghép tay.
  2. Chèn lý do loại chứa thẻ HTML và công thức Excel thẳng vào DB thử, xem ở `/du-lieu` và trong CSV.
  3. Tìm `dangerouslySetInnerHTML`, mọi lời gọi mạng, XML, pickle, joblib.
- **Xong khi:**
  - Không lỗi 500, không chạy được script hay công thức.
  - 4 nhóm có kết quả và bằng chứng.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M1

### M4. Lượt 1: cấu hình, client, header
- **Mục tiêu:** Kiểm tra Nhóm 9, 14 trên bản R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Kiểm tra header, `Origin` lạ, phương thức HTTP lạ, `/docs` và `/openapi.json`.
  2. Nhúng trang vào iframe.
  3. Gọi REST của Supabase (dự án của bạn) bằng khóa công khai, một lần.
- **Xong khi:**
  - REST bị từ chối, iframe bị chặn.
  - 2 nhóm có kết quả và bằng chứng. Phần cần đăng nhập ghi "chưa thử".
- **Yêu cầu:** SC6
- **Phụ thuộc:** M1

### M5. Lượt 1: dữ liệu nhạy cảm, mã hóa, thư viện
- **Mục tiêu:** Kiểm tra Nhóm 10, 11, 15 trên bản R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Quét khóa trong toàn bộ lịch sử git và trong JS đã build.
  2. Thử kết nối Supabase không TLS.
  3. Chạy `pip-audit`, `npm audit`.
- **Xong khi:**
  - Kết nối không TLS bị từ chối.
  - Lỗi mức cao đã sửa, hoặc ghi lý do chấp nhận.
  - Chứng chỉ của link thật ghi "chưa thử" (chưa có link).
- **Yêu cầu:** SC6
- **Phụ thuộc:** M1

### M6. Lượt 1: nghiệp vụ, API, lỗi, log, tài nguyên
- **Mục tiêu:** Kiểm tra Nhóm 12, 13, 16, 17, 18 trên bản R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Chạy job hai lần; `UPDATE forecasts` bằng cả hai tài khoản DB.
  2. Gửi trường lạ, thân yêu cầu trên 10 KB, tham số vượt giới hạn.
  3. Tắt DB rồi gọi API; gửi JSON hỏng; tìm chuỗi kết nối, token trong log.
  4. Thử dồn dập **chỉ trên máy bạn**.
- **Xong khi:**
  - Dự báo không đổi, lỗi 500 chỉ có câu chung và mã tra cứu.
  - 5 nhóm có kết quả; phần cần quyền và giới hạn theo IP trên Vercel ghi "chưa thử".
- **Yêu cầu:** SC6
- **Phụ thuộc:** M1

### M7. Lượt 1: sửa lỗi và chốt
- **Mục tiêu:** Không còn lỗi mức cao trước khi công khai R1.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Lập danh sách lỗi theo mức độ.
  2. Sửa từng lỗi mức cao bằng một task riêng, có test.
  3. Thử lại và ghi kết quả.
- **Xong khi:**
  - Đủ 18 nhóm có kết quả (kể cả "chưa thử" kèm lý do).
  - Không còn lỗi mức cao chưa sửa.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M2, M3, M4, M5, M6

## Lượt 2 (sau R3)

### M8. Lượt 2: chuẩn bị
- **Mục tiêu:** Có môi trường đủ 4 loại người dùng để thử lại từ đầu.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Thêm phần "Lượt 2" với 18 nhóm đều "chưa thử".
  2. Chạy bản R3 trên máy, có khách, thành viên, tài khoản bị khóa, quản trị.
  3. Tạo token thử bằng khóa ký thử trên máy, không dùng token người thật.
- **Xong khi:**
  - Gọi được API bằng cả 4 loại.
  - Kết quả lượt 1 giữ nguyên.
- **Yêu cầu:** SC6
- **Phụ thuộc:** K11, M7

### M9. Lượt 2: xác thực và phiên
- **Mục tiêu:** Kiểm tra Nhóm 2, 4 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Token hết hạn, sai chữ ký, `alg=none`, HS256, sai `iss`, sai `aud`, dự án khác.
  2. Khóa tài khoản rồi dùng token cũ; gọi API chỉ bằng cookie.
  3. Đăng xuất rồi ghi lại token còn dùng được bao lâu.
- **Xong khi:**
  - Mọi token sai nhận 401, cookie nhận 401.
  - Thời gian còn hạn được ghi thành rủi ro, không ghi "đạt" nếu chưa đo.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M8

### M10. Lượt 2: ma trận phân quyền
- **Mục tiêu:** Kiểm tra Nhóm 3 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Chạy từng dòng ma trận PRD 03 với khách, thành viên, tài khoản bị khóa, quản trị.
  2. Thử đọc, sửa dữ liệu người khác bằng cách đổi id.
- **Xong khi:**
  - Mỗi ô của ma trận có kết quả.
  - Không đọc được ngưỡng người khác, không sửa được dự báo.
- **Yêu cầu:** SC6, SC7
- **Phụ thuộc:** M8

### M11. Lượt 2: injection, XSS, file, phía máy chủ
- **Mục tiêu:** Kiểm tra Nhóm 5, 6, 7, 8 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Ký tự đặc biệt ở `q`, `days`, `from`, `reason`.
  2. Lưu lý do chứa thẻ HTML và công thức Excel, xem ở `/du-lieu`, trang quản trị, CSV.
  3. Tìm lại trong code SQL ghép tay, lời gọi mạng, hàm đọc dữ liệu.
- **Xong khi:**
  - Không script hay công thức nào chạy.
  - 4 nhóm có kết quả và bằng chứng.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M8

### M12. Lượt 2: thu thập thông tin, cấu hình, client
- **Mục tiêu:** Kiểm tra Nhóm 1, 9, 14 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. So danh sách endpoint từ code và từ JS.
  2. Header, `Origin` lạ, phương thức lạ, iframe, `?next=` ở đăng nhập.
  3. Trên link thật: chỉ xem header và chứng chỉ.
- **Xong khi:**
  - 3 nhóm có kết quả và bằng chứng.
  - `?next=` không có tác dụng, iframe bị chặn.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M8

### M13. Lượt 2: dữ liệu nhạy cảm, mã hóa, thư viện
- **Mục tiêu:** Kiểm tra Nhóm 10, 11, 15 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Quét khóa trong lịch sử git và JS đã build; đọc kỹ JSON của `/api/admin/users`.
  2. Thử kết nối DB không TLS; xem chứng chỉ link thật.
  3. `pip-audit`, `npm audit`.
- **Xong khi:**
  - JSON không có ngưỡng; JS không có khóa bí mật.
  - 3 nhóm có kết quả.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M8

### M14. Lượt 2: nghiệp vụ và API
- **Mục tiêu:** Kiểm tra Nhóm 12, 13 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Hai quản trị hạ quyền nhau cùng lúc; chạy job hai lần; `UPDATE forecasts` bằng cả hai tài khoản.
  2. Gửi `role`, `locked`, `user_id` vào `PUT /api/me/alert`.
  3. Thành viên gọi mọi endpoint quản trị.
- **Xong khi:**
  - Còn ít nhất một quản trị viên, dự báo không đổi.
  - Trường lạ nhận 422, thành viên nhận 403.
- **Yêu cầu:** SC6, SC7
- **Phụ thuộc:** M8

### M15. Lượt 2: lỗi, log, tài nguyên
- **Mục tiêu:** Kiểm tra Nhóm 16, 17, 18 trên bản R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Tắt DB rồi gọi API; gửi JSON hỏng.
  2. Làm một thao tác quản trị và một lần bị từ chối, xem nhật ký; tìm email, token trong log.
  3. Vượt giới hạn từng tham số; thử dồn dập **chỉ trên máy bạn**.
- **Xong khi:**
  - Nhật ký có cả hai dòng, log không có email hay token.
  - Luật giới hạn theo IP của Vercel chỉ ghi "đạt" nếu đã thấy nó chặn bằng cách dùng được phép, không thì "chưa thử".
- **Yêu cầu:** SC6
- **Phụ thuộc:** M8

### M16. Lượt 2: sửa lỗi và chốt
- **Mục tiêu:** Checklist hoàn tất sau R3.
- **File:** `docs/bao-cao-bao-mat.md`
- **Làm gì:**
  1. Lập danh sách lỗi theo mức độ.
  2. Sửa từng lỗi mức cao bằng task riêng, có test.
  3. Thử lại và ghi kết quả.
- **Xong khi:**
  - Đủ 18 nhóm có kết quả; "chưa thử" kèm lý do.
  - Không còn lỗi mức cao chưa sửa.
- **Yêu cầu:** SC6
- **Phụ thuộc:** M9, M10, M11, M12, M13, M14, M15
