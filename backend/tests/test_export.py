import csv
import io
from datetime import date, timedelta

import pytest

from app.api.export import safe
from app.config import STATION
from tests.apidata import at, exclude, forecast, measure

DAY = date(2026, 6, 1)


def download(client, kind, start=DAY, end=DAY):
    response = client.get("/api/export.csv", params={"from": str(start), "to": str(end), "kind": kind})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"]
    rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))
    notes = " ".join(r[0] for r in rows[:3])
    assert "µg/m³" in notes and "Asia/Ho_Chi_Minh" in notes and "Nguồn:" in notes
    return rows[3], rows[4:]


def test_measurements_include_excluded_hours_with_reason(client, conn):
    measure(conn, DAY, 30.5, hours=3)
    measure(conn, DAY + timedelta(days=1), hours=1)  # ngoài khoảng
    exclude(conn, DAY, 1)
    exclude(conn, DAY, 2, restored=True)
    header, rows = download(client, "measurements")
    assert header == ["hour", "sensor_id", "pm25", "excluded_reason"]
    assert rows == [
        ["2026-06-01T00:00:00+07:00", str(STATION.sensor_id), "30.5", ""],
        ["2026-06-01T01:00:00+07:00", str(STATION.sensor_id), "30.5", "Số đo đứng yên"],
        ["2026-06-01T02:00:00+07:00", str(STATION.sensor_id), "30.5", ""],
    ]


def test_forecasts(client, conn):
    forecast(conn, DAY - timedelta(days=1), 2, pm25=-1.5, lo80=-3.0, hi80=4.0, created_at=at(DAY, 6, 0))
    header, rows = download(client, "forecasts")
    assert header == ["issued_on", "target_date", "sensor_id", "model", "pm25", "lo80", "hi80", "created_at"]
    assert rows == [[  # số âm ở cột số giữ nguyên
        "2026-05-31", "2026-06-01", str(STATION.sensor_id), "ridge", "-1.5", "-3.0", "4.0", "2026-06-01T06:00:00+07:00",
    ]]


def test_formula_cells_get_a_quote(client, conn):
    reasons = ["=1+1", "+1", "-1", "@SUM(A1)"]
    measure(conn, DAY, hours=4)
    for hour, reason in enumerate(reasons):
        exclude(conn, DAY, hour, reason=reason, source="admin")
    _, rows = download(client, "measurements")
    assert [r[3] for r in rows] == ["'" + r for r in reasons]


def test_366_days_allowed_367_rejected(client):
    ok = {"from": "2026-01-01", "to": str(date(2026, 1, 1) + timedelta(days=365))}
    assert client.get("/api/export.csv", params=ok).status_code == 200
    too_long = {**ok, "to": str(date(2026, 1, 1) + timedelta(days=366))}
    assert client.get("/api/export.csv", params=too_long).status_code == 422


@pytest.mark.parametrize("query", [
    "from=2026-06-02&to=2026-06-01",
    "from=01/06/2026&to=2026-06-01",
    "from=2026-02-30&to=2026-06-01",
    "from=2026-06-01",
    "from=2026-06-01&to=2026-06-01&kind=users",
    "from=2026-06-01&to=2026-06-01&x=1",
    "from=9999-12-30&to=9999-12-31",
    "from=2026-06-01'%20OR%201=1--&to=2026-06-01",
])
def test_bad_requests(client, query):
    response = client.get(f"/api/export.csv?{query}")
    assert response.status_code == 422 and response.json()["detail"].startswith("Tham số không hợp lệ")


@pytest.mark.parametrize("start", ["=", "+", "-", "@", "\t", "\r"])
def test_every_formula_prefix_is_escaped(start):
    assert safe(start + "1") == "'" + start + "1"
    assert safe("chữ " + start) == "chữ " + start and safe(-1.5) == -1.5
