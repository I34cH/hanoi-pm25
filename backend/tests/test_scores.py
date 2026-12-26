import json
from datetime import timedelta

from app.api.daily import today
from app.api.scores import BACKTEST_FILE, MODELS
from tests.apidata import at, exclude, forecast, measure

TODAY = today()


def ago(n):
    return TODAY - timedelta(days=n)


def issue(conn, day, horizon=1, models=MODELS, created_at=None, **pm25):
    for model in models:
        forecast(conn, day, horizon, model, pm25=pm25.get(model, 40.0), created_at=created_at)


def live(client):
    return client.get("/api/scores").json()["live"]


def test_empty_database(client):
    body = client.get("/api/scores").json()
    assert body["live"]["from"] is None and body["excluded"] == []
    for h in ("1", "2", "3", "4"):
        assert body["live"]["horizons"][h]["days"] == 0
        assert body["live"]["horizons"][h]["models"]["ridge"] == {
            "mae": None, "bias": None, "over50_hit": 0, "over50_missed": 0, "over50_false": 0,
        }


def test_scores_and_over50_counts(client, conn):
    # (đo, ridge): bắt được, bỏ sót, báo thừa
    for n, (measured, ridge) in enumerate([(60.0, 70.0), (60.0, 40.0), (40.0, 60.0)], start=1):
        measure(conn, ago(n), measured)
        issue(conn, ago(n), ridge=ridge)
    result = live(client)
    assert result["from"] == ago(3).isoformat() and result["horizons"]["1"]["days"] == 3
    assert result["horizons"]["1"]["models"]["ridge"] == {
        "mae": 16.67, "bias": 3.33, "over50_hit": 1, "over50_missed": 1, "over50_false": 1,
    }
    assert set(result["horizons"]["1"]["models"]) == set(MODELS)


def test_only_complete_days_count(client, conn):
    measure(conn, ago(1))
    issue(conn, ago(1), models=("ridge", "persistence"))  # thiếu cams
    measure(conn, ago(2), hours=17)  # không đủ 18 giờ
    issue(conn, ago(2))
    issue(conn, ago(3))  # không có số đo
    measure(conn, TODAY)  # hôm nay chưa đo xong
    issue(conn, TODAY)
    assert live(client)["horizons"]["1"]["days"] == 0


def test_forecast_must_be_created_before_noon(client, conn):
    measure(conn, ago(1))
    measure(conn, ago(2))
    issue(conn, ago(1), created_at=at(ago(1), 11, 59))
    issue(conn, ago(2), created_at=at(ago(2), 12, 0))
    result = live(client)
    assert result["horizons"]["1"]["days"] == 1 and result["from"] == ago(1).isoformat()


def test_horizons_are_scored_on_the_target_day(client, conn):
    measure(conn, ago(1))
    issue(conn, ago(3), horizon=3)
    result = live(client)
    assert [result["horizons"][h]["days"] for h in "1234"] == [0, 0, 1, 0]


def test_excluded_hours_inside_the_live_period_only(client, conn):
    measure(conn, ago(1))
    issue(conn, ago(2))
    exclude(conn, ago(3), 23)  # trước khoảng live
    exclude(conn, ago(2), 0)
    exclude(conn, ago(1), 5)
    exclude(conn, ago(1), 6, reason="Cảm biến lỗi", source="admin")
    exclude(conn, ago(1), 7, restored=True)
    exclude(conn, TODAY, 0)  # sau khoảng live
    assert client.get("/api/scores").json()["excluded"] == [
        {"reason": "Số đo đứng yên", "source": "auto", "hours": 2},
        {"reason": "Cảm biến lỗi", "source": "admin", "hours": 1},
    ]


def test_backtest_comes_from_the_file(client):
    saved = json.loads(BACKTEST_FILE.read_text(encoding="utf-8"))
    result = client.get("/api/scores").json()["backtest"]
    assert (result["from"], result["to"]) == (saved["from"], saved["to"])
    assert result["horizons"] == {
        h: {"days": r["days"], "models": r["models"]} for h, r in saved["horizons"].items()
    }
    assert "cams" not in result["horizons"]["1"]["models"]


def test_backtest_of_another_station_is_not_shown(client, monkeypatch, tmp_path):
    other = tmp_path / "backtest.json"
    other.write_text('{"sensor_id": 1}', encoding="utf-8")
    monkeypatch.setattr("app.api.scores.BACKTEST_FILE", other)
    assert client.get("/api/scores").json()["backtest"]["horizons"] == {}
