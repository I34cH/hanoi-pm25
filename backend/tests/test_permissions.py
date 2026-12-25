import pytest
from authdata import add_user, bearer, signup, token


def audit(conn):
    return conn.execute("SELECT actor_id, action, detail FROM app.audit_log ORDER BY id").fetchall()


@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
def test_guest_is_401(client, method):
    r = client.request(method, "/api/me")
    assert r.status_code == 401 and r.json() == {"detail": "Bạn cần đăng nhập"}


def test_cookie_alone_is_not_a_login(client, conn):
    raw = token(add_user(conn))
    for name in ("access_token", "sb-du-an-test-auth-token", "Authorization"):
        assert client.get("/api/me", headers={"Cookie": f"{name}={raw}"}).status_code == 401


def test_first_login_creates_a_member_and_can_repeat(client, conn):
    user = signup(conn)
    assert client.get("/api/me", headers=bearer(user)).status_code == 401
    for _ in range(2):
        r = client.post("/api/me", headers=bearer(user))
        assert r.status_code == 200 and r.json() == {"email": "a@example.com", "role": "member"}
        assert r.headers["Cache-Control"] == "no-store"
    assert conn.execute("SELECT id, role, locked FROM app.users").fetchall() == [(user, "member", False)]


def test_login_again_updates_the_email_but_never_the_role(client, conn):
    user = add_user(conn, "cu@example.com", role="admin")
    r = client.post("/api/me", headers=bearer(user, email="moi@example.com"))
    assert r.json() == {"email": "moi@example.com", "role": "admin"}


def test_role_in_the_token_means_nothing(client, conn):
    user = signup(conn)
    fake = {"role": "admin", "user_metadata": {"role": "admin"}, "app_metadata": {"role": "admin"}}
    assert client.post("/api/me", headers=bearer(user, **fake)).json()["role"] == "member"
    assert client.get("/api/admin/audit", headers=bearer(user, **fake)).status_code == 403


def test_locking_works_on_the_next_call_with_the_old_token(client, conn):
    user = add_user(conn, role="admin")
    headers = bearer(user)
    assert client.get("/api/admin/audit", headers=headers).status_code == 200
    conn.execute("UPDATE app.users SET locked = true")
    for method, path in (("GET", "/api/me"), ("POST", "/api/me"), ("DELETE", "/api/me"), ("GET", "/api/admin/audit")):
        r = client.request(method, path, headers=headers)
        assert r.status_code == 403 and "khóa" in r.json()["detail"], path
    assert client.get("/api/history", headers=headers).status_code == 200  # vẫn xem được như khách
    assert conn.execute("SELECT locked FROM app.users").fetchall() == [(True,)]


def test_deleted_person_cannot_come_back_with_the_old_token(client, conn):
    user = add_user(conn)
    conn.execute("DELETE FROM auth.users")
    assert client.post("/api/me", headers=bearer(user)).status_code == 401
    assert client.get("/api/me", headers=bearer(user)).status_code == 401
    assert conn.execute("SELECT count(*) FROM app.users").fetchone()[0] == 0


def test_denied_is_logged_once_a_minute_and_401_is_not(client, conn):
    user = add_user(conn)
    client.get("/api/admin/audit")
    for _ in range(5):
        assert client.get("/api/admin/audit", headers=bearer(user)).status_code == 403
    assert audit(conn) == [(user, "denied", {"method": "GET", "path": "/api/admin/audit"})]
    conn.execute("UPDATE app.audit_log SET at = at - interval '2 minutes'")
    client.get("/api/admin/audit", headers=bearer(user))
    assert len(audit(conn)) == 2


def test_body_and_query_cannot_choose_another_user(client, conn):
    a, b = add_user(conn), add_user(conn, "b@example.com")
    assert client.get("/api/me", params={"user_id": str(b)}, headers=bearer(a)).status_code == 422
    r = client.request("DELETE", "/api/me", json={"user_id": str(b)}, headers=bearer(a))
    assert r.status_code == 204
    assert conn.execute("SELECT id FROM app.users").fetchall() == [(b,)]
