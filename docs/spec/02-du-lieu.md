# SPEC 02: Thời gian và nguồn dữ liệu

## Quy ước thời gian

- Lưu giờ UTC trong DB. "Ngày" luôn là ngày theo `Asia/Ho_Chi_Minh`, từ 00:00 đến 24:00.
- **T** là ngày phát hành. Dự báo dùng số đo đến 04:00 sáng ngày T: trạm chậm khoảng 2 giờ, job chạy sớm nhất lúc 06:17.
- `horizon` 1 là T (hôm nay); 2, 3, 4 là ba ngày tới, T+1 đến T+3.

## Nguồn

| Nguồn | Dùng để | Chi tiết |
| --- | --- | --- |
| OpenAQ v3 `/sensors/{id}/hours` | Số đo thật | Sensor 13502151, từ 2025-07-03, header `X-API-Key`, 60 lần/phút |
| Open-Meteo Previous Runs | Dự báo thời tiết đúng như lúc phát hành | `*_previous_day1..4`, tọa độ 21.0031, 105.7947 |
| Open-Meteo Air Quality | CAMS để so sánh | `pm2_5`, lưới khoảng 45 km, là mô hình chứ không phải số đo |

Trạm dự phòng: Số 1 Giải Phóng - ĐHBK, sensor 13502154, từ 2025-07-03, từng gián đoạn 694 giờ từ 2026-11-19.

**Tránh lộ thông tin tương lai:** `previous_dayN` là giá trị được dự báo trước giờ đó N×24 giờ. Horizon h
**bắt buộc** dùng `previous_day{h}`, cả khi huấn luyện lẫn khi chạy thật. Không dùng thời tiết đã xảy ra.

Biến thời tiết: `temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `wind_direction_10m`,
`precipitation`, `surface_pressure`.

## Yêu cầu

- **FR1** Nạp toàn bộ lịch sử từ 2025-07-01 bằng một lệnh, chạy lại không sinh bản ghi trùng.
- **FR2** Mỗi ngày nạp lại 7 ngày gần nhất và thời tiết hôm nay cùng 3 ngày tới. Trong ngày nạp lại mỗi 2 giờ, từ 08:17 đến 22:17.
- **FR3** Bỏ hẳn số đo rỗng hoặc âm. Số đo bị nguồn gắn cờ, hoặc đứng yên từ 6 giờ liên tiếp trở lên, vẫn lưu
  nhưng tự động ghi vào `measurement_exclusions` kèm lý do, nên trang công khai đếm được từ R1.
- **FR4** Gặp lỗi 429 hoặc 5xx thì chờ rồi thử lại tối đa 4 lần, sau đó dừng với mã lỗi khác 0.

## Chi tiết đã chốt

- **CAMS** không có bảng riêng cho số theo giờ. Lúc phát hành, lấy trung bình ngày (cần ít nhất 18 giờ) và lưu
  vào `forecasts` với `model = 'cams'`.
- **Giờ tương lai:** đã gọi thử ngày 2026-12-25, `temperature_2m_previous_day1..3` có đủ 24 giờ cho cả T, T+1, T+2.
  Các biến còn lại kiểm tra khi viết client. Ngày 2026-12-26 thử `previous_day4`: có đủ từ 2025-07-01 đến T+3.
- **Trạm** là một cấu hình gồm sensor, tên, tọa độ. Đổi trạm thì phải nạp lại lịch sử số đo và thời tiết theo tọa
  độ mới. Không trộn số đo hai trạm, và điểm chạy thật tính lại từ đầu cho trạm mới.
