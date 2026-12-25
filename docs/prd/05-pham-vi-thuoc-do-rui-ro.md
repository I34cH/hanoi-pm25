# PRD 05: Phạm vi, thước đo, rủi ro

## Phạm vi

Một trạm (Công viên Nhân Chính - Khuất Duy Tiến), dự báo theo ngày, tiếng Việt.

**Không làm:** gửi email hay mã xác nhận, app điện thoại, thông báo đẩy, bản đồ, dự báo theo giờ, deep learning, nhiều thành phố,
đăng nhập bằng mật khẩu, tự tạo thêm loại quyền.

**Tuyệt đối tránh:**
- Sửa hoặc phát hành bù dự báo cũ để số liệu đẹp hơn.
- Gọi số liệu của mô hình CAMS là "số đo thực tế".
- Trình bày như nguồn cảnh báo sức khỏe chính thức.
- Bắt đăng nhập để xem dự báo.

## Thước đo thành công

| Mã | Mục tiêu |
| --- | --- |
| SC1 | Trên dữ liệu quá khứ, MAE thấp hơn cách đoán "giống hôm qua" ít nhất 10% ở cả 3 mốc ngày |
| SC2 | Trong 30 ngày chạy thật đầu tiên, phát hành được ít nhất 27 ngày |
| SC3 | Khoảng dự báo 80% chứa số đo thật trong 70-90% số ngày |
| SC4 | Trang vẫn hiện bản gần nhất khi API ngừng |
| SC5 | Người mới xem trang nói đúng mức không khí ngày mai trong 5 giây (thử với 3 người) |
| SC6 | Trước khi công khai R1 và sau R3: mọi nhóm checklist áp dụng được đều đã thử, không còn lỗi mức cao chưa sửa |
| SC7 | R2, R3: mọi API cần quyền có test bị từ chối cho khách, và cho thành viên nếu là API quản trị |

MAE là sai số trung bình tuyệt đối, đơn vị µg/m³. Kết quả thử sơ bộ trên trạm chính, 3-12/2026:

| Dự báo cho | Giống hôm qua | Mô hình (Ridge) | Giảm |
| --- | --- | --- | --- |
| Hôm nay | 8,31 | 6,72 | 19% |
| Ngày mai | 11,19 | 8,02 | 28% |
| Ngày kia | 12,80 | 8,72 | 32% |

Đây là bản thử nhanh, dùng để biết mục tiêu có khả thi không. Không ghi vào CV trước khi làm lại ở việc D2.

## Rủi ro

| Rủi ro | Cách xử lý |
| --- | --- |
| **Mô hình bỏ sót ngày ô nhiễm nặng.** Thử sơ bộ cho "hôm nay": 29 ngày trên 50 µg/m³, mô hình bắt được 14, cách đoán đơn giản bắt được 17 nhưng báo thừa nhiều hơn | Công khai số này. Hiện cảnh báo khi cận trên của khoảng dự báo vượt ngưỡng |
| Trạm mất dữ liệu (trạm chính từng gián đoạn 87 giờ) | Không phát hành khi thiếu dữ liệu hôm qua, ghi rõ trên trang |
| Trạm ngừng hẳn (nhiều trạm Hà Nội trên OpenAQ đã ngừng) | Có trạm dự phòng Số 1 Giải Phóng, đổi cấu hình trạm rồi nạp lại lịch sử và chạy lại backtest |
| Mới có khoảng 18 tháng dữ liệu, chưa đủ hai mùa đông | Mô hình đơn giản, huấn luyện lại mỗi ngày |
| Giấy phép dữ liệu trạm không được ghi trên OpenAQ | Ghi nguồn, chỉ dùng phi thương mại |
| Supabase tạm dừng nếu lịch chạy bị tắt trên 7 ngày | Trang công khai vẫn hiện bản cũ. Khôi phục trong trang quản trị Supabase |
| Mất dữ liệu dự báo, không làm lại được | Sao lưu hằng ngày vào nhánh `forecast-log` |
| Lộ email người dùng | Chỉ lưu email và ngưỡng, tự xóa được, API quản trị có test từ chối |
