# PRD 02: Ai dùng và cần gì

"Kiểu người dùng" và "quyền" là hai chuyện khác nhau. Có **bốn kiểu người dùng** nhưng chỉ **ba quyền**:
người xem dữ liệu có nhu cầu khác người dân, nên cần **màn hình riêng**, không cần quyền riêng.

| Kiểu người dùng | Quyền | Câu hỏi họ mang tới | Dùng khi nào, ở đâu | Màn hình chính |
| --- | --- | --- | --- | --- |
| **Người dân** | Khách | Hôm nay, ngày mai có nên ra ngoài tập không? | Buổi sáng, điện thoại, vài giây | `/` |
| **Người có ngưỡng riêng** (có con nhỏ, hay tập ngoài trời...) | Thành viên | Hôm nay có vượt mức **của tôi** không? Tôi được báo đúng bao nhiêu lần? | Buổi sáng, điện thoại | `/` và `/tai-khoan` |
| **Người xem dữ liệu** (nhà tuyển dụng, sinh viên) | Khách | Mô hình có tốt không, chứng minh thế nào? | Máy tính, đọc kỹ | `/du-lieu`, `/phuong-phap` |
| **Người vận hành** (bạn) | Quản trị | Sáng nay có chạy không, dữ liệu có lỗi không? | Máy tính, khi có sự cố | `/quan-tri` |

## Suy ra gì cho thiết kế

- **Xem dự báo không bao giờ bắt đăng nhập.** Phần lớn người dùng là khách.
- **Chỉ đăng nhập khi cần nhớ người dùng là ai.** Lý do là nhớ ngưỡng
  của họ trên mọi thiết bị. Hệ thống không gửi email; muốn thêm thông báo sau này thì đã có sẵn tài khoản.
- **Không hỏi bệnh lý.** Chỉ lưu ngưỡng người dùng chọn. Muốn cảnh báo thì không cần biết họ bị hen hay có
  con nhỏ, và không giữ thông tin sức khỏe thì không thể làm lộ nó.
- **Quản trị là công việc khác**, nên có bố cục riêng, không phải trang của người dân thêm vài nút.
