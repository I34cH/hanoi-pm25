# Giai đoạn K: Quản trị (R3)

Mọi endpoint trong giai đoạn này phải có test **khách nhận 401 và thành viên nhận 403**. Không endpoint nào sửa hay xóa `forecasts`. Dữ liệu vào đi qua Pydantic và từ chối trường lạ.

### K1. Migration 003 và quyền bảng
- **Mục tiêu:** Có bảng lần chạy, `api` được ghi bảng loại số đo.
- **File:** `database/migrations/003_admin.sql`, `database/roles.sql`, `backend/tests/test_admin_db.py`
- **Làm gì:**
  1. Chép bảng `pipeline_runs` từ SPEC 03 (`audit_log` đã có từ I1).
  2. `step` chỉ gồm `ingest`, `forecast`, `log`, `refresh`. Thêm quyền theo SPEC 03, gồm quyền thêm, sửa `measurement_exclusions` cho `api`.
  3. Chạy trên máy rồi trên Supabase.
- **Xong khi:**
  - Test `api` thêm, sửa được `measurement_exclusions` nhưng không xóa được.
  - Test `step` lạ bị từ chối; `api` chỉ đọc được `pipeline_runs`.
- **Yêu cầu:** FR34, FR35
- **Phụ thuộc:** J3, J4

### K2. Ghi lại lần chạy
- **Mục tiêu:** Mỗi bước của job hằng ngày để lại một dòng, kể cả khi lỗi.
- **File:** `backend/app/admin/runs.py`, `.github/workflows/daily.yml`, `backend/tests/test_runs.py`
- **Làm gì:**
  1. Ghi dòng lúc bắt đầu, cập nhật `finished_at`, `ok`, `message` lúc xong.
  2. Bọc 3 bước `ingest`, `forecast`, `refresh`, giữ nguyên thứ tự và cách xử lý lỗi của job.
  3. Bước `forecast` không phát hành thì `message` ghi lý do.
- **Xong khi:**
  - Test bước thành công, bước ném lỗi đều có dòng đúng `ok`.
  - Test `message` không chứa khóa, chuỗi kết nối hay email.
  - Chạy job thật thấy 3 dòng.
  - Test `forecast` mã 3 ghi `ok` false, job vẫn đỏ và `refresh` vẫn chạy.
- **Yêu cầu:** FR34, US8
- **Phụ thuộc:** K1

### K3. Hàm loại và khôi phục theo khoảng giờ
- **Mục tiêu:** Quản trị loại và khôi phục đúng cách trên bảng đã có từ R1.
- **File:** `backend/app/admin/exclusions.py`, `backend/tests/test_exclusions_effect.py`
- **Làm gì:**
  1. Loại: thêm dòng `source = 'admin'`; giờ đã có dòng thì cập nhật lý do và đặt `restored = false`.
  2. Khôi phục: đặt `restored = true`, không xóa dòng.
  3. Kiểm chứng tác dụng qua các hàm đọc đã có (D1, F3, F4, F5).
- **Xong khi:**
  - Test loại đủ giờ thì ngày thành không hợp lệ, không được chấm, không vào huấn luyện.
  - Test **bảng `forecasts` không đổi** sau khi loại và khôi phục.
  - Test khôi phục thì điểm số trở về như cũ; job nạp lại không loại lại giờ đó.
  - Test dòng trong `measurements` không bị xóa.
  - Test loại giờ đã loại chỉ đổi lý do, không lỗi.
- **Yêu cầu:** FR35, US9
- **Phụ thuộc:** K1, D1, F4

### K4. Router quản trị và ghi nhật ký
- **Mục tiêu:** Mọi endpoint quản trị mặc định bị chặn và mọi thay đổi được ghi lại.
- **File:** `backend/app/admin/routes.py`, `backend/app/admin/audit.py`, `backend/app/accounts/deps.py`, `backend/app/main.py`, `backend/tests/test_admin_guard.py`
- **Làm gì:**
  1. Router `/api/admin` gắn `require_admin` ở cấp router.
  2. Hàm ghi `audit_log` dùng chung transaction với thay đổi; `detail` không chứa email.
  3. Người đã đăng nhập bị từ chối 403 thì ghi `action = 'denied'`.
  4. `GET /api/admin/audit?page=1`, 50 dòng mỗi trang, mới nhất trước.
- **Xong khi:**
  - Test tự duyệt **mọi** route `/api/admin`: khách 401, thành viên 403. Route mới được kiểm tra tự động.
  - Test ghi nhật ký lỗi thì thay đổi bị hủy.
  - Test thứ tự mới nhất trước, 51 dòng thì trang 2 có 1 dòng.
  - Test 403 sinh một dòng `denied`; 401 không sinh.
- **Yêu cầu:** FR23, FR36, FR37, FR49, US11, SC7
- **Phụ thuộc:** K1

### K5. API tình trạng [P]
- **Mục tiêu:** Một lần gọi biết sáng nay ổn không.
- **File:** `backend/app/admin/routes.py`, `backend/app/admin/status.py`, `backend/tests/test_admin_status.py`
- **Làm gì:**
  1. `GET /api/admin/status`: lần chạy gần nhất từng bước, độ trễ trạm, 14 lần chạy gần nhất.
  2. Độ trễ trạm tính từ giờ đo mới nhất.
- **Xong khi:**
  - Test khách 401, thành viên 403.
  - Test DB trống không lỗi.
  - Test có hơn 14 lần chạy thì chỉ trả 14.
  - Test bước đang chạy (`ok` NULL) và bước lỗi hiện đúng.
- **Yêu cầu:** US8, FR34, SC7
- **Phụ thuộc:** K2, K4

### K6. API loại và khôi phục số đo
- **Mục tiêu:** Quản trị loại một khoảng giờ có lý do, xem trước được, khôi phục được.
- **File:** `backend/app/admin/routes.py`, `backend/app/admin/exclusions.py`, `backend/tests/test_admin_exclusions.py`
- **Làm gì:**
  1. `GET /api/admin/measurements?from=&to=` trả số đo kèm trạng thái loại.
  2. `POST /api/admin/exclusions/preview` trả số giờ và số ngày bị ảnh hưởng (ngày có trung bình thay đổi hoặc từ hợp lệ thành không hợp lệ), không ghi gì.
  3. `POST /api/admin/exclusions` (`reason` bắt buộc) và `POST /api/admin/exclusions/restore`, dùng hàm ở K3, ghi nhật ký cùng transaction.
- **Xong khi:**
  - Test cả 4 endpoint: khách 401, thành viên 403.
  - Test thiếu hoặc rỗng `reason` trả 422; `from` sau `to` trả 422.
  - Test preview không ghi gì, kể cả nhật ký.
  - Test số ngày bị ảnh hưởng: ngày đổi trung bình và ngày thành không hợp lệ đều được đếm.
  - Test loại và khôi phục ghi nhật ký; sai `Origin` bị từ chối.
  - Test loại chồng lên giờ đã loại không gây lỗi 500.
  - Test `forecasts` không đổi.
- **Yêu cầu:** FR35, FR37, FR25, US9, SC7
- **Phụ thuộc:** K3, K4

### K7. API quản lý tài khoản
- **Mục tiêu:** Quản trị tìm, khóa, mở khóa, đổi quyền tài khoản.
- **File:** `backend/app/admin/routes.py`, `backend/app/admin/users.py`, `backend/tests/test_admin_users.py`
- **Làm gì:**
  1. `GET /api/admin/users?q=&page=1` tìm theo email, 50 dòng mỗi trang.
  2. Trả email, quyền, trạng thái, ngày tạo. **Không trả ngưỡng cảnh báo.**
  3. `PATCH /api/admin/users/{id}`, dùng `guard.py` của I8, ghi nhật ký cùng transaction.
- **Xong khi:**
  - Test cả 2 endpoint: khách 401, thành viên 403.
  - Test 51 tài khoản: trang 2 có 1 dòng.
  - Test phản hồi không có ngưỡng hay báo sớm.
  - Test khóa hoặc hạ quyền quản trị viên cuối cùng trả 409, kể cả hai thao tác cùng lúc.
  - Test khóa xong: lần gọi kế tiếp của người đó bị từ chối.
  - Test nhật ký không chứa email.
- **Yêu cầu:** FR36, FR28, FR24, FR37, US10, SC7
- **Phụ thuộc:** K4, I8

### K8. Bố cục quản trị, trang từ chối, trang tình trạng
- **Mục tiêu:** Mở `/quan-tri` là biết sáng nay đã phát hành chưa.
- **File:** `frontend/src/app/quan-tri/layout.tsx`, `frontend/src/app/quan-tri/page.tsx`, `frontend/src/components/TopBar.tsx`
- **Làm gì:**
  1. Bố cục riêng có thanh bên. Thanh trên hiện liên kết "Quản trị" cho quản trị.
  2. Không đủ quyền: "Bạn không có quyền xem trang này" và đường về trang chủ.
  3. Một câu kết luận, các bước của lần chạy gần nhất, độ trễ trạm, 14 lần chạy.
  4. Trạng thái ghi bằng chữ. Có trạng thái "Đang khởi động" khi API thức.
- **Xong khi:**
  - Khách và thành viên vào thẳng đường dẫn thấy trang từ chối.
  - Thử ngày lỗi: thấy "CHƯA phát hành hôm nay" kèm lý do.
  - Dùng được bằng bàn phím.
- **Yêu cầu:** FR42, US8, FR19
- **Phụ thuộc:** K5

### K9. Trang `/quan-tri/du-lieu` [P]
- **Mục tiêu:** Loại và khôi phục số đo trên giao diện.
- **File:** `frontend/src/app/quan-tri/du-lieu/page.tsx`
- **Làm gì:**
  1. Biểu đồ theo giờ kèm bảng, chọn khoảng, nhập lý do; nhắc rằng lý do hiện công khai, không ghi thông tin cá nhân.
  2. Xem trước ảnh hưởng, rồi xác nhận, nói rõ hậu quả.
  3. Danh sách khoảng đã loại kèm nút khôi phục.
- **Xong khi:**
  - Chưa xem trước hoặc chưa nhập lý do thì không xác nhận được.
  - Hủy thì không ghi gì.
  - Loại rồi khôi phục chạy được. Người không đủ quyền thấy trang từ chối.
- **Yêu cầu:** US9, FR41, FR42, FR19
- **Phụ thuộc:** K6, K8

### K10. Trang `/quan-tri/nguoi-dung` [P]
- **Mục tiêu:** Quản lý tài khoản trên giao diện.
- **File:** `frontend/src/app/quan-tri/nguoi-dung/page.tsx`
- **Làm gì:**
  1. Ô tìm, bảng email, quyền, trạng thái, ngày tạo, phân trang.
  2. Khóa và đổi quyền có bước xác nhận nói rõ hậu quả.
  3. Nút của quản trị viên cuối cùng bị vô hiệu kèm giải thích.
- **Xong khi:**
  - Thử tìm, khóa, mở khóa, đổi quyền.
  - Máy chủ trả 409 thì hiện lời giải thích.
  - Người không đủ quyền thấy trang từ chối.
- **Yêu cầu:** US10, FR36, FR41, FR42
- **Phụ thuộc:** K7, K8

### K11. Trang `/quan-tri/nhat-ky` [P]
- **Mục tiêu:** Xem ai đã làm gì, lúc nào.
- **File:** `frontend/src/app/quan-tri/nhat-ky/page.tsx`
- **Làm gì:**
  1. Bảng chỉ đọc: người làm, việc, chi tiết, giờ Hà Nội, gồm thao tác quản trị và lần bị từ chối.
  2. Không có nút sửa hay xóa.
- **Xong khi:**
  - Thao tác ở K9, K10 và một lần bị từ chối hiện ở đây.
  - Người không đủ quyền thấy trang từ chối.
- **Yêu cầu:** US11, FR42, FR49
- **Phụ thuộc:** K4, K8
