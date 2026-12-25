# PRD 03: Phân quyền

Ba quyền: **Khách** (không đăng nhập), **Thành viên** (đăng nhập Google), **Quản trị**.
Quản trị có mọi quyền của Thành viên. Cách cài đặt: [SPEC 06](../spec/06-xac-thuc-phan-quyen.md).

## Ma trận

| Việc | Khách | Thành viên | Quản trị |
| --- | :-: | :-: | :-: |
| Xem dự báo, lịch sử, sai số, phương pháp | ✓ | ✓ | ✓ |
| Tải CSV số đo và dự báo | ✓ | ✓ | ✓ |
| Đặt ngưỡng, xem lịch sử vượt ngưỡng **của mình** | – | ✓ | ✓ |
| Xóa tài khoản **của mình** | – | ✓ | ✓ (trừ quản trị viên cuối cùng) |
| Xem tình trạng các lần chạy | – | – | ✓ |
| Loại hoặc khôi phục số đo lỗi, phải ghi lý do | – | – | ✓ |
| Xem danh sách tài khoản, khóa, đổi quyền | – | – | ✓ |
| Xem nhật ký quản trị | – | – | ✓ |
| Xem ngưỡng cảnh báo của người khác | – | – | – |
| **Sửa hoặc xóa dự báo đã phát hành** | – | – | – |

## Quy tắc

1. **Không ai sửa được dự báo cũ, kể cả quản trị.** Đây là điều làm số liệu đáng tin.
2. Quản trị loại số đo lỗi thì trang công khai phải ghi có bao nhiêu giờ bị loại và vì sao. Nếu không,
   quản trị có thể làm đẹp điểm số bằng cách bỏ những ngày đoán sai.
3. Máy chủ là nơi quyết định quyền. Ẩn nút trên giao diện chỉ để đỡ rối, không phải bảo mật.
4. Người đăng nhập lần đầu luôn là Thành viên. Quản trị viên đầu tiên được cấp bằng lệnh trên máy chủ.
5. Không được khóa, hạ quyền hoặc xóa quản trị viên cuối cùng.
6. Khóa tài khoản có hiệu lực ngay ở lần gọi kế tiếp. Người bị khóa vẫn xem được trang công khai như khách, và không tự
   xóa tài khoản được, để không thể xóa rồi đăng ký lại nhằm thoát khóa.
7. Mọi thay đổi do quản trị thực hiện đều vào nhật ký, không sửa được trên web.
