# SPEC 04: Mô hình và mức chất lượng không khí

## Mô hình

Mỗi horizon h một mô hình `StandardScaler` + `RidgeCV`, học trên log(PM2.5).

| Nhóm | Đặc trưng |
| --- | --- |
| Số đo | trung bình ngày T-1 và T-2, trung bình 7 ngày đến T-1, trung bình 18-24h ngày T-1, trung bình 0-4h ngày T. Tất cả lấy log |
| Thời tiết ngày đích | trung bình nhiệt độ, độ ẩm, gió, mưa, áp suất; gió yếu nhất; biên độ nhiệt; hướng gió (u, v) |
| Mùa | sin và cos của ngày trong năm |

- **Baseline:** `persistence` lấy trung bình ngày T-1 cho mọi horizon.
- **Backtest:** bắt đầu từ 2026-03, mỗi tháng huấn luyện lại bằng dữ liệu có trước tháng đó, rồi dự báo tháng đó.
  Tháng tính theo **ngày phát hành**, để mọi số đo dùng khi học đều đã có vào lúc phát hành.
- **Khoảng 80%:** phân vị 10% và 90% của sai số log trong backtest, tính riêng từng horizon.
- **Vì sao Ridge:** thử ngày 2026-12-26 trên cùng backtest, gradient boosting và cây ngẫu nhiên bỏ sót gần hết ngày trên
  50 µg/m³ trong tháng 3-9 và không hơn về MAE ở ngày mai, ngày kia. Ridge nhẹ và dễ giải thích hơn.
- **Số đo rạng sáng (thêm 2026-12-26):** MAE hôm nay giảm từ 6,64 xuống 5,44 (chênh -1,20, khoảng 95% từ -1,70 đến -0,56). Ba ngày
  tới gần như không đổi, chênh lệch nằm trong sai số ngẫu nhiên. Điểm yếu còn lại: vẫn bỏ sót nhiều ngày trên 50 µg/m³.

**Máy cần gì:** chỉ CPU. Đo trên máy của bạn (Ryzen 7 6800HS): huấn luyện 3 mô hình Ridge mất khoảng
6 mili giây với 520 ngày dữ liệu. Gradient boosting khoảng 0,5 giây. Không cần GPU hay Colab.

## Khi thiếu dữ liệu đầu vào

Backtest và chạy thật dùng **cùng một hàm**, nên xử lý giống nhau:

| Thiếu | Xử lý |
| --- | --- |
| Ngày T-1 không hợp lệ | Không phát hành `ridge` và `persistence` (FR7) |
| Ngày T-2 không hợp lệ | Dùng giá trị ngày T-1 |
| Dưới 4 trong 6 giờ của khoảng 18-24h | Dùng trung bình ngày T-1 |
| Dưới 3 trong 4 giờ của khoảng 0-4h ngày T | Dùng giá trị của khoảng 18-24h |
| Trung bình 7 ngày có dưới 4 ngày hợp lệ | Dùng giá trị ngày T-1 |
| Thời tiết ngày đích thiếu giờ | Không phát hành `ridge` cho mốc đó, các mốc khác vẫn phát hành |
| PM2.5 dưới 1 µg/m³ | Lấy bằng 1 trước khi tính log |

Mã thoát của lệnh phát hành: 0 khi phát hành đủ, 3 khi thiếu `ridge` ở bất kỳ mốc nào. Chỉ
thiếu CAMS thì vẫn là 0, kèm cảnh báo trong log.

## Số nào được hiển thị

- Số chính và cảnh báo luôn lấy từ `ridge`. Sáng nào không có `ridge` thì trang giữ bản gần nhất và báo cũ.
- Chỉ `ridge` có khoảng 80%.
- CAMS không có trong backtest vì không có dự báo cũ đúng lúc phát hành. So sánh cả ba loại chỉ có ở phần chạy thật.
- SC3 tính trên 30 ngày chạy thật đầu tiên, gộp mọi mốc. Không báo độ phủ trong backtest, vì khoảng dự báo được
  tính từ chính sai số đó.

## Yêu cầu

- **FR5** Ngày hợp lệ khi có ít nhất 18 giờ số đo. Trung bình ngày chỉ tính cho ngày hợp lệ.
- **FR6** Mỗi ngày phát hành cả `ridge`, `persistence` và `cams` cho 4 horizon. Thiếu CAMS thì vẫn phát
  hành hai loại kia.
- **FR7** Ngày T-1 không hợp lệ thì không phát hành `ridge` và `persistence`, in rõ lý do vào log.
- **FR8** Chỉ phát hành cho ngày hiện tại, không có tùy chọn phát hành bù.
- **FR9** Lệnh backtest ghi `backend/app/forecast/backtest.json`: MAE, độ lệch, số ngày, số ngày trên
  50 µg/m³ bắt được, bỏ sót và báo thừa, cùng các phân vị sai số cho khoảng 80%.

## Mức chất lượng không khí

Theo Quyết định 1459/QĐ-TCMT (2019), nội suy tuyến tính, làm tròn thành số nguyên:

| PM2.5 trung bình 24h (µg/m³) | AQI | Mức | Màu (RGB) |
| --- | --- | --- | --- |
| 0-25 | 0-50 | Tốt | 0,228,0 |
| 25-50 | 50-100 | Trung bình | 255,255,0 |
| 50-80 | 100-150 | Kém | 255,126,0 |
| 80-150 | 150-200 | Xấu | 255,0,0 |
| 150-250 | 200-300 | Rất xấu | 143,63,151 |
| 250-350 | 300-400 | Nguy hại | 126,0,35 |
| 350-500 | 400-500 | Nguy hại | 126,0,35 |

Mức được xét theo AQI đã làm tròn (50 là Tốt, 51 là Trung bình). Trên 500 thì ghi 500. Trang phải ghi
**"AQI tính riêng theo PM2.5"**, vì VN_AQI đầy đủ còn xét các chất khác.
Ví dụ trong văn bản, dùng làm test: 55,7 → 110; 20,3 → 41.

**"Vượt ngưỡng" nghĩa là gì.** Ngưỡng 25, 50, 80 tương ứng AQI 50, 100, 150. Luôn so bằng **AQI đã làm tròn**, để chữ
trên thẻ và cảnh báo không mâu thuẫn: 50,2 µg/m³ có AQI 100, vẫn là Trung bình, nên không tính là vượt 50.

Câu ảnh hưởng sức khỏe trên thẻ, rút gọn từ Bảng 4 của quyết định:

| Mức | Câu hiển thị |
| --- | --- |
| Tốt | Không ảnh hưởng tới sức khỏe. |
| Trung bình | Chấp nhận được. Người nhạy cảm có thể chịu tác động nhất định. |
| Kém | Người nhạy cảm có thể gặp vấn đề sức khỏe. Người bình thường ít ảnh hưởng. |
| Xấu | Người bình thường bắt đầu bị ảnh hưởng. Người nhạy cảm có thể bị nặng hơn. |
| Rất xấu | Mọi người bị ảnh hưởng sức khỏe nghiêm trọng hơn. |
| Nguy hại | Toàn bộ dân số bị ảnh hưởng sức khỏe nghiêm trọng. |

"Người nhạy cảm": người già, trẻ em, người mắc bệnh hô hấp hoặc tim mạch.
