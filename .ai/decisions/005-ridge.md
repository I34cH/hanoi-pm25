# 005: Ridge làm mô hình chính

## Bối cảnh

Dự báo PM2.5 cho 3 ngày, huấn luyện lại mỗi lần chạy, chỉ dùng CPU.

## Chọn

Mỗi horizon một mô hình `StandardScaler` + `RidgeCV` trên log(PM2.5). Xem [spec 04](../../docs/spec/04-mo-hinh.md).

## Đã cân nhắc

Gradient boosting: trong thử sơ bộ hơn ở hôm nay (6,41 so với 6,72) nhưng kém ở ngày mai và ngày kia.

## Hệ quả

Đơn giản, dễ giải thích. Huấn luyện cả 3 mô hình khoảng 6 mili giây với 520 ngày dữ liệu (gradient boosting khoảng
0,5 giây).
