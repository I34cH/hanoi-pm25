from datetime import timedelta

import pytest

from app.api.daily import measured_days, today
from app.config import STATION
from tests.apidata import at, exclude, forecast, measure

TODAY = today()
YESTERDAY = TODAY - timedelta(days=1)


def test_latest_404_when_empty(client):
    response = client.get("/api/forecast/latest")
    assert response.status_code == 404 and response.json() == {"detail": "Chưa có dự báo"}


def test_latest_shape(client, conn):
    for horizon in (1, 2, 3, 4):
        forecast(conn, TODAY, horizon, pm25=46.2, lo80=34.0, hi80=61.5, created_at=at(TODAY, 6, 21))
    body = client.get("/api/forecast/latest").json()
    assert body["issued_on"] == TODAY.isoformat() and body["station"] == STATION.name
    assert body["created_at"] == f"{YESTERDAY}T23:21:00Z"
    assert [d["horizon"] for d in body["days"]] == [1, 2, 3, 4]
    assert body["days"][1] == {
        "date": (TODAY + timedelta(days=1)).isoformat(), "horizon": 2, "pm25": 46.2, "lo80": 34.0, "hi80": 61.5,
        "aqi": 92, "level": "Trung bình", "may_exceed_50": True,
    }


def test_latest_has_what_was_measured_today(client, conn):
    forecast(conn, TODAY)
    assert client.get("/api/forecast/latest").json()["today"] is None
    measure(conn, YESTERDAY, 90.0)
    measure(conn, TODAY, 30.0, hours=5)
    exclude(conn, TODAY, 4)
    assert client.get("/api/forecast/latest").json()["today"] == {
        "date": TODAY.isoformat(), "measured": 30.0, "hours": 4, "until": 4, "aqi": 60, "level": "Trung bình"}


@pytest.mark.parametrize("hi80, expected", [(50.2, False), (50.4, True)])
def test_may_exceed_uses_the_rounded_aqi_of_hi80(client, conn, hi80, expected):
    forecast(conn, TODAY, pm25=40.0, hi80=hi80)
    assert client.get("/api/forecast/latest").json()["days"][0]["may_exceed_50"] is expected


def test_latest_skips_a_day_with_only_cams(client, conn):
    forecast(conn, YESTERDAY)
    forecast(conn, TODAY, model="cams")
    assert client.get("/api/forecast/latest").json()["issued_on"] == YESTERDAY.isoformat()


def test_latest_omits_horizons_without_ridge(client, conn):
    forecast(conn, TODAY, 1)
    forecast(conn, TODAY, 3)
    forecast(conn, TODAY, 2, "persistence")
    assert [d["horizon"] for d in client.get("/api/forecast/latest").json()["days"]] == [1, 3]


@pytest.mark.parametrize("query, status", [("days=0", 422), ("days=366", 422), ("days=1", 200), ("days=365", 200)])
def test_history_days_limits(client, query, status):
    response = client.get(f"/api/history?{query}")
    assert response.status_code == status
    if status == 200:
        assert len(response.json()["days"]) == int(query.split("=")[1])


@pytest.mark.parametrize("url", [
    "/api/history?days=30&limit=1",
    "/api/history?days=30%20OR%201%3D1",
    "/api/history?days=1%3B%20DROP%20TABLE%20app.forecasts",
    "/api/forecast/latest?a=1",
    "/api/scores?a=1",
])
def test_strange_parameters_are_rejected(client, url):
    response = client.get(url)
    assert response.status_code == 422 and isinstance(response.json()["detail"], str)


def test_history_shape_and_missing_data(client, conn):
    before = YESTERDAY - timedelta(days=1)
    measure(conn, YESTERDAY, 47.0, hours=23)
    exclude(conn, YESTERDAY, 3)
    exclude(conn, YESTERDAY, 4, restored=True)
    measure(conn, before, 47.0, hours=17)  # dưới 18 giờ
    measure(conn, TODAY, 47.0)  # hôm nay chưa nằm trong lịch sử
    forecast(conn, YESTERDAY, 1, pm25=49.0, lo80=36.2, hi80=65.8)
    forecast(conn, YESTERDAY, 1, "persistence", pm25=55.3)
    forecast(conn, before, 2, "cams", pm25=68.0)

    days = client.get("/api/history?days=3").json()["days"]
    assert days[2] == {
        "date": YESTERDAY.isoformat(), "measured": 47.0, "valid_hours": 22, "excluded_hours": 1,
        "forecasts": {
            "1": {"ridge": 49.0, "lo80": 36.2, "hi80": 65.8, "persistence": 55.3, "cams": None},
            "2": {"ridge": None, "lo80": None, "hi80": None, "persistence": None, "cams": 68.0},
            "3": None,
            "4": None,
        },
    }
    assert days[1]["measured"] is None and days[1]["valid_hours"] == 17
    assert days[0] == {  # trạm mất cả ngày
        "date": (before - timedelta(days=1)).isoformat(), "measured": None, "valid_hours": 0,
        "excluded_hours": 0, "forecasts": {"1": None, "2": None, "3": None, "4": None},
    }


def test_daily_mean_agrees_with_the_model(conn):
    import random

    from app.db import usable_measurements
    from app.forecast.features import daily_mean, to_series

    rng = random.Random(0)
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO app.measurements VALUES (%s, %s, %s)",
            [
                (STATION.sensor_id, at(TODAY - timedelta(days=d), h), rng.uniform(1, 90))
                for d in range(1, 40) for h in range(24) if rng.random() < 0.85
            ],
        )
    for d in range(1, 40):
        for hour in rng.sample(range(24), 4):
            exclude(conn, TODAY - timedelta(days=d), hour, restored=rng.random() < 0.5)

    model = daily_mean(to_series(usable_measurements(conn, STATION.sensor_id)))
    api = {d: mean for d, (mean, _) in measured_days(conn).items() if mean is not None}
    assert 0 < len(api) < 39  # có cả ngày hợp lệ lẫn không hợp lệ
    assert api == pytest.approx({t.date(): v for t, v in model.items()})
