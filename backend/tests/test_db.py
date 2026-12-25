from datetime import datetime, timezone

import psycopg
import pytest
from conftest import test_params

from app import config, db

H = datetime(2026, 1, 1, tzinfo=timezone.utc)


def test_tables_in_app_schema_only(conn):
    tables = conn.execute(
        "SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('app', 'public') ORDER BY 2"
    ).fetchall()
    assert tables == [("app", t) for t in (
        "alert_settings", "audit_log", "forecasts", "measurement_exclusions", "measurements", "pipeline_runs",
        "users", "weather_forecasts")]


@pytest.mark.parametrize("statement", [
    "INSERT INTO app.measurements VALUES (1, now(), -1)",
    "INSERT INTO app.weather_forecasts (valid_utc, lead_day) VALUES (now(), 4)",
    "INSERT INTO app.forecasts (issued_on, target_date, sensor_id, model, pm25) VALUES (now(), now(), 1, 'la', 1)",
    "INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source) VALUES (1, now(), ' ', 'auto')",
    "INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source) VALUES (1, now(), 'x', 'la')",
])
def test_bad_rows_are_rejected(conn, statement):
    with pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(statement)


def test_duplicate_key_is_rejected(conn):
    conn.execute("INSERT INTO app.measurements VALUES (1, %s, 5)", (H,))
    with pytest.raises(psycopg.errors.UniqueViolation):
        conn.execute("INSERT INTO app.measurements VALUES (1, %s, 6)", (H,))


def test_excluded_hour_is_skipped_until_restored(conn):
    conn.execute("INSERT INTO app.measurements VALUES (1, %s, 5)", (H,))
    conn.execute(
        "INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source) VALUES (1, %s, 'x', 'auto')", (H,)
    )
    assert db.usable_measurements(conn, 1) == []
    conn.execute("UPDATE app.measurement_exclusions SET restored = true")
    assert db.usable_measurements(conn, 1) == [(H, 5.0)]


def test_remote_database_always_needs_tls():
    assert db.conn_params("postgresql://u:p@db.example.com/x")["sslmode"] == "require"
    assert db.conn_params("postgresql://u:p@db.example.com/x?sslmode=disable")["sslmode"] == "require"
    assert db.conn_params("postgresql://u:p@db.example.com/x?sslmode=verify-full")["sslmode"] == "verify-full"
    assert "sslmode" not in db.conn_params("postgresql+psycopg://u:p@127.0.0.1:5433/x")


def test_session_is_utc(db_params):
    with psycopg.connect(**db_params) as c:
        assert c.execute("SHOW timezone").fetchone() == ("UTC",)


def test_errors_never_show_the_password():
    with pytest.raises(SystemExit) as e:
        db.conn_params("postgresql://u:mat/khau@127.0.0.1:5433/x")
    assert "mat" not in str(e.value) and "khau" not in str(e.value)
    with pytest.raises(psycopg.OperationalError) as e:
        db.connect("postgresql://u:matkhau@127.0.0.1:1/x")
    assert "matkhau" not in str(e.value)


def test_missing_variable_is_named(monkeypatch, tmp_path):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setattr(config, "ENV_FILE", tmp_path / "khong-co")
    with pytest.raises(SystemExit, match="DATABASE_URL"):
        config.env("DATABASE_URL")


@pytest.mark.parametrize("params", [
    {"host": "127.0.0.1", "dbname": "pm25_test"},
    {"host": "db.example.com", "dbname": "pm25"},
])
def test_fixture_refuses_a_database_it_must_not_drop(params):
    with pytest.raises(RuntimeError):
        test_params(params)


def test_connect_never_prepares_statements(conn):
    with db.connect() as c:
        for _ in range(8):  # psycopg mặc định prepare sau 5 lần
            c.execute("SELECT %s::int", (1,))
        assert c.execute("SELECT count(*) FROM pg_prepared_statements").fetchone()[0] == 0
