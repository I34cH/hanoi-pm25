# Giai đoạn E: Chạy tự động (R1)

**Làm xong giai đoạn này trước khi làm web.** Lịch sử dự báo thật chỉ tích lũy từ ngày job chạy và không thể làm bù.
Giai đoạn này **không cần chọn nơi deploy**: job dùng DB tạm trong GitHub Actions, dự báo được giữ ở nhánh `forecast-log`.
Vận hành: [SPEC 08](../spec/08-van-hanh.md). Bảo mật: [SPEC 10](../spec/10-bao-mat.md).

### E1. Nạp lại dự báo cũ từ `forecasts.csv`
- **Mục tiêu:** Job chạy được với DB tạm, chưa cần thuê DB nào.
- **File:** `backend/app/forecast/log.py`, `backend/tests/test_forecast_log.py`
- **Làm gì:**
  1. Lệnh `restore` đọc `forecasts.csv` rồi thêm vào bảng `forecasts`, dùng `ON CONFLICT DO NOTHING`, giữ nguyên `created_at`.
  2. Dùng lại lệnh này trên máy để web hiện lịch sử chạy thật.
- **Xong khi:**
  - Test chạy hai lần số dòng không đổi.
  - Test dự báo đã có trong DB không bị ghi đè.
  - Test chưa có file (ngày đầu tiên) thì bỏ qua; file hỏng hoặc thiếu cột thì dừng và báo lỗi.
- **Yêu cầu:** FR53
- **Phụ thuộc:** A3, D3

### E2. Tài khoản `pipeline` và `api` trên DB cục bộ
- **Mục tiêu:** Mỗi nơi dùng một tài khoản riêng, không ai sửa được dự báo.
- **File:** `database/roles.sql`, `backend/tests/test_roles.py`
- **Làm gì:**
  1. Xem tài liệu hiện hành của PostgreSQL về role và `GRANT`.
  2. Tạo `pipeline` và `api` theo bảng quyền trong SPEC 03 cho 4 bảng của R1. `measurement_exclusions`: `pipeline` đọc và chỉ thêm, `api` chỉ đọc.
  3. Không ghi mật khẩu vào file.
- **Xong khi:**
  - Test `api` không thêm, sửa, xóa được bảng nào.
  - Test `UPDATE` và `DELETE` trên `forecasts` bị từ chối với cả hai tài khoản.
  - Test `pipeline` không `UPDATE`, `DELETE` được `measurement_exclusions`.
- **Yêu cầu:** FR8, FR52
- **Phụ thuộc:** A3, A4

### E3. Secrets trên GitHub [Bạn]
- **Mục tiêu:** Job đọc được khóa mà khóa không nằm trong code.
- **File:** `.env.example`
- **Làm gì:**
  1. Xem tài liệu hiện hành về GitHub Actions Secrets.
  2. Thêm `OPENAQ_API_KEY`. `DATABASE_URL` của DB thật để tới H6.
  3. Cập nhật tên biến trong `.env.example`.
- **Xong khi:**
  - Secret hiện trong trang cài đặt của repo.
  - Không có giá trị thật trong repo.
- **Yêu cầu:** FR50
- **Phụ thuộc:** A1

### E4. Job hằng ngày
- **Mục tiêu:** Mỗi sáng tự nạp dữ liệu và phát hành dự báo.
- **File:** `.github/workflows/daily.yml`
- **Làm gì:**
  1. Xem tài liệu hiện hành của GitHub Actions (cron, chạy tay, bảo mật workflow).
  2. Cron `17 23 * * *` (UTC, là 06:17 giờ Hà Nội), thêm nút chạy tay.
  3. Ghim mọi action theo mã commit đầy đủ; quyền mặc định chỉ `contents: read`.
  4. Bật PostgreSQL 16 tạm trong job, chạy migration, nạp toàn bộ lịch sử số đo, rồi `restore` dự báo cũ (E1).
     Cài từ file khóa của `requirements-pipeline.txt`. `ingest` rồi `forecast`; `ingest` lỗi thì dừng, job báo đỏ.
  5. `forecast` thoát mã 3 thì job báo đỏ, nhưng các bước sau vẫn chạy.
- **Xong khi:**
  - Chạy tay thành công, sáng hôm sau có dự báo mới mà không bấm gì.
  - Log không lộ khóa.
  - Đặt sai khóa OpenAQ một lần: job báo đỏ và không phát hành.
  - Thử cho `forecast` thoát mã 3: job báo đỏ.
  - Chạy tay lần hai trong ngày: dự báo đã có không đổi.
- **Yêu cầu:** FR2, FR6, FR7, FR8, FR50, SC2
- **Phụ thuộc:** D3, E1, E2, E3

### E5. Sao lưu dự báo vào nhánh `forecast-log`
- **Mục tiêu:** Mỗi dự báo đã phát hành có một bản công khai ngoài DB.
- **File:** `backend/app/forecast/log.py`, `.github/workflows/daily.yml`, `backend/tests/test_forecast_log.py`
- **Làm gì:**
  1. Sau `forecast`, ghi thêm vào `forecasts.csv` ở nhánh `forecast-log` mọi dòng `forecasts` còn thiếu trong file.
  2. Chỉ thêm dòng, không sửa dòng cũ.
  3. Chỉ job của bước này có `contents: write`.
  4. Bước lỗi thì job báo đỏ, không chặn bước sau.
  5. Chỉ chạy bước này trên nhánh `main`.
- **Xong khi:**
  - Sau một lần chạy, nhánh `forecast-log` có đủ dòng như DB.
  - Test chạy hai lần không thêm dòng trùng.
  - Test lỡ một ngày thì lần sau ghi bù.
  - Test dòng cũ trong file không bị ghi đè dù DB khác đi.
  - Các bước khác vẫn chỉ có `contents: read`.
- **Yêu cầu:** FR53, FR50
- **Phụ thuộc:** E4

### E6. CI chạy test và quét phụ thuộc [P]
- **Mục tiêu:** Mỗi lần đẩy code thì test, kiểm tra thư viện và quét khóa tự chạy.
- **File:** `.github/workflows/ci.yml`
- **Làm gì:**
  1. Xem tài liệu hiện hành về service PostgreSQL, `pip-audit` và công cụ quét khóa bí mật.
  2. Chạy `pytest` với PostgreSQL 16.
  3. Chạy `pip-audit` và quét khóa bí mật. (`npm audit` thêm ở G1.)
  4. Ghim action theo mã commit đầy đủ, chỉ `contents: read`, không đưa khóa thật vào CI.
- **Xong khi:**
  - CI xanh với code hiện tại.
  - Thử một test sai thì CI đỏ.
  - Thử commit một khóa giả trên nhánh nháp: CI đỏ.
- **Yêu cầu:** FR50
- **Phụ thuộc:** A4
