from contextlib import nullcontext
from datetime import date, datetime, timedelta, timezone

import pytest

from app.config import STATION
from app.ingest import __main__ as cli
from app.ingest.http import SourceError

NOW = datetime(2026, 1, 9, 23, 17, tzinfo=timezone.utc)  # 06:17 ngày 10/01 ở Hà Nội
T0 = datetime(2026, 1, 9, tzinfo=timezone.utc)


@pytest.fixture
def sources(monkeypatch):
    data = {"hours": [(T0 + timedelta(hours=i), 7.0, False) for i in range(6)], "calls": []}

    def hours(sensor_id, since, until):
        data["calls"].append((since, until))
        return data["hours"]

    def weather(station, start, end):
        data["calls"].append((start, end))
        return [(T0, 1, 20.0, 80.0, 5.0, 90.0, 0.0, 1010.0)]

    monkeypatch.setattr(cli.openaq, "hours", hours)
    monkeypatch.setattr(cli.open_meteo, "weather", weather)
    return data


def count(conn, table):
    return conn.execute(f"SELECT count(*) FROM app.{table}").fetchone()[0]


def test_running_twice_adds_nothing_and_updates_late_corrections(conn, sources):
    cli.ingest(conn, NOW)
    sources["hours"][0] = (T0, 9.0, False)
    cli.ingest(conn, NOW)
    assert [count(conn, t) for t in ("measurements", "weather_forecasts", "measurement_exclusions")] == [6, 1, 6]
    assert conn.execute("SELECT pm25 FROM app.measurements WHERE hour_utc = %s", (T0,)).fetchone() == (9.0,)
    assert count(conn, "forecasts") == 0


def test_restored_hour_is_not_excluded_again(conn, sources):
    cli.ingest(conn, NOW)
    conn.execute("UPDATE app.measurement_exclusions SET restored = true")
    cli.ingest(conn, NOW)
    assert conn.execute("SELECT bool_and(restored) FROM app.measurement_exclusions").fetchone() == (True,)


def test_daily_window_uses_hanoi_days(conn, sources):
    cli.ingest(conn, NOW)
    since, until = sources["calls"][0]
    assert since == datetime(2026, 1, 2, 17, tzinfo=timezone.utc) and until == NOW  # 00:00 ngày 03/01
    assert sources["calls"][1] == (date(2026, 1, 2), date(2026, 1, 12))


def test_source_failure_exits_non_zero_and_writes_nothing(conn, sources, monkeypatch):
    def broken(*args):
        raise SourceError("Open-Meteo thời tiết: HTTP 500")

    monkeypatch.setattr(cli.open_meteo, "weather", broken)
    monkeypatch.setattr(cli, "connect", lambda: nullcontext(conn))
    monkeypatch.setattr("sys.argv", ["ingest"])
    with pytest.raises(SystemExit) as e:
        cli.main()
    assert e.value.code not in (0, None) and "Open-Meteo" in str(e.value.code)
    assert count(conn, "measurements") == 0
    assert conn.execute("SELECT step, ok, message FROM app.pipeline_runs").fetchall() == [
        ("ingest", False, "Nguồn lỗi: Open-Meteo thời tiết: HTTP 500")]


def test_station_config():
    assert STATION.sensor_id == 13502151
