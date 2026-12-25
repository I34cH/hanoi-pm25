# PRD 01: Tổng quan

Trang web công khai, mỗi sáng dự báo nồng độ bụi mịn PM2.5 trung bình ngày tại một trạm đo ở
Hà Nội cho **hôm nay, ngày mai và ngày kia**. Trang luôn hiện dự báo cũ cạnh số đo thật, kể cả
những hôm đoán sai.

## Vì sao làm

- **Người dùng:** người ở Hà Nội muốn biết ngày mai có nên tập ngoài trời hay đeo khẩu trang.
- **Người làm:** cần một project cá nhân thể hiện cả Data Science lẫn Web, có link chạy thật,
  để xin thực tập.
- **Điểm khác biệt:** đã có project tương tự (xem [SPEC 09](../spec/09-tham-khao.md)). Project này tập trung vào hai việc:
  đánh giá không để lộ thông tin tương lai, và công khai lịch sử dự báo không sửa lại.

## Bốn đợt phát hành

| Đợt | Có gì | Ai dùng được | Vì sao xếp ở đây |
| --- | --- | --- | --- |
| **R1** | Dự báo, lịch sử, sai số, phương pháp, tải CSV | Khách | Tự nó đã là project hoàn chỉnh. **Xong R1 là nộp CV được** |
| **R2** | Đăng nhập Google, ngưỡng riêng | + Thành viên | Cần dự báo chạy ổn định trước |
| **R3** | Trang quản trị | + Quản trị | Trước đó xem log GitHub Actions là đủ |
| **R4** | Hỏi đáp AI | Khách | Cần dữ liệu và API đã ổn |

## Dùng cho CV

Mẫu câu, chỉ điền số đã đo được:

> Xây dựng hệ thống dự báo PM2.5 Hà Nội chạy tự động hằng ngày (Python, scikit-learn, PostgreSQL,
> FastAPI, Next.js). Sai số thấp hơn cách dự báo cơ sở __% qua __ ngày chạy thật. Link: __
