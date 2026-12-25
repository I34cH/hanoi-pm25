import psycopg
import pytest
from authdata import add_user


def count(conn, table):
    return conn.execute(f"SELECT count(*) FROM {table}").fetchone()[0]


@pytest.fixture
def user(conn):
    user_id = add_user(conn)
    conn.execute("INSERT INTO app.alert_settings VALUES (%s, 50)", (user_id,))
    conn.execute("INSERT INTO app.audit_log (actor_id, action, detail) VALUES (%s, 'x', '{}')", (user_id,))
    return user_id


@pytest.mark.parametrize("statement", [
    "UPDATE app.users SET role = 'owner'",
    "UPDATE app.alert_settings SET threshold = 30",
    "INSERT INTO app.pipeline_runs (step) VALUES ('la')",
])
def test_bad_values_are_refused(conn, user, statement):
    with pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(statement)


def test_delete_function_removes_everything_but_the_audit_log(conn, user):
    other = add_user(conn, "b@example.com")
    conn.execute("SET ROLE api")
    conn.execute("SELECT app.delete_account(%s)", (user,))
    conn.execute("RESET ROLE")
    assert conn.execute("SELECT id FROM app.users").fetchall() == [(other,)]
    assert count(conn, "auth.users") == 1 and count(conn, "app.alert_settings") == 0
    assert count(conn, "app.audit_log") == 1
