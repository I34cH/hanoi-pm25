# 002: SQL thuần và psycopg, không ORM

## Bối cảnh

Schema nhỏ. Quyền và ràng buộc nằm ở database.

## Chọn

Migration là file SQL trong `database/migrations`. Code Python gọi thẳng psycopg 3.

## Đã cân nhắc

SQLAlchemy và Alembic.

## Hệ quả

Ít thư viện, đọc được đúng câu lệnh chạy. Phải tự đánh số và tự chạy migration.
