# Giai đoạn F: API công khai (R1)

Đường dẫn, tham số và mã lỗi: [SPEC 05](../spec/05-api.md). Lỗi trả `{"detail": "..."}` bằng tiếng Việt. API công khai chỉ đọc. Luật bảo mật: [SPEC 10](../spec/10-bao-mat.md).

### F1. Hàm tính AQI và mức [P]
- **Mục tiêu:** Đổi PM2.5 trung bình 24h thành AQI, mức và màu đúng bảng.
- **File:** `backend/app/api/aqi.py`, `backend/tests/test_aqi.py`
- **Làm gì:**
  1. Nội suy tuyến tính theo bảng trong [SPEC 04](../spec/04-mo-hinh.md), làm tròn thành số nguyên.
  2. Xét mức theo AQI đã làm tròn (50 là Tốt, 51 là Trung bình).
  3. Hàm "vượt ngưỡng" so bằng AQI đã làm tròn: ngưỡng 25, 50, 80 là AQI 50, 100, 150.
  4. Không import pandas.
  5. Trên 500 µg/m³ thì ghi 500.
- **Xong khi:**
  - Test 55,7 → 110 và 20,3 → 41.
  - Test đủ các mốc 25, 50, 80, 150, 250, 350, 500.
  - Test AQI 50 là Tốt, 51 là Trung bình.
  - Test 50,2 µg/m³ → AQI 100 → Trung bình, **không** tính là vượt 50.
  - Test số âm bị từ chối, số trên 500 µg/m³ cho 500.
- **Yêu cầu:** US1
- **Phụ thuộc:** A4

### F2. Ứng dụng FastAPI và `/health`
- **Mục tiêu:** API chạy được và báo đúng tình trạng DB.
- **File:** `backend/app/main.py`, `backend/app/api/routes.py`, `backend/tests/test_health.py`, `backend/requirements.txt`
- **Làm gì:**
  1. Xem tài liệu hiện hành của FastAPI và cách test trước khi cài.
  2. Tạo app, gắn router, đổi lỗi thành `{"detail": "..."}` tiếng Việt.
  3. API chỉ cần `requirements.txt`, không import pandas hay scikit-learn.
  4. Không bật CORS. Tắt `/docs`, `/redoc`, `/openapi.json` khi chạy thật.
  5. Lỗi 500 chỉ trả câu chung và mã tra cứu; chi tiết vào log máy chủ. Từ chối thân yêu cầu trên 10 KB.
  6. `GET /health` trả 200 khi kết nối được DB, 503 khi không.
- **Xong khi:**
  - Test 200 khi DB chạy.
  - Cài riêng `requirements.txt` trên môi trường sạch thì API khởi động được.
  - Test chế độ chạy thật: 3 đường dẫn tài liệu trả 404, phản hồi không có header CORS.
  - Test lỗi bất ngờ trả mã tra cứu, không có stack trace, token hay chuỗi kết nối, kể cả trong log.
  - Test thân yêu cầu trên 10 KB bị từ chối.
  - Test 503 khi DB không kết nối được, nội dung không lộ chuỗi kết nối.
- **Yêu cầu:** FR10, FR44, FR45, FR47
- **Phụ thuộc:** A4

### F3. Dự báo mới nhất và lịch sử
- **Mục tiêu:** Web lấy được dự báo mới nhất và 30 ngày lịch sử.
- **File:** `backend/app/api/routes.py`, `backend/tests/test_forecast_api.py`
- **Làm gì:**
  1. `GET /api/forecast/latest` theo JSON mẫu trong SPEC 05. Số chính luôn là `ridge`; lấy bản mới nhất có `ridge`. `may_exceed_50` so `hi80` bằng hàm ở F1.
  2. `GET /api/history?days=30` đúng JSON mẫu: `measured`, `valid_hours`, `excluded_hours`, `forecasts` đủ ba mốc, không có thì `null`.
  3. Ngày không hợp lệ thì `measured` là `null`, không điền số.
  4. `latest` chỉ trả những mốc có `ridge`.
  5. Tham số đi qua Pydantic, từ chối trường lạ; SQL luôn truyền tham số.
- **Xong khi:**
  - Test DB trống thì `latest` trả 404.
  - Test `days=0` và `days=366` trả 422; `days=1` và `days=365` trả 200.
  - Test ngày trạm mất dữ liệu có số đo rỗng.
  - Test `hi80` vượt mà `pm25` chưa vượt thì `may_exceed_50` đúng; `hi80` 50,2 thì sai.
  - Test hôm nay chỉ có `cams`: trả bản trước đó có `ridge`.
  - Test thiếu `ridge` ở một mốc thì `latest` không trả mốc đó.
  - Test tham số lạ và chuỗi SQL trong `days` bị từ chối 422.
  - Test phản hồi đúng cấu trúc mẫu, `excluded_hours` đúng.
- **Yêu cầu:** FR11, FR12, FR44, FR46, US1, US2
- **Phụ thuộc:** F1, F2, D3

### F4. Điểm số
- **Mục tiêu:** So sai số ba cách dự báo một cách công bằng.
- **File:** `backend/app/api/routes.py`, `backend/app/api/scores.py`, `backend/tests/test_scores.py`
- **Làm gì:**
  1. `GET /api/scores` đúng JSON mẫu trong SPEC 05: `live` (có `cams`) và `backtest` (đọc `backtest.json`, không có `cams`), theo mốc, kèm số ngày và số ngày vượt 50 bắt được, bỏ sót, báo thừa.
  2. `live` chỉ tính ngày có đủ cả ba loại dự báo và có số đo hợp lệ.
  3. `live` chỉ tính dự báo có `created_at` trước 12:00 trưa ngày T giờ Hà Nội.
  4. Trả `excluded`: số giờ bị loại (`restored = false`) theo từng `reason` và `source`, tính trong đúng khoảng thời gian của `live`.
- **Xong khi:**
  - Test ngày thiếu một loại dự báo thì không được chấm.
  - Test ngày không đủ 18 giờ đo thì không được chấm.
  - Test `created_at` 11:59 được tính, 12:00 không được tính.
  - Test `excluded` đúng số giờ và lý do; giờ đã khôi phục không tính.
  - Test giờ bị loại ngoài khoảng `live` không được đếm.
  - Test DB chưa có dự báo: `live` rỗng với 0 ngày, không lỗi.
- **Yêu cầu:** FR13, FR14, FR35, US3
- **Phụ thuộc:** F2, D3

### F5. Tải CSV [P]
- **Mục tiêu:** Người xem tải được số đo và dự báo để tự kiểm tra.
- **File:** `backend/app/api/routes.py`, `backend/app/api/export.py`, `backend/tests/test_export.py`
- **Làm gì:**
  1. `GET /api/export.csv?from=&to=&kind=measurements|forecasts`.
  2. Giới hạn 366 ngày một lần.
  3. File ghi đơn vị, múi giờ và nguồn.
  4. File số đo có đủ cả giờ bị loại, kèm cột lý do. Giờ đã khôi phục thì cột này rỗng.
  5. Ô chữ bắt đầu bằng `=`, `+`, `-`, `@` thêm dấu `'` ở trước.
- **Xong khi:**
  - Test cả hai `kind`, có đúng tiêu đề cột.
  - Test 366 ngày được, 367 ngày trả 422.
  - Test `from` sau `to`, ngày sai định dạng, `kind` lạ đều trả 422.
  - Test file có đơn vị, múi giờ, nguồn.
  - Test lý do bắt đầu bằng `=`, `+`, `-`, `@` đều có `'` ở trước; số âm ở cột số không bị đổi.
  - Test giờ bị loại có trong file kèm đúng lý do.
- **Yêu cầu:** FR20, FR44, FR46, US5
- **Phụ thuộc:** F2, D3
