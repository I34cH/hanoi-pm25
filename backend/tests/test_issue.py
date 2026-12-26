from contextlib import nullcontext
from datetime import datetime, timedelta, timezone

import pandas as pd
import pytest
from synthetic import hourly_pm, weather

from app.config import HANOI, STATION
from app.forecast import issue as cli
from app.forecast.features import WEATHER
from app.ingest.http import SourceError

NOW = datetime(2026, 3, 9, 23, 17, tzinfo=timezone.utc)  # 06:17 ngày 10/03 ở Hà Nội
TODAY = pd.Timestamp("2026-03-10")


def utc(t: pd.Timestamp) -> datetime:
    return t.to_pydatetime().replace(tzinfo=HANOI).astimezone(timezone.utc)


def cams_hours(per_day=24):
    return [(utc(TODAY + timedelta(days=d, hours=h)), 30.0 + d) for d in range(4) for h in range(per_day)]


@pytest.fixture
def ready(conn, monkeypatch):
    pm = hourly_pm("2026-01-01", "2026-03-10")
    w = weather("2026-01-01", "2026-03-13")
    with conn.cursor() as cur:
        cur.executemany("INSERT INTO app.measurements VALUES (%s, %s, %s)",
                        [(STATION.sensor_id, utc(t), v) for t, v in pm.items()])
        cur.executemany("INSERT INTO app.weather_forecasts VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                        [(utc(t), int(r["lead_day"]), *(float(r[c]) for c in WEATHER)) for t, r in w.iterrows()])
    monkeypatch.setattr(cli.open_meteo, "cams", lambda *a: cams_hours())
    return conn


def saved(conn, columns="model, target_date, pm25, lo80, hi80, created_at"):
    return conn.execute(f"SELECT {columns} FROM app.forecasts ORDER BY model, target_date").fetchall()


def models(conn):
    return [m for m, in saved(conn, "model")]


def test_one_command_issues_today_and_three_days_for_three_models(ready):
    assert cli.issue(ready, NOW) == 0
    rows = saved(ready)
    assert models(ready) == ["cams"] * 4 + ["persistence"] * 4 + ["ridge"] * 4
    assert [r[1].isoformat() for r in rows[8:]] == ["2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"]
    assert [r[2] for r in rows[:4]] == [30.0, 31.0, 32.0, 33.0]
    assert all(lo < pm < hi for _, _, pm, lo, hi, _ in rows[8:])
    assert all(lo is None and hi is None for _, _, _, lo, hi, _ in rows[:8])


def test_second_run_never_changes_an_issued_forecast(ready):
    cli.issue(ready, NOW)
    before = saved(ready)
    ready.execute("UPDATE app.measurements SET pm25 = pm25 + 40")
    assert cli.issue(ready, NOW) == 0
    assert saved(ready) == before


def test_readings_after_4am_today_do_not_change_the_forecast(ready):
    cli.issue(ready, NOW)
    before = saved(ready, "model, target_date, pm25")
    ready.execute("TRUNCATE app.forecasts")
    ready.execute("UPDATE app.measurements SET pm25 = 999 WHERE hour_utc >= %s", (utc(TODAY + timedelta(hours=4)),))
    cli.issue(ready, NOW)
    assert saved(ready, "model, target_date, pm25") == before


def test_no_forecast_without_yesterday(ready, capsys):
    ready.execute("DELETE FROM app.measurements WHERE hour_utc >= %s AND hour_utc < %s",
                  (utc(TODAY - timedelta(hours=24)), utc(TODAY - timedelta(hours=17))))
    assert cli.issue(ready, NOW) == 3
    assert models(ready) == ["cams"] * 4
    assert "2026-03-09" in capsys.readouterr().out


def test_missing_weather_skips_only_that_day(ready):
    ready.execute("DELETE FROM app.weather_forecasts WHERE lead_day = 2 AND valid_utc = %s",
                  (utc(TODAY + timedelta(hours=30)),))
    assert cli.issue(ready, NOW) == 3
    assert [d.isoformat() for m, d in saved(ready, "model, target_date") if m == "ridge"] == ["2026-03-10", "2026-03-12", "2026-03-13"]


def _down(*args):
    raise SourceError("Open-Meteo CAMS: HTTP 500")


@pytest.mark.parametrize("cams", [_down, lambda *a: [], lambda *a: cams_hours(17)])
def test_missing_cams_is_only_a_warning(ready, monkeypatch, capsys, cams):
    monkeypatch.setattr(cli.open_meteo, "cams", cams)
    assert cli.issue(ready, NOW) == 0
    assert "cams" not in models(ready) and len(models(ready)) == 8
    assert "Cảnh báo" in capsys.readouterr().out


def test_quantiles_of_another_station_are_refused(ready, monkeypatch, tmp_path):
    other = tmp_path / "b.json"
    other.write_text('{"sensor_id": 1}')
    monkeypatch.setattr(cli, "RESULT_FILE", other)
    with pytest.raises(SystemExit):
        cli.issue(ready, NOW)
    assert saved(ready) == []


def test_command_takes_no_date_and_returns_the_code(conn, monkeypatch):
    monkeypatch.setattr("sys.argv", ["issue", "2026-01-01"])
    with pytest.raises(SystemExit) as e:
        cli.main()
    assert e.value.code == 2
    monkeypatch.setattr("sys.argv", ["issue"])
    monkeypatch.setattr(cli, "connect", lambda: nullcontext(conn))
    monkeypatch.setattr(cli, "issue", lambda conn, now, notes: notes.append("thiếu số đo") or 3)
    with pytest.raises(SystemExit) as e:
        cli.main()
    assert e.value.code == 3
    assert conn.execute("SELECT step, ok, message FROM app.pipeline_runs").fetchall() == [
        ("forecast", False, "thiếu số đo")]
