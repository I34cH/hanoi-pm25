# Giai đoạn D: Mô hình (R1)

Đọc [SPEC 04](../spec/04-mo-hinh.md) và [SPEC 02](../spec/02-du-lieu.md) trước. T là ngày phát hành, horizon h dùng `lead_day = h`.

### D1. Ngày hợp lệ và đặc trưng
- **Mục tiêu:** Tạo bảng đặc trưng cho từng horizon mà không dùng thông tin tương lai.
- **File:** `backend/app/forecast/features.py`, `backend/app/db.py`, `backend/tests/test_features.py`, `backend/requirements-pipeline.txt`
- **Làm gì:**
  1. Xem tài liệu hiện hành của pandas và scikit-learn trước khi cài.
  2. Viết trong `db.py` (không dùng pandas) một hàm đọc số đo của trạm đã bỏ giờ bị loại (`restored = false`). Mọi chỗ tính toán dùng hàm này.
  3. Ngày hợp lệ: ít nhất 18 giờ số đo, chia ngày theo `Asia/Ho_Chi_Minh`. Chỉ tính trung bình cho ngày hợp lệ.
  4. Đặc trưng số đo: trung bình T-1, T-2, 7 ngày đến T-1, 18-24h ngày T-1.
  5. Đặc trưng thời tiết ngày đích lấy đúng `lead_day = h`, theo bảng trong SPEC 04. Thêm sin, cos ngày trong năm.
  6. Thiếu đầu vào thì làm đúng bảng "Khi thiếu dữ liệu đầu vào" trong SPEC 04, cùng một hàm cho backtest và chạy thật.
- **Xong khi:**
  - Test **đổi mọi dữ liệu số đo từ ngày T trở đi mà đặc trưng số đo không đổi**.
  - Test horizon h chỉ đọc `lead_day = h`: đổi các `lead_day` khác thì đặc trưng không đổi.
  - Test T-2 không hợp lệ thì dùng giá trị T-1.
  - Test khoảng 18-24h có 3 giờ thì dùng trung bình T-1, có 4 giờ thì dùng chính nó.
  - Test 7 ngày chỉ có 3 ngày hợp lệ thì dùng giá trị T-1.
  - Test thời tiết ngày đích thiếu giờ thì không có dòng đặc trưng cho mốc đó, mốc khác vẫn có.
  - Test giờ bị loại không vào trung bình; giờ đã khôi phục thì có.
  - Test ngày 18 giờ là hợp lệ, 17 giờ là không.
  - Test giờ 17:00 UTC thuộc ngày hôm sau theo giờ Hà Nội.
- **Yêu cầu:** FR5, FR35
- **Phụ thuộc:** B4

### D2. Backtest
- **Mục tiêu:** Đo sai số của mô hình và cách đoán "giống hôm qua" trên dữ liệu quá khứ.
- **File:** `backend/app/forecast/backtest.py`, `backend/app/forecast/backtest.json`, `backend/tests/test_backtest.py`
- **Làm gì:**
  1. Mỗi horizon một mô hình `StandardScaler` + `RidgeCV`, học trên log(PM2.5); PM2.5 dưới 1 thì lấy bằng 1 trước khi tính log. Đặt hàm huấn luyện ở chỗ D3 dùng lại được.
  2. Từ 2026-03, mỗi tháng huấn luyện bằng dữ liệu có trước tháng đó, rồi dự báo tháng đó.
  3. `persistence` lấy trung bình ngày T-1 cho cả 3 horizon.
  4. Ghi vào `backtest.json`: MAE, độ lệch, số ngày, số ngày vượt 50 bắt được, bỏ sót, báo thừa (so bằng AQI đã làm tròn, dùng F1). Cấu trúc theo phần `backtest` của JSON mẫu trong SPEC 05. Không có CAMS, không báo độ phủ.
  5. Ghi phân vị 10% và 90% của sai số log, riêng từng horizon.
  6. Commit `backtest.json` để job hằng ngày đọc được. Đổi cấu hình trạm thì nạp lại lịch sử và chạy lại backtest.
- **Xong khi:**
  - Test dữ liệu huấn luyện của tháng M chỉ có ngày đích trước ngày 1 của tháng M.
  - Test đổi mọi dữ liệu từ đầu tháng M trở đi thì mô hình huấn luyện cho tháng M không đổi.
  - Test `persistence` và `ridge` được chấm trên cùng tập ngày.
  - Test ngày không hợp lệ không được chấm.
  - Test số đo 0 không gây lỗi log.
  - Test 50,2 µg/m³ không tính là vượt 50.
  - **Đạt SC1** (MAE thấp hơn "giống hôm qua" ít nhất 10% ở cả 3 horizon). Không đạt thì dừng lại xem xét, không chỉnh cách chấm cho đẹp.
- **Yêu cầu:** FR9, US3, SC1
- **Phụ thuộc:** D1, F1

### D3. Phát hành dự báo
- **Mục tiêu:** Một lệnh ghi dự báo 3 ngày của hôm nay vào DB, không bao giờ sửa dự báo cũ.
- **File:** `backend/app/forecast/issue.py`, `backend/tests/test_issue.py`
- **Làm gì:**
  1. `python -m app.forecast.issue` huấn luyện lại rồi dự báo cho T, T+1, T+2. T là ngày hiện tại theo giờ Hà Nội.
  2. Ghi `ridge` (kèm `lo80`, `hi80` từ phân vị trong `backtest.json`), `persistence` và `cams`. Chỉ `ridge` có khoảng 80%.
  3. Lấy CAMS bằng hàm ở B2, lấy trung bình ngày theo giờ Hà Nội (cần ít nhất 18 giờ).
  4. Ghi bằng `ON CONFLICT DO NOTHING`.
  5. Ngày T-1 không hợp lệ thì không phát hành `ridge` và `persistence`, in lý do vào log. Thời tiết ngày đích thiếu giờ thì chỉ bỏ `ridge` của mốc đó.
  6. Không có tham số chọn ngày. Mã thoát 0 khi phát hành đủ, 3 khi thiếu `ridge` ở bất kỳ mốc nào. Chỉ thiếu CAMS thì vẫn 0, kèm cảnh báo trong log.
- **Xong khi:**
  - Test chạy hai lần, lần hai đổi dữ liệu đầu vào: dự báo cũ **không đổi**, kể cả `created_at`.
  - Test thiếu ngày T-1: không có `ridge` và `persistence`, log ghi lý do.
  - Test mã thoát: đủ thì 0; thiếu T-1 hoặc thiếu thời tiết một mốc thì 3, các mốc khác vẫn có `ridge`.
  - Test CAMS chỉ có 17 giờ thì không ghi `cams` cho ngày đó.
  - Test chỉ thiếu CAMS: mã 0 và log có cảnh báo.
  - Test CAMS lỗi hoặc rỗng: vẫn phát hành `ridge` và `persistence`.
  - Test đổi số đo từ ngày T trở đi thì dự báo không đổi.
  - Test truyền tham số ngày thì lệnh báo lỗi.
  - Một lệnh ra dự báo 3 ngày.
- **Yêu cầu:** FR6, FR7, FR8, US1
- **Phụ thuộc:** D2
