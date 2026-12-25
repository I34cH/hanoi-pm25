# Giai đoạn I: Tài khoản (R2)

Cách làm: [SPEC 06](../spec/06-xac-thuc-phan-quyen.md). Quyền: [PRD 03](../prd/03-phan-quyen.md). Supabase cho biết người đó là ai; FastAPI và `app.users` quyết định được làm gì.

### I1. Migration 002, giả lập `auth` và quyền bảng
- **Mục tiêu:** Có bảng người dùng, ngưỡng và hàm xóa tài khoản.
- **File:** `database/migrations/002_accounts.sql`, `database/local/auth_stub.sql`, `database/roles.sql`, `backend/tests/conftest.py`, `backend/tests/test_accounts_db.py`
- **Làm gì:**
  1. `auth_stub.sql` tạo `auth.users(id uuid PRIMARY KEY)`, chỉ chạy khi test trên máy.
  2. Chép 3 bảng `app.users`, `app.alert_settings`, `app.audit_log` từ SPEC 03. `actor_id` là `uuid`.
  3. Viết `app.delete_account(uuid)`: `SECURITY DEFINER`, `search_path` cố định, chỉ `api` được gọi.
  4. Cấp quyền theo SPEC 03.
- **Xong khi:**
  - Test ngưỡng 30, `role` lạ bị từ chối.
  - Test xóa dòng `auth.users` thì `users` và `alert_settings` mất theo.
  - Test `pipeline` không đọc được 3 bảng và không gọi được hàm.
  - Test `api` không sửa, không xóa được `audit_log`; xóa tài khoản không xóa dòng nhật ký.
  - Test `anon` và `authenticated` không có quyền gì trong `app`.
- **Yêu cầu:** FR33, FR51
- **Phụ thuộc:** H4

### I2. Bật đăng nhập Google trong Supabase [Bạn]
- **Mục tiêu:** Đăng nhập được bằng Google, không có cách nào khác.
- **File:** `.env.example`, `backend/app/config.py`
- **Làm gì:**
  1. Xem tài liệu hiện hành của Supabase Auth với Google.
  2. Tạo client ở Google, nhập khóa trong trang quản trị Supabase.
  3. Chỉ bật Google, tắt đăng ký bằng email. Chỉ cho phép địa chỉ quay về là `/auth/callback` của web (máy cục bộ và bản thật).
  4. Đặt `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Chạy migration 002 trên Supabase.
- **Xong khi:**
  - Thử đăng ký bằng email và mật khẩu bị từ chối.
  - Địa chỉ quay về lạ bị từ chối.
  - Khóa Google không nằm trong repo.
- **Yêu cầu:** FR21
- **Phụ thuộc:** I1

### I3. Thử `delete_account` trên Supabase thật [Bạn]
- **Mục tiêu:** Biết chắc hàm xóa được người dùng trên dự án thật.
- **File:** `database/migrations/002_accounts.sql`, `backend/app/accounts/delete.py`
- **Làm gì:**
  1. Đăng nhập một tài khoản thử của mình.
  2. Gọi `app.delete_account` bằng tài khoản `api`.
  3. Không xóa được `auth.users` thì chuyển sang khóa bí mật và Admin API (xem tài liệu hiện hành), khóa chỉ đặt ở máy chủ API.
  4. Ghi kết quả đã thử vào đầu `delete.py`.
- **Xong khi:**
  - Người dùng thử biến mất khỏi `auth.users`, `app.users`, `app.alert_settings`.
  - Nếu dùng phương án dự phòng: khóa bí mật không nằm trong repo, log hay JS của web.
- **Yêu cầu:** FR33
- **Phụ thuộc:** I2

### I4. Kiểm tra token
- **Mục tiêu:** API chỉ tin token do đúng dự án Supabase ký.
- **File:** `backend/app/accounts/tokens.py`, `backend/tests/test_tokens.py`, `backend/requirements.txt`
- **Làm gì:**
  1. Xem tài liệu hiện hành về JWT của Supabase và thư viện kiểm tra JWT trước khi cài.
  2. Kiểm tra chữ ký bằng khóa công khai (JWKS), danh sách thuật toán bất đối xứng cố định, `iss`, `aud`, `exp`.
  3. Lưu tạm khóa, không tải lại ở mỗi lần gọi.
- **Xong khi:**
  - Test token hết hạn, sai chữ ký, `alg=none`, đổi sang HS256, sai `iss`, sai `aud`, token dự án khác: đều 401.
  - Test hai lần gọi chỉ tải JWKS một lần.
- **Yêu cầu:** FR22
- **Phụ thuộc:** I2

### I5. Quyền, `POST` và `GET /api/me`
- **Mục tiêu:** Mọi endpoint cần quyền được chặn ở máy chủ.
- **File:** `backend/app/accounts/deps.py`, `backend/app/accounts/routes.py`, `backend/app/main.py`, `backend/tests/test_permissions.py`
- **Làm gì:**
  1. `optional_user`, `require_member`, `require_admin`. Đọc quyền và khóa từ DB ở mỗi lần gọi, không đọc từ token hay `user_metadata`.
  2. Chỉ nhận token ở header `Authorization`, không đọc cookie.
  3. `POST /api/me` (token hợp lệ) tạo dòng `users` nếu chưa có, luôn là `member`.
  4. `GET /api/me` trả email và quyền.
- **Xong khi:**
  - Test khách: `POST` và `GET /api/me` đều 401.
  - Test gọi chỉ bằng cookie nhận 401.
  - Test `require_admin` (route giả): khách 401, thành viên 403, quản trị qua.
  - Test `user_metadata` ghi `role: admin` vẫn 403.
  - Test khóa tài khoản rồi dùng token cũ: bị từ chối ngay.
  - Test `POST` hai lần không lỗi; token của người đã xóa không tạo lại được tài khoản.
- **Yêu cầu:** FR23, FR24, FR25, FR26, FR33, SC7
- **Phụ thuộc:** I4

### I6. Đăng nhập, đăng xuất trên web
- **Mục tiêu:** Người dùng đăng nhập bằng Google từ web và luôn về `/tai-khoan`.
- **File:** `frontend/src/app/auth/callback/route.ts`, `frontend/src/lib/auth.ts`, `frontend/src/components/TopBar.tsx`, `frontend/next.config.ts`
- **Làm gì:**
  1. Xem tài liệu hiện hành của Supabase với Next.js trước khi cài.
  2. `/auth/callback` đổi mã lấy phiên, gọi `POST /api/me`, chuyển tới `/tai-khoan`. Không nhận địa chỉ quay về từ tham số.
  3. Góc "Đăng nhập / Tài khoản" tải sau, lỗi thì hiện "Đăng nhập".
  4. Thêm Supabase vào `connect-src` của CSP.
- **Xong khi:**
  - Đăng nhập, đăng xuất chạy được.
  - `?next=https://...` không có tác dụng.
  - Tắt API: trang công khai vẫn đủ. Không trang công khai nào đòi đăng nhập.
  - Console không có lỗi CSP.
- **Yêu cầu:** FR21, FR43, US6
- **Phụ thuộc:** I5

### I7. Cấp quản trị viên đầu tiên [P]
- **Mục tiêu:** Có một quản trị viên mà không cần sửa DB bằng tay.
- **File:** `backend/app/accounts/grant_admin.py`, `backend/tests/test_grant_admin.py`
- **Làm gì:**
  1. `python -m app.accounts.grant_admin <email>` đổi quyền của người đã đăng nhập.
  2. Không có người đó thì báo lỗi, không tạo mới.
  3. [Bạn] bật xác minh hai bước cho tài khoản Google quản trị.
- **Xong khi:**
  - Test email có thì thành `admin`.
  - Test email chưa đăng nhập thì mã thoát khác 0, bảng không đổi.
  - Xác minh hai bước đã bật.
- **Yêu cầu:** FR27
- **Phụ thuộc:** I5

### I8. API xóa tài khoản
- **Mục tiêu:** Người dùng tự xóa mọi dữ liệu của mình.
- **File:** `backend/app/accounts/routes.py`, `backend/app/accounts/delete.py`, `backend/app/accounts/guard.py`, `backend/tests/test_delete_account.py`
- **Làm gì:**
  1. `DELETE /api/me` xóa theo id trong token, theo cách đã chốt ở I3.
  2. Tài khoản bị khóa không tự xóa được.
  3. `guard.py` chặn mất quản trị viên cuối cùng: kiểm tra và ghi trong một transaction có khóa dòng. K7 dùng lại.
- **Xong khi:**
  - Test khách 401; tài khoản bị khóa bị từ chối.
  - Test xóa xong thì người dùng và ngưỡng mất.
  - Test quản trị viên cuối cùng nhận 409.
  - Test hai quản trị viên tự xóa cùng lúc: chỉ một người xóa được.
- **Yêu cầu:** FR28, FR33, US7, SC7
- **Phụ thuộc:** I3, I5

### I9. Trang `/tai-khoan`: tài khoản và các trạng thái
- **Mục tiêu:** Thành viên thấy email, đăng xuất và xóa tài khoản được.
- **File:** `frontend/src/app/tai-khoan/page.tsx`
- **Làm gì:**
  1. Email ở trên; vùng riêng cuối trang: đăng xuất, xóa tài khoản.
  2. Xóa có bước xác nhận nói rõ hậu quả.
  3. Chưa đăng nhập: giải thích lợi ích và nút đăng nhập Google.
  4. Bị khóa: "Tài khoản này đã bị khóa."
  5. API đang thức: "Đang khởi động, có thể mất khoảng 1 phút", tự thử lại. Hết phiên: mời đăng nhập lại.
- **Xong khi:**
  - Thử đủ các trạng thái ở bước 3-5.
  - Hủy ở bước xác nhận thì không xóa gì.
  - Người bị khóa vẫn xem được mọi trang công khai.
  - Xem được ở 360 px, dùng hết bằng bàn phím.
- **Yêu cầu:** US7, FR41, FR19
- **Phụ thuộc:** I6, I8
