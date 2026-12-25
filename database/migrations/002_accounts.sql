-- Tài khoản, ngưỡng cảnh báo, nhật ký (SPEC 03).
-- Trên máy phải chạy database/local/auth_stub.sql trước. Trên Supabase thì schema auth đã có sẵn.
-- Chạy xong thì chạy lại database/roles.sql để cấp quyền bảng.
BEGIN;

CREATE TABLE app.users (
  id         uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email      text NOT NULL,
  role       text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  locked     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Không có dòng nghĩa là không đặt ngưỡng.
CREATE TABLE app.alert_settings (
  user_id       uuid PRIMARY KEY REFERENCES app.users ON DELETE CASCADE,
  threshold     smallint NOT NULL CHECK (threshold IN (25, 50, 80)),
  early_warning boolean NOT NULL DEFAULT false
);

-- actor_id không có khóa ngoại: nhật ký còn lại sau khi tài khoản bị xóa. detail không chứa email.
CREATE TABLE app.audit_log (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  action   text NOT NULL,
  detail   jsonb NOT NULL,
  at       timestamptz NOT NULL DEFAULT now()
);

-- Chạy bằng quyền chủ DB, để API xóa được người dùng mà không phải giữ khóa quản trị của Supabase.
CREATE FUNCTION app.delete_account(target uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$ DELETE FROM auth.users WHERE id = target $$;
REVOKE ALL ON FUNCTION app.delete_account(uuid) FROM PUBLIC;

COMMIT;
