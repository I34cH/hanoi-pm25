# Giai đoạn A: Nền (R1)

### A1. Tạo repo và cấu trúc thư mục [Bạn]
- **Mục tiêu:** Có repo GitHub công khai, không lộ bí mật.
- **File:** `.gitignore`, `.env.example`, `backend/`, `database/migrations/`, `database/local/`, `frontend/`
- **Làm gì:**
  1. (Tùy chọn, theo kế hoạch cũ) đổi tên thư mục dự án thành `hanoi-pm25`.
  2. Viết `.gitignore` chặn `.env`, môi trường ảo, `node_modules`, `.next`.
  3. Viết `.env.example` chỉ có tên biến, không có giá trị.
  4. Tạo repo GitHub công khai, bật luật cho `main` và `dev` theo [CONTRIBUTING](../../CONTRIBUTING.md). Phần "CI phải xanh" bật sau E6.
- **Xong khi:**
  - `git status` không liệt kê `.env`.
  - Tìm trong các file sẽ commit không thấy khóa thật nào.
- **Yêu cầu:** Không có (việc nền).
- **Phụ thuộc:** Không.

### A2. Postgres cục bộ, cấu hình và kết nối DB
- **Mục tiêu:** Python kết nối được Postgres chạy trên máy.
- **File:** `compose.yaml`, `backend/requirements.txt`, `backend/requirements-pipeline.txt`, `backend/app/config.py`, `backend/app/db.py`
- **Làm gì:**
  1. Xem tài liệu hiện hành của Docker Compose, image PostgreSQL và thư viện kết nối trước khi cài.
  2. `compose.yaml` chỉ có PostgreSQL 16, mở ở cổng 5433.
  3. `config.py` đọc biến môi trường. Thiếu biến thì báo đúng tên biến.
  4. `db.py` mở kết nối từ `DATABASE_URL`, phiên làm việc dùng giờ UTC, bắt buộc TLS khi DB không nằm trên máy mình.
  5. Mỗi file yêu cầu có file khóa phiên bản đi kèm. `requirements.txt` chỉ cho API (không có pandas, scikit-learn). `requirements-pipeline.txt` gồm file đó cộng thư viện của job và test.
- **Xong khi:**
  - Chạy được Postgres ở cổng 5433 và Python truy vấn được `SELECT 1`.
  - Bỏ `DATABASE_URL` thì chương trình dừng và in tên biến này.
  - Chuỗi kết nối tới máy khác mà không TLS thì không kết nối.
  - Sai mật khẩu hoặc DB tắt thì báo lỗi, không in mật khẩu.
- **Yêu cầu:** FR50, FR52
- **Phụ thuộc:** A1

### A3. Migration 001
- **Mục tiêu:** Tạo schema `app` với 4 bảng dữ liệu, dự báo và loại số đo đúng như SPEC 03.
- **File:** `database/migrations/001_init.sql`
- **Làm gì:**
  1. Chép 4 bảng `measurements`, `weather_forecasts`, `forecasts`, `measurement_exclusions` từ [SPEC 03](../spec/03-database.md), tất cả trong schema `app`, không dùng `public`.
  2. Chạy file trên một DB trống.
  3. Ghi vào đầu file lệnh dùng để chạy migration.
- **Xong khi:**
  - Tạo được 4 bảng trên DB trống, cả 4 ở schema `app`.
  - `reason` rỗng hoặc `source` khác `auto`, `admin` bị từ chối; `restored` mặc định là false.
  - Chèn `pm25` âm, `lead_day` bằng 4, hoặc `model` lạ đều bị DB từ chối.
  - Chèn trùng khóa chính bị từ chối.
- **Yêu cầu:** FR1, FR3, FR6, FR51
- **Phụ thuộc:** A2

### A4. Bộ khung test
- **Mục tiêu:** `pytest` chạy trên một DB test riêng, sạch ở mỗi lần chạy.
- **File:** `backend/tests/conftest.py`, `backend/tests/test_db.py`, `backend/requirements-pipeline.txt`
- **Làm gì:**
  1. Xem tài liệu hiện hành của pytest trước khi cài và cấu hình.
  2. Fixture tạo DB test, chạy mọi file trong `database/migrations/` theo thứ tự.
  3. Mỗi test bắt đầu với bảng trống.
  4. Viết test kiểm tra các ràng buộc ở A3.
- **Xong khi:**
  - `pytest` qua trên máy.
  - Chạy hai lần liên tiếp vẫn qua.
  - Fixture từ chối chạy nếu DB test trùng DB thật.
- **Yêu cầu:** Không có (việc nền).
- **Phụ thuộc:** A3
