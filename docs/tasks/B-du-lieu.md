# Giai đoạn B: Lấy dữ liệu (R1)

Nguồn, biến thời tiết và quy ước giờ: [SPEC 02](../spec/02-du-lieu.md). Test không gọi mạng thật, dùng JSON mẫu.

### B1. Client OpenAQ [P]
- **Mục tiêu:** Lấy được số đo theo giờ của một sensor, chịu được lỗi tạm thời.
- **File:** `backend/app/ingest/openaq.py`, `backend/app/config.py`, `backend/requirements-pipeline.txt`, `backend/tests/test_sources.py`
- **Làm gì:**
  1. Xem tài liệu hiện hành của OpenAQ v3 (endpoint, phân trang, cờ số đo, giới hạn gọi).
  2. Gọi `/sensors/{id}/hours` với header `X-API-Key`, đi hết các trang, không vượt 60 lần/phút.
  3. Gặp 429 hoặc 5xx thì chờ rồi thử lại tối đa 4 lần, sau đó dừng với mã lỗi khác 0.
  4. Trả về giờ UTC, giá trị và cờ của nguồn.
  5. Trạm là một cấu hình trong `config.py` gồm sensor, tên, tọa độ. Mặc định sensor 13502151, dự phòng 13502154.
- **Xong khi:**
  - Test phân trang: 2 trang cho đủ dòng của cả hai.
  - Test 429 rồi thành công thì có dữ liệu.
  - Test 429 liên tục và 500 liên tục: thử lại đúng 4 lần rồi lỗi, mã thoát khác 0.
  - Khóa API không xuất hiện trong thông báo lỗi.
- **Yêu cầu:** FR4
- **Phụ thuộc:** A4

### B2. Client Open-Meteo [P]
- **Mục tiêu:** Lấy được dự báo thời tiết theo đúng mốc phát hành và giá trị CAMS.
- **File:** `backend/app/ingest/open_meteo.py`, `backend/tests/test_sources.py`
- **Làm gì:**
  1. Xem tài liệu hiện hành của Previous Runs và Air Quality. `temperature_2m` đã được xác nhận đủ 24 giờ cho T, T+1, T+2; gọi thử để kiểm tra 5 biến còn lại.
  2. Lấy 6 biến thời tiết `*_previous_day1..3` tại tọa độ của trạm trong cấu hình, đổi thành dòng theo `lead_day`.
  3. Lấy `pm2_5` từ Air Quality bằng một hàm riêng.
  4. Thử lại như B1.
- **Xong khi:**
  - Test đổi đúng JSON mẫu thành dòng dữ liệu theo `lead_day`.
  - Test giá trị `previous_day2` chỉ vào dòng `lead_day = 2`.
  - Test giá trị rỗng không thành số 0.
  - Test 429 và 5xx thử lại tối đa 4 lần rồi lỗi.
- **Yêu cầu:** FR2, FR4, FR6
- **Phụ thuộc:** A4

### B3. Lọc số đo xấu [P]
- **Mục tiêu:** Phân loại số đo: bỏ hẳn, hoặc lưu nhưng đánh dấu loại kèm lý do.
- **File:** `backend/app/ingest/filters.py`, `backend/tests/test_filters.py`
- **Làm gì:**
  1. Bỏ hẳn số đo rỗng hoặc âm.
  2. Số đo bị nguồn gắn cờ, hoặc đứng yên từ 6 giờ liên tiếp trở lên: giữ lại, trả thêm lý do để ghi vào `measurement_exclusions`.
  3. Viết thành hàm thuần, không đụng DB hay mạng.
- **Xong khi:**
  - Test giá trị rỗng, âm bị bỏ hẳn; giá trị bị gắn cờ được giữ và có lý do.
  - Test đứng yên đúng 6 giờ thì đánh dấu loại, 5 giờ thì không.
  - Test hai giá trị bằng nhau nhưng cách nhau bởi giờ mất dữ liệu không tính là liên tiếp.
  - Test giá trị 0 đơn lẻ được giữ, không đánh dấu.
- **Yêu cầu:** FR3
- **Phụ thuộc:** A4

### B4. Lệnh nạp lịch sử và nạp hằng ngày
- **Mục tiêu:** Một lệnh đưa dữ liệu sạch vào DB, chạy lại không sinh bản ghi trùng.
- **File:** `backend/app/ingest/__main__.py`, `backend/tests/test_ingest.py`
- **Làm gì:**
  1. `python -m app.ingest --backfill` nạp toàn bộ lịch sử từ 2025-07-01.
  2. Không có `--backfill` thì nạp 7 ngày gần nhất và thời tiết 3 ngày tới.
  3. Ghi `measurements` và `weather_forecasts` bằng cách ghi đè theo khóa chính. Giờ bị B3 đánh dấu thì thêm vào `measurement_exclusions` (`source = 'auto'`) bằng `ON CONFLICT DO NOTHING`.
  4. Đổi trạm thì nạp lại lịch sử số đo và thời tiết theo tọa độ mới, không trộn số đo hai trạm.
  5. Lỗi nguồn thì thoát với mã khác 0, in rõ nguồn nào lỗi.
- **Xong khi:**
  - Nạp đủ lịch sử, chạy lần hai số dòng không đổi.
  - Trạm chính có khoảng 516 ngày hợp lệ (ít nhất 18 giờ một ngày theo giờ Hà Nội).
  - Test nguồn trả giá trị mới cho giờ cũ thì dòng được cập nhật.
  - Test chạy lại không thêm dòng loại trùng, và giờ đã `restored = true` không bị loại lại.
  - Test nguồn lỗi thì mã thoát khác 0.
  - Không lệnh nào ghi vào `forecasts`.
- **Yêu cầu:** FR1, FR2, FR3, FR4
- **Phụ thuộc:** B1, B2, B3
