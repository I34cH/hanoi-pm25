import psycopg
import pytest
from conftest import MIGRATIONS

from app.forecast import issue as issue_cli
from app.ingest import __main__ as ingest_cli
from tests.test_ingest import NOW as INGEST_NOW, sources  # noqa: F401
from tests.test_issue import NOW, ready  # noqa: F401

PRIVATE = ("users", "alert_settings", "audit_log")
TABLES = ("measurements", "weather_forecasts", "forecasts", "measurement_exclusions", "pipeline_runs", *PRIVATE)
ACTIONS = ("SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE")
ALLOWED = {
    "pipeline": {
        "measurements": {"SELECT", "INSERT", "UPDATE"},
        "weather_forecasts": {"SELECT", "INSERT", "UPDATE"},
        "forecasts": {"SELECT", "INSERT"},
        "measurement_exclusions": {"SELECT", "INSERT"},
        "pipeline_runs": {"SELECT", "INSERT", "UPDATE"},
        **{t: set() for t in PRIVATE},
    },
    "api": {
        "measurements": {"SELECT"},
        "weather_forecasts": {"SELECT"},
        "forecasts": {"SELECT"},
        "measurement_exclusions": {"SELECT", "INSERT", "UPDATE"},
        "pipeline_runs": {"SELECT"},
        "users": {"SELECT", "INSERT", "UPDATE"},
        "alert_settings": {"SELECT", "INSERT", "UPDATE", "DELETE"},
        "audit_log": {"SELECT", "INSERT"},
    },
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


def test_only_api_can_call_delete_account(conn):
    def allowed(role):
        return conn.execute("SELECT has_function_privilege(%s, 'app.delete_account(uuid)', 'EXECUTE')", (role,)).fetchone()[0]

    assert allowed("api") and not allowed("pipeline")
    # Gọi được hàm nhưng không chạm thẳng vào bảng của Supabase.
    assert not conn.execute("SELECT has_schema_privilege('api', 'auth', 'USAGE')").fetchone()[0]


def test_supabase_public_roles_get_nothing(conn, db_params):
    """Chạy trong transaction rồi hủy, để không để lại role anon, authenticated trên máy."""
    sql = (MIGRATIONS.parent / "roles.sql").read_text(encoding="utf-8")
    body = sql.replace("BEGIN;", "", 1).replace("COMMIT;", "")
    with psycopg.connect(**db_params) as c:
        for role in ("anon", "authenticated"):
            c.execute(f"CREATE ROLE {role}")
            c.execute(f"GRANT ALL ON SCHEMA app TO {role}")
            c.execute(f"GRANT ALL ON ALL TABLES IN SCHEMA app TO {role}")
            c.execute(f"GRANT ALL ON ALL FUNCTIONS IN SCHEMA app TO {role}")
        c.execute(body)
        for role in ("anon", "authenticated"):
            assert not c.execute("SELECT has_schema_privilege(%s, 'app', 'USAGE')", (role,)).fetchone()[0]
            assert not c.execute(
                "SELECT has_function_privilege(%s, 'app.delete_account(uuid)', 'EXECUTE')", (role,)).fetchone()[0]
            for table in TABLES:
                assert not c.execute(
                    "SELECT has_table_privilege(%s, %s, 'SELECT, INSERT, UPDATE, DELETE')", (role, f"app.{table}")
                ).fetchone()[0], table
        c.rollback()
