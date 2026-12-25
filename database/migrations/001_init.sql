-- Chạy: docker compose exec db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /database/migrations/001_init.sql'
BEGIN;

CREATE SCHEMA app;

CREATE TABLE app.measurements (
  sensor_id integer     NOT NULL,
  hour_utc  timestamptz NOT NULL,          -- đầu giờ
  pm25      real        NOT NULL CHECK (pm25 >= 0),
  PRIMARY KEY (sensor_id, hour_utc)
);

CREATE TABLE app.weather_forecasts (
  valid_utc timestamptz NOT NULL,
  lead_day  smallint    NOT NULL CHECK (lead_day BETWEEN 1 AND 3),
  temperature real, humidity real, wind_speed real,
  wind_direction real, precipitation real, pressure real,
  PRIMARY KEY (valid_utc, lead_day)
);

-- Chỉ được thêm, không được sửa.
CREATE TABLE app.forecasts (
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

CREATE TABLE app.measurement_exclusions (
  sensor_id  integer     NOT NULL,
  hour_utc   timestamptz NOT NULL,
  reason     text        NOT NULL CHECK (length(trim(reason)) > 0),
  source     text        NOT NULL CHECK (source IN ('auto', 'admin')),
  restored   boolean     NOT NULL DEFAULT false,  -- đã khôi phục thì số đo được dùng lại
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sensor_id, hour_utc)
);

COMMIT;
