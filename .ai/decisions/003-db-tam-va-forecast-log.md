# 003: Job hằng ngày dùng DB tạm và nhánh forecast-log

## Bối cảnh

Chưa chốt nơi deploy, nhưng lịch sử dự báo thật phải tích lũy sớm và không làm bù được.

## Chọn

Trong GitHub Actions, mỗi sáng bật PostgreSQL tạm, nạp lại lịch sử từ nguồn, lấy dự báo cũ từ nhánh
`forecast-log`, rồi ghi thêm dự báo mới vào nhánh đó. Xem [spec 08](../../docs/spec/08-van-hanh.md).

## Đã cân nhắc

Thuê DB ngay từ đầu.

## Hệ quả

Không tốn tiền, dự báo có bản công khai. Mỗi lần chạy phải nạp lại toàn bộ.
