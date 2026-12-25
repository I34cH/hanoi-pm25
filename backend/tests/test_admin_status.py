from datetime import datetime, timedelta, timezone

from apidata import measure
from authdata import add_user, bearer

from app.admin.status import status
from app.config import HANOI, STATION

URL = "/api/admin/status"


def run(conn, step, ok=True, message=None, finished=True):
    return conn.execute(
        """INSERT INTO app.pipeline_runs (step, ok, message, finished_at)
           VALUES (%s, %s, %s, CASE WHEN %s THEN now() END) RETURNING id""",
        (step, ok, message, finished),
    ).fetchone()[0]


def admin(conn):
    return bearer(add_user(conn, role="admin"))


def test_khach_va_thanh_vien_bi_tu_choi(client, conn):
    assert client.get(URL).status_code == 401
    assert client.get(URL, headers=bearer(add_user(conn))).status_code == 403


def test_db_trong(client, conn):
    response = client.get(URL, headers=admin(conn))
    assert response.status_code == 200
    assert response.json() == {
        "latest": {"ingest": None, "forecast": None, "log": None, "refresh": None},
        "station_latest_hour": None, "station_delay_hours": None, "runs": [],
    }


def test_chi_tra_14_lan_chay(client, conn):
    first = run(conn, "log")
    ids = [run(conn, "ingest") for _ in range(15)]
    body = client.get(URL, headers=admin(conn)).json()
    assert [r["id"] for r in body["runs"]] == ids[:0:-1]
    assert body["latest"]["ingest"]["id"] == ids[-1]
    assert body["latest"]["log"]["id"] == first  # vẫn có dù đã ra khỏi 14 lần gần nhất


def test_buoc_dang_chay_va_buoc_loi(client, conn):
    run(conn, "forecast")
    run(conn, "ingest", ok=False, message="Lỗi ValueError")
    run(conn, "forecast", ok=None, finished=False)
    latest = client.get(URL, headers=admin(conn)).json()["latest"]
    assert (latest["ingest"]["ok"], latest["ingest"]["message"]) == (False, "Lỗi ValueError")
    assert latest["forecast"]["ok"] is None and latest["forecast"]["finished_at"] is None
    assert set(latest["forecast"]) == {"id", "step", "started_at", "finished_at", "ok", "message"}


def test_do_tre_tram(conn):
    day = datetime(2027, 1, 10).date()
    measure(conn, day, hours=3)  # giờ mới nhất là 02:00 Hà Nội
    conn.execute(
        "INSERT INTO app.measurements VALUES (%s, %s, 1)",
        (STATION.sensor_id + 1, datetime(2027, 1, 11, tzinfo=timezone.utc)),
    )
    newest = datetime(2027, 1, 10, 2, tzinfo=HANOI)
    result = status(conn, newest + timedelta(hours=5, minutes=20))
    assert result["station_latest_hour"] == newest
    assert result["station_delay_hours"] == 5.3
