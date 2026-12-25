-- Giả lập phần của Supabase mà migration 002 cần. Chỉ dùng cho DB trên máy, test và DB tạm trong CI.
-- KHÔNG chạy trên Supabase. Chạy trước 002_accounts.sql.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
