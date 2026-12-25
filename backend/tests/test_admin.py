from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import apidata
import pytest
from authdata import add_user, bearer
from fastapi.routing import APIRoute

from app.admin import audit
from app.admin.routes import router
from app.config import STATION

DAY = date(2026, 3, 10)
ROUTES = [(m, r.path) for r in router.routes if isinstance(r, APIRoute) for m in r.methods]


def hours(first, last, day=DAY):
    return {"from": apidata.at(day, first).isoformat(), "to": (apidata.at(day) + timedelta(hours=last)).isoformat()}


@pytest.fixture
def admin(conn):
    return bearer(add_user(conn, "sep@example.com", role="admin"), email="sep@example.com")


def log(conn):
    return conn.execute("SELECT action, detail FROM app.audit_log ORDER BY id").fetchall()


@pytest.mark.parametrize("method, path", ROUTES)
def test_every_admin_route_is_closed(client, conn, method, path):
    assert path.startswith("/api/admin/")
    url = path.replace("{user_id}", str(uuid4()))
    member = bearer(add_user(conn))
    assert client.request(method, url).status_code == 401
    assert client.request(method, url, headers=member).status_code == 403
    assert client.request(method, url, headers=member, json={}).status_code == 403


def test_audit_newest_first_50_per_page(client, conn, admin):
    for i in range(51):
        audit.write(conn, uuid4(), "x", {"i": i})
    first, second = (client.get("/api/admin/audit", params={"page": p}, headers=admin).json() for p in (1, 2))
    assert first["total"] == 51 and len(first["items"]) == 50 and first["items"][0]["detail"] == {"i": 50}
    assert [i["detail"] for i in second["items"]] == [{"i": 0}]


@pytest.mark.parametrize("path", ["/api/admin/audit?page=0", "/api/admin/audit?la=1", "/api/admin/users?q=%00",
                                  "/api/admin/users?page=x", "/api/admin/users?q=" + "a" * 101])
def test_bad_query_is_422(client, admin, path):
    assert client.get(path, headers=admin).status_code == 422


# Tài khoản

def test_users_are_searched_and_paged_without_alert_settings(client, conn, admin):
    for i in range(50):
        user = add_user(conn, f"nguoi{i}@example.com")
    conn.execute("INSERT INTO app.alert_settings VALUES (%s, 50, true)", (user,))
    assert len(client.get("/api/admin/users?page=2", headers=admin).json()["items"]) == 1
    found = client.get("/api/admin/users", params={"q": "NGUOI49@"}, headers=admin).json()
    assert found["total"] == 1 and set(found["items"][0]) == {"id", "email", "role", "locked", "created_at"}
    for q in ("%", "_", "' OR 1=1 --"):
        assert client.get("/api/admin/users", params={"q": q}, headers=admin).json()["total"] == 0


def test_change_a_user_and_log_it_without_the_email(client, conn, admin):
    user = add_user(conn)
    url = f"/api/admin/users/{user}"
    assert client.patch(url, json={"locked": True}, headers=admin).json() == {
        "id": str(user), "role": "member", "locked": True}
    assert client.get("/api/me", headers=bearer(user)).status_code == 403
    client.patch(url, json={"locked": True}, headers=admin)  # không đổi gì thì không ghi
    changes = [d for a, d in log(conn) if a == "user.change"]
    assert changes == [{"user_id": str(user), "before": {"role": "member", "locked": False},
                        "after": {"role": "member", "locked": True}}]
    assert "@" not in str(log(conn))


@pytest.mark.parametrize("body", [{}, {"locked": None}, {"locked": "yes"}, {"role": "owner"}, {"role": None},
                                  {"locked": True, "email": "x@example.com"}, {"id": "1"}])
def test_bad_user_change_is_422(client, conn, admin, body):
    user = add_user(conn)
    assert client.patch(f"/api/admin/users/{user}", json=body, headers=admin).status_code == 422
    assert conn.execute("SELECT role, locked, email FROM app.users WHERE id = %s", (user,)).fetchone() == (
        "member", False, "a@example.com")


def test_unknown_user_is_404_and_last_admin_is_409(client, conn, admin):
    assert client.patch(f"/api/admin/users/{uuid4()}", json={"locked": True}, headers=admin).status_code == 404
    me = conn.execute("SELECT id FROM app.users").fetchone()[0]
    for body in ({"locked": True}, {"role": "member"}):
        assert client.patch(f"/api/admin/users/{me}", json=body, headers=admin).status_code == 409
    assert log(conn) == []


def test_change_is_undone_when_the_log_fails(client, conn, admin, monkeypatch):
    def broken(*args):
        raise RuntimeError("hỏng")

    user = add_user(conn)
    apidata.measure(conn, DAY)
    monkeypatch.setattr(audit, "write", broken)
    assert client.patch(f"/api/admin/users/{user}", json={"locked": True}, headers=admin).status_code == 500
    assert client.post("/api/admin/exclusions", json={**hours(0, 5), "reason": "x"}, headers=admin).status_code == 500
    assert conn.execute("SELECT count(*) FROM app.users WHERE locked").fetchone()[0] == 0
    assert conn.execute("SELECT count(*) FROM app.measurement_exclusions").fetchone()[0] == 0


# Loại số đo

def test_exclude_and_restore_change_scores_but_never_forecasts(client, conn, admin, monkeypatch):
    monkeypatch.setattr("app.api.routes.today", lambda: DAY + timedelta(days=1))
    monkeypatch.setattr("app.api.scores.today", lambda: DAY + timedelta(days=1), raising=False)
    apidata.measure(conn, DAY, 60.0)
    for model in ("ridge", "persistence", "cams"):
        apidata.forecast(conn, DAY, model=model)
    issued = conn.execute("SELECT * FROM app.forecasts ORDER BY model").fetchall()
    before = client.get("/api/scores").json()["live"]

    body = {**hours(0, 7), "reason": "  Trạm bảo trì  "}
    assert client.post("/api/admin/exclusions/preview", json=hours(0, 7), headers=admin).json() == {"hours": 7, "days": 1}
    assert conn.execute("SELECT count(*) FROM app.measurement_exclusions").fetchone()[0] == 0 and log(conn) == []

    assert client.post("/api/admin/exclusions", json=body, headers=admin).json() == {"hours": 7}
    day = client.get("/api/history?days=1").json()["days"][0]
    assert (day["measured"], day["valid_hours"], day["excluded_hours"]) == (None, 17, 7)
    assert client.get("/api/scores").json()["live"] != before
    items = client.get("/api/admin/measurements", params=hours(6, 8), headers=admin).json()["items"]
    assert [i["excluded_reason"] for i in items] == ["Trạm bảo trì", None]

    for restored in (7, 0):  # lần hai không còn gì để khôi phục
        r = client.post("/api/admin/exclusions/restore", json=hours(0, 24), headers=admin)
        assert r.json() == {"hours": restored}
    assert client.get("/api/scores").json()["live"] == before
    assert conn.execute("SELECT * FROM app.forecasts ORDER BY model").fetchall() == issued
    assert conn.execute("SELECT count(*) FROM app.measurements").fetchone()[0] == 24
    assert [a for a, _ in log(conn)] == ["measurement.exclude", "measurement.restore", "measurement.restore"]


def test_overlap_updates_the_reason_and_ingest_does_not_exclude_again(client, conn, admin):
    apidata.measure(conn, DAY)
    apidata.exclude(conn, DAY, 3, restored=True)
    client.post("/api/admin/exclusions", json={**hours(2, 5), "reason": "Lần một"}, headers=admin)
    r = client.post("/api/admin/exclusions", json={**hours(4, 6), "reason": "Lần hai"}, headers=admin)
    assert r.status_code == 200
    rows = conn.execute("SELECT reason, source, restored FROM app.measurement_exclusions ORDER BY hour_utc").fetchall()
    assert rows == [(r, "admin", False) for r in ("Lần một", "Lần một", "Lần hai", "Lần hai")]


def test_preview_counts_changed_means_and_ignores_days_already_invalid(client, conn, admin):
    with conn.cursor() as cur:
        cur.executemany("INSERT INTO app.measurements VALUES (%s, %s, %s)", [
            (STATION.sensor_id, apidata.at(DAY, h), 100.0 if h == 0 else 40.0) for h in range(24)])
    apidata.measure(conn, DAY + timedelta(days=1), hours=10)
    apidata.measure(conn, DAY + timedelta(days=2))
    both = {"from": hours(0, 1)["from"], "to": hours(0, 1, DAY + timedelta(days=2))["to"]}
    assert client.post("/api/admin/exclusions/preview", json=hours(0, 1), headers=admin).json() == {"hours": 1, "days": 1}
    # Bỏ cả ngày đầu và ngày giữa; ngày cuối mất một giờ giống hệt trung bình nên không đổi.
    assert client.post("/api/admin/exclusions/preview", json=both, headers=admin).json() == {"hours": 35, "days": 1}


@pytest.mark.parametrize("change", [
    {"reason": ""}, {"reason": "   "}, {"reason": None}, {"reason": "a" * 201}, {"reason": "a\nb"}, {"la": 1},
    {"from": "2026-03-10T00:00:00"}, {"from": "2026-03-10T00:30:00+07:00"}, {"to": "2026-03-10T00:00:00+07:00"},
    {"to": "2026-03-09T00:00:00+07:00"}, {"to": "2028-03-10T00:00:00+07:00"}, {"to": 5},
])
def test_bad_exclusion_is_422(client, conn, admin, change):
    apidata.measure(conn, DAY)
    r = client.post("/api/admin/exclusions", json={**hours(0, 5), "reason": "x", **change}, headers=admin)
    assert r.status_code == 422
    assert conn.execute("SELECT count(*) FROM app.measurement_exclusions").fetchone()[0] == 0


# Lần chạy

def test_run_is_recorded_without_leaking_the_error(conn):
    from app.admin import runs
    with runs.record("ingest"):
        assert conn.execute("SELECT ok, finished_at FROM app.pipeline_runs").fetchone() == (None, None)
    with pytest.raises(ValueError), runs.record("refresh"):
        raise ValueError("postgresql://a:mat-khau@may-chu a@example.com")
    rows = conn.execute("SELECT step, ok, message, finished_at FROM app.pipeline_runs ORDER BY id").fetchall()
    assert [r[:3] for r in rows] == [("ingest", True, None), ("refresh", False, "Lỗi ValueError")]
    assert all(r[3] <= datetime.now(timezone.utc) + timedelta(seconds=5) for r in rows)
