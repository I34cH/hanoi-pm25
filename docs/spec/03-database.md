# SPEC 03: Cơ sở dữ liệu

Mọi bảng nằm trong schema `app`, không dùng `public` (lý do: FR51 ở [SPEC 10](10-bao-mat.md)).

## R1: dữ liệu và dự báo (`001_init.sql`, `004_lead_day_4.sql`)

```sql
CREATE TABLE measurements (
  sensor_id integer     NOT NULL,
  hour_utc  timestamptz NOT NULL,          -- đầu giờ
  pm25      real        NOT NULL CHECK (pm25 >= 0),
  PRIMARY KEY (sensor_id, hour_utc)
);
CREATE TABLE weather_forecasts (
  valid_utc timestamptz NOT NULL,
  lead_day  smallint    NOT NULL CHECK (lead_day BETWEEN 1 AND 4),
  temperature real, humidity real, wind_speed real,
  wind_direction real, precipitation real, pressure real,
  PRIMARY KEY (valid_utc, lead_day)
);
CREATE TABLE forecasts (
  issued_on   date NOT NULL,
  target_date date NOT NULL,
  sensor_id   integer NOT NULL,
  model       text NOT NULL CHECK (model IN ('ridge', 'persistence', 'cams')),
  pm25        real NOT NULL,
  lo80        real,
  hi80        real,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (issued_on, target_date, sensor_id, model)
);
CREATE TABLE measurement_exclusions (
  sensor_id  integer     NOT NULL,
  hour_utc   timestamptz NOT NULL,
  reason     text        NOT NULL CHECK (length(trim(reason)) > 0),
  source     text        NOT NULL CHECK (source IN ('auto', 'admin')),
  restored   boolean     NOT NULL DEFAULT false,  -- đã khôi phục thì số đo được dùng lại
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sensor_id, hour_utc)
);
```

`forecasts` chỉ được thêm, không được sửa: ghi bằng `ON CONFLICT DO NOTHING`. Hai bảng kia ghi đè được,
vì nguồn có thể bổ sung dữ liệu muộn.

## R2: tài khoản (`002_accounts.sql`)

Người dùng và phiên đăng nhập do Supabase giữ trong schema `auth`. Ta chỉ thêm phần của mình:

```sql
CREATE TABLE users (
  id         uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email      text NOT NULL,
  role       text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  locked     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE alert_settings (            -- không có dòng nghĩa là không đặt ngưỡng
  user_id       uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  threshold     smallint NOT NULL CHECK (threshold IN (25, 50, 80)),
  early_warning boolean NOT NULL DEFAULT false
);
CREATE TABLE audit_log (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid   NOT NULL,                -- không khóa ngoại: còn lại sau khi tài khoản bị xóa
  action   text   NOT NULL,
  detail   jsonb  NOT NULL,                -- không chứa email
  at       timestamptz NOT NULL DEFAULT now()
);
```

Tự xóa tài khoản đi qua hàm `app.delete_account(uuid)` (`SECURITY DEFINER`, đặt `search_path` cố định), để API không phải
giữ khóa quản trị của Supabase. Đã chạy đúng với Supabase trên máy (2026-12-25); còn phải thử trên dự án trên mạng. Không
được thì mới dùng khóa bí mật và Admin API.

Trên máy, trong CI và trong DB tạm của job hằng ngày, `database/local/auth_stub.sql` tạo `auth.users(id uuid PRIMARY KEY)`,
chạy trước migration 002. File này không chạy trên Supabase. Sau mỗi migration thì chạy lại `database/roles.sql`.

## R3: quản trị (`003_admin.sql`)

```sql
CREATE TABLE pipeline_runs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  step        text NOT NULL CHECK (step IN ('ingest', 'forecast', 'log', 'refresh')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  ok          boolean,                     -- NULL khi đang chạy
  message     text
);
```

Loại số đo là **thêm dòng** vào `measurement_exclusions` (tạo từ R1), không xóa `measurements`. Khôi phục là đặt
`restored = true`. Job hằng ngày ghi bằng `ON CONFLICT DO NOTHING`, nên không loại lại giờ mà quản trị đã khôi phục.
Loại một giờ đã có dòng thì cập nhật lý do và đặt `restored = false`.

## Quyền ở tầng database

| Bảng | Tài khoản `pipeline` | Tài khoản `api` |
| --- | --- | --- |
| `measurements`, `weather_forecasts` | đọc, thêm, sửa | đọc |
| `forecasts` | đọc, **chỉ thêm** | đọc |
| `users` | không | đọc, thêm, sửa |
| `alert_settings` | không | đọc, thêm, sửa, xóa |
| `measurement_exclusions` | đọc, **chỉ thêm** | đọc; từ R3 thêm quyền thêm, sửa |
| `pipeline_runs` | đọc, thêm, sửa | đọc |
| `audit_log` | không | đọc, **chỉ thêm** |

Vì không tài khoản nào có quyền sửa `forecasts`, quy tắc "không ai sửa dự báo cũ" vẫn đúng khi code có lỗi.
Chủ sở hữu database vẫn sửa được bằng tay. Nhánh `forecast-log` trên GitHub (FR53) là bằng chứng độc lập để người ngoài đối
chiếu.
