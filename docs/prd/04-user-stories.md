# PRD 04: User story

Đợt phát hành: **R1** trang công khai, **R2** tài khoản và cảnh báo, **R3** quản trị, **R4** hỏi đáp AI.

## Khách (R1)

**US1: Xem dự báo.** Là người dân, tôi mở trang và thấy số đo hôm nay cùng dự báo 3 ngày tới kèm mức chất lượng không khí.
- Mỗi ngày có nồng độ, khoảng dự báo, mức bằng chữ và màu.
- Dự báo mới nhất không phải của hôm nay thì trang báo rõ dữ liệu cũ và ghi ngày phát hành.
- Ngày có khả năng vượt mức Trung bình được ghi rõ, kể cả khi con số chính chưa vượt.

**US2: Kiểm chứng.** Là người xem khó tính, tôi so được dự báo cũ với số đo thật.
- Biểu đồ 30 ngày có số đo và dự báo đã phát hành.
- Ngày trạm mất dữ liệu để trống, không nối hay điền số giả.

**US3: So với cách đoán đơn giản.** Là nhà tuyển dụng, tôi thấy sai số của mô hình, của cách đoán
"giống hôm qua" và của CAMS trên cùng những ngày như nhau. CAMS chỉ có ở phần chạy thật.
- Kết quả thử trên dữ liệu quá khứ và kết quả chạy thật tách riêng.
- Chạy thật dưới 14 ngày thì ghi "chưa đủ dữ liệu để kết luận".

**US4: Hiểu cách làm.** Tôi đọc một trang ngắn về nguồn, mô hình, cách đánh giá và hạn chế.

**US5: Tải dữ liệu.** Là người xem dữ liệu, tôi tải CSV số đo và dự báo để tự kiểm tra.
- File có đơn vị, múi giờ và nguồn. Số đo bị loại vẫn có trong file, kèm cột lý do.

## Thành viên (R2)

**US6: Cảnh báo theo ngưỡng của tôi.** Tôi đăng nhập bằng Google, chọn một ngưỡng, và khi mở web thì biết ngay hôm nay hoặc
ngày mai có vượt không.
- Ba lựa chọn: 25, 50 hoặc 80 µg/m³, tương ứng vượt mức Tốt, Trung bình, Kém. So theo AQI đã làm tròn.
- Tùy chọn "báo sớm": cảnh báo cả khi chỉ cận trên của khoảng dự báo vượt ngưỡng. Trang nói rõ sẽ có nhiều báo thừa hơn.
- Xem lại 30 ngày qua: ngày nào đã báo vượt, thực tế có vượt không.
- Hệ thống không gửi email hay mã nào.

**US7: Rời đi.** Tôi tự xóa tài khoản và mọi dữ liệu gắn với tôi, sau một bước xác nhận.

## Quản trị (R3)

**US8: Biết hệ thống có ổn không.** Mở `/quan-tri` là biết sáng nay đã phát hành chưa, hỏng ở bước nào,
trạm trễ bao lâu.

**US9: Xử lý số đo lỗi.** Tôi loại một khoảng giờ, bắt buộc ghi lý do, và khôi phục được.
- Trước khi xác nhận, thấy trước bao nhiêu ngày bị ảnh hưởng.

**US10: Quản lý tài khoản.** Tôi tìm theo email, khóa, mở khóa, đổi quyền.

**US11: Xem lại nhật ký.** Tôi biết ai đã làm gì, lúc nào.

## Hỏi đáp AI (R4)

**US12:** Tôi hỏi "tuần trước ngày nào ô nhiễm nhất?" và nhận câu trả lời lấy từ dữ liệu thật.
