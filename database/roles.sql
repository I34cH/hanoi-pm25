-- Hai tài khoản của ứng dụng. Chạy lại nhiều lần được, sau các migration:
--   docker compose exec db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /database/roles.sql'
-- Mật khẩu không ghi ở đây. Chủ DB tự đặt bằng lệnh \password pipeline và \password api trong psql.
BEGIN;

DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['pipeline', 'api'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I LOGIN', r);
    END IF;
  END LOOP;
  -- Hai tài khoản có sẵn của Supabase. Trên máy mình thì không có.
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA app FROM %I', r);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app FROM %I', r);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM %I', r);
  END LOOP;
END $$;

REVOKE ALL ON SCHEMA app FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA app FROM PUBLIC, pipeline, api;
GRANT USAGE ON SCHEMA app TO pipeline, api;

GRANT SELECT, INSERT, UPDATE ON app.measurements, app.weather_forecasts TO pipeline;
GRANT SELECT, INSERT ON app.forecasts, app.measurement_exclusions TO pipeline;
GRANT SELECT, INSERT, UPDATE ON app.pipeline_runs TO pipeline;

GRANT SELECT ON app.measurements, app.weather_forecasts, app.forecasts, app.pipeline_runs TO api;
GRANT SELECT, INSERT, UPDATE ON app.measurement_exclusions, app.users TO api;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.alert_settings TO api;
GRANT SELECT, INSERT ON app.audit_log TO api;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC, pipeline, api;
GRANT EXECUTE ON FUNCTION app.delete_account(uuid) TO api;

COMMIT;
