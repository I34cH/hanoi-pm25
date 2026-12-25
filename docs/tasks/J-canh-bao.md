# Giai đoạn J: Cảnh báo trên web (R2)

Quy tắc: [SPEC 06](../spec/06-xac-thuc-phan-quyen.md), phần cảnh báo. Hệ thống **không gửi email hay mã nào**. So ngưỡng bằng AQI đã làm tròn.

### J1. API ngưỡng
- **Mục tiêu:** Thành viên xem, đặt, bỏ ngưỡng của chính mình.
- **File:** `backend/app/accounts/routes.py`, `backend/tests/test_alert_settings.py`
- **Làm gì:**
  1. `GET, PUT, DELETE /api/me/alert`: ngưỡng 25, 50, 80 và báo sớm. Không có dòng nghĩa là không đặt.
  2. Lấy id từ token. Từ chối trường lạ.
- **Xong khi:**
  - Test khách nhận 401 cho cả GET, PUT, DELETE.
  - Test ngưỡng 30 trả 422.
  - Test gửi kèm `user_id`, `role`, `locked` trả 422 và không đổi gì.
  - Test bỏ ngưỡng thì GET báo không đặt.
  - Test người bị khóa bị từ chối.
- **Yêu cầu:** FR29, FR26, FR46, US6, SC7
- **Phụ thuộc:** I5

### J2. API lịch sử vượt ngưỡng
- **Mục tiêu:** Thành viên biết 30 ngày qua ngày nào đã báo vượt và thực tế ra sao.
- **File:** `backend/app/accounts/alerts.py`, `backend/app/accounts/routes.py`, `backend/tests/test_alert_history.py`
- **Làm gì:**
  1. `GET /api/me/alert/history`: ngày trong 30 ngày qua có dự báo báo trước một ngày (`horizon` 2) vượt ngưỡng, kèm số đo.
  2. So bằng hàm ở F1: bình thường dùng `pm25`, báo sớm dùng `hi80`.
  3. Tính lúc xem, không lưu.
- **Xong khi:**
  - Test khách 401.
  - Test ngưỡng 50: 50,2 µg/m³ không tính là vượt.
  - Test báo sớm thêm đúng những ngày chỉ `hi80` vượt.
  - Test ngày mất số đo trả số đo rỗng.
  - Test chưa đặt ngưỡng thì danh sách rỗng.
- **Yêu cầu:** FR30, US6, SC7
- **Phụ thuộc:** J1

### J3. Ngưỡng và lịch sử trên `/tai-khoan`
- **Mục tiêu:** Thành viên chỉnh ngưỡng và xem lại trên một trang.
- **File:** `frontend/src/app/tai-khoan/page.tsx`
- **Làm gì:**
  1. Sau email: 3 ngưỡng hoặc không đặt, báo sớm (nói rõ báo thừa nhiều hơn), Lưu.
  2. Dưới đó là danh sách ngày vượt ngưỡng 30 ngày qua.
  3. Ghi rõ cảnh báo chỉ hiện khi mở web.
  4. Hết phiên khi đang lưu: giữ lựa chọn, mời đăng nhập lại.
- **Xong khi:**
  - Lưu, bỏ ngưỡng, tải lại trang đều đúng.
  - Thử hết phiên lúc lưu: lựa chọn còn nguyên.
  - Xem được ở 360 px, dùng hết bằng bàn phím.
- **Yêu cầu:** FR29, FR30, US6, FR19
- **Phụ thuộc:** I9, J2

### J4. Dòng ngưỡng trên trang chủ [P]
- **Mục tiêu:** Thành viên mở web là biết hôm nay hoặc ngày mai có vượt ngưỡng của mình không.
- **File:** `frontend/src/components/ThresholdLine.tsx`, `frontend/src/app/page.tsx`
- **Làm gì:**
  1. Tải ngưỡng sau khi trang hiện, so với dự báo mới nhất (`pm25`, hoặc `hi80` khi báo sớm). SPEC chưa nói so ở máy chủ hay trình duyệt, quyết và ghi lại.
  2. Thêm một dòng dưới dự báo, chừa sẵn chỗ để không xê dịch.
- **Xong khi:**
  - Kết quả khớp J2 ở các ca 50,2 và báo sớm.
  - Dự báo cũ thì không gọi là "hôm nay" hay "ngày mai".
  - Khách và người chưa đặt ngưỡng thấy trang như cũ. Tắt API trang vẫn đủ.
- **Yêu cầu:** FR29, FR40, US6
- **Phụ thuộc:** J1, I6
