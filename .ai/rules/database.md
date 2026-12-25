# Luật database

- SQL thuần và psycopg 3. Không SQLAlchemy, không Alembic ([quyết định 002](../decisions/002-sql-thuan.md)).
- Mọi bảng nằm trong schema `app`, không dùng `public`.
- Migration đặt tên tiếp số (`002_...sql`), bọc trong `BEGIN` và `COMMIT`, ghi lệnh chạy ở đầu file.
- Loại số đo là thêm dòng vào `measurement_exclusions`, không xóa `measurements`.
- Quyền từng tài khoản DB theo bảng trong [spec 03](../../docs/spec/03-database.md). Không ghi mật khẩu vào file SQL.
- Kết nối tới DB ngoài máy bắt buộc TLS; `db.conn_params` đã lo việc này.
- Đổi schema thì sửa spec 03 cùng lúc, và thêm bảng mới vào lệnh `TRUNCATE` trong `backend/tests/conftest.py`.
