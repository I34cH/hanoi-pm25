import psycopg
import pytest
from conftest import MIGRATIONS

from app.forecast import issue as issue_cli
from app.ingest import __main__ as ingest_cli
from tests.test_ingest import NOW as INGEST_NOW, sources  # noqa: F401
from tests.test_issue import NOW, ready  # noqa: F401

TABLES = ("measurements", "weather_forecasts", "forecasts", "measurement_exclusions")
ACTIONS = ("SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE")
ALLOWED = {
    "pipeline": {
        "measurements": {"SELECT", "INSERT", "UPDATE"},
        "weather_forecasts": {"SELECT", "INSERT", "UPDATE"},
        "forecasts": {"SELECT", "INSERT"},
        "measurement_exclusions": {"SELECT", "INSERT"},
    },
    "api": {t: {"SELECT"} for t in TABLES},
}


@pytest.fixture(autouse=True)
def roles(conn):
    sql = (MIGRATIONS.parent / "roles.sql").read_text(encoding="utf-8")
    conn.execute(sql)
    conn.execute(sql)  # chạy lại không lỗi


@pytest.mark.parametrize("role", ["pipeline", "api"])
def test_permissions_match_the_spec_table(conn, role):
    for table in TABLES:
        got = {
            a for a in ACTIONS
            if conn.execute("SELECT has_table_privilege(%s, %s, %s)", (role, f"app.{table}", a)).fetchone()[0]
        }
        assert got == ALLOWED[role][table], table
    flags = conn.execute(
        "SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls FROM pg_roles WHERE rolname = %s", (role,)
    ).fetchone()
    assert not any(flags)


@pytest.mark.parametrize("role", ["pipeline", "api"])
@pytest.mark.parametrize("statement", ["UPDATE app.forecasts SET pm25 = 0", "DELETE FROM app.forecasts"])
def test_nobody_can_change_an_issued_forecast(conn, role, statement):
    conn.execute(f"SET ROLE {role}")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute(statement)


def test_daily_job_works_with_the_pipeline_account(ready):  # noqa: F811
    ready.execute("SET ROLE pipeline")
    assert issue_cli.issue(ready, NOW) == 0


def test_ingest_works_with_the_pipeline_account(conn, sources):  # noqa: F811
    conn.execute("SET ROLE pipeline")
    ingest_cli.ingest(conn, INGEST_NOW)
    ingest_cli.ingest(conn, INGEST_NOW)


def test_api_answers_with_the_api_account(client, monkeypatch):
    from app import db
    real = db.connect

    def as_api():
        c = real()
        c.execute("SET ROLE api")
        return c

    monkeypatch.setattr(db, "connect", as_api)
    for path in ("/health", "/api/history", "/api/scores", "/api/export.csv?from=2026-01-01&to=2026-01-02"):
        assert client.get(path).status_code == 200, path
