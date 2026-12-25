-- Các lần chạy của job hằng ngày (SPEC 03). Chạy xong thì chạy lại database/roles.sql.
BEGIN;

CREATE TABLE app.pipeline_runs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  step        text NOT NULL CHECK (step IN ('ingest', 'forecast', 'log', 'refresh')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  ok          boolean,  -- NULL khi đang chạy
  message     text
);

COMMIT;
