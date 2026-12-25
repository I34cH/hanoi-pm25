import pytest
from authdata import add_user, bearer

URL = "/api/me/alert"
UNSET = {"threshold": None, "early_warning": False}


def rows(conn):
    return conn.execute("SELECT user_id, threshold, early_warning FROM app.alert_settings").fetchall()


@pytest.mark.parametrize("method", ["get", "put", "delete"])
def test_khach_bi_tu_choi(client, method):
    assert client.request(method.upper(), URL).status_code == 401


def test_dat_doi_va_bo_nguong(client, conn):
    auth = bearer(add_user(conn))
    first = client.get(URL, headers=auth)
    assert first.json() == UNSET and first.headers["Cache-Control"] == "no-store"
    assert client.delete(URL, headers=auth).status_code == 204
    saved = client.put(URL, headers=auth, json={"threshold": 25})
    assert saved.json() == {"threshold": 25, "early_warning": False}
    client.put(URL, headers=auth, json={"threshold": 80, "early_warning": True})
    assert client.get(URL, headers=auth).json() == {"threshold": 80, "early_warning": True}
    assert len(rows(conn)) == 1
    assert client.delete(URL, headers=auth).status_code == 204
    assert client.get(URL, headers=auth).json() == UNSET


@pytest.mark.parametrize("body", [
    {"threshold": 30},
    {"threshold": True},
    {"threshold": None},
    {},
    {"threshold": 50, "early_warning": "yes"},
    {"threshold": 50, "early_warning": "true"},
    {"threshold": 50, "early_warning": 1},
    {"threshold": 50, "user_id": "00000000-0000-0000-0000-000000000000"},
    {"threshold": 50, "role": "admin"},
    {"threshold": 50, "locked": False},
])
def test_du_lieu_sai_khong_doi_gi(client, conn, body):
    user = add_user(conn)
    client.put(URL, headers=bearer(user), json={"threshold": 25})
    assert client.put(URL, headers=bearer(user), json=body).status_code == 422
    assert rows(conn) == [(user, 25, False)]
    assert conn.execute("SELECT role, locked FROM app.users").fetchone() == ("member", False)


def test_khong_thay_hay_doi_cua_nguoi_khac(client, conn):
    a, b = add_user(conn), add_user(conn, "b@example.com")
    client.put(URL, headers=bearer(a), json={"threshold": 80, "early_warning": True})
    assert client.get(URL, headers=bearer(b)).json() == UNSET
    client.put(URL, headers=bearer(b), json={"threshold": 25})
    client.delete(URL, headers=bearer(b))
    assert rows(conn) == [(a, 80, True)]
    assert client.get(f"{URL}?user_id={a}", headers=bearer(b)).status_code == 422


@pytest.mark.parametrize("method", ["get", "put", "delete"])
def test_nguoi_bi_khoa_bi_tu_choi(client, conn, method):
    auth = bearer(add_user(conn, locked=True))
    body = {"json": {"threshold": 50}} if method == "put" else {}
    assert client.request(method.upper(), URL, headers=auth, **body).status_code == 403
    assert rows(conn) == []
