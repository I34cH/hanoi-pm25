from datetime import datetime, timezone

import numpy as np
import pandas as pd
import pytest
from synthetic import hourly_pm, weather

from app.forecast.features import build, daily_mean, load, to_series

T = pd.Timestamp("2026-02-01")
PM = hourly_pm("2026-01-01", "2026-02-10")
W = weather("2026-01-01", "2026-02-10")


def row(hourly=PM, w=W, horizon=1):
    return build(hourly, w, horizon, pd.DatetimeIndex([T]))


def without(hourly, start, end):
    return hourly[(hourly.index < start) | (hourly.index >= end)]


@pytest.mark.parametrize("horizon", [1, 2, 3, 4])
def test_measurements_from_4am_of_day_t_onwards_change_nothing(horizon):
    changed = PM.copy()
    cut = T + pd.Timedelta(hours=4)
    changed[changed.index >= cut] = 999.0
    pd.testing.assert_frame_equal(row(horizon=horizon), row(changed, horizon=horizon))
    pd.testing.assert_frame_equal(row(horizon=horizon), row(PM[PM.index < cut], horizon=horizon))


@pytest.mark.parametrize("horizon", [1, 2, 3, 4])
def test_horizon_reads_only_its_own_lead_day_and_target_day(horizon):
    changed = W.copy()
    target = T + pd.Timedelta(days=horizon - 1)
    other = (changed["lead_day"] != horizon) | (changed.index.normalize() != target)
    changed.loc[other, "temperature"] = 999.0
    pd.testing.assert_frame_equal(row(horizon=horizon), row(w=changed, horizon=horizon))
    changed.loc[~other, "temperature"] = 999.0
    assert row(w=changed, horizon=horizon)["temperature"].item() == 999.0


def test_values_come_from_the_right_days():
    r = np.exp(row().iloc[0][["pm_1", "pm_2", "pm_7d", "pm_evening", "pm_night"]])
    assert r["pm_1"] == pytest.approx(PM["2026-01-31"].mean())
    assert r["pm_2"] == pytest.approx(PM["2026-01-30"].mean())
    assert r["pm_7d"] == pytest.approx(PM["2026-01-25":"2026-01-31"].groupby(lambda t: t.date()).mean().mean())
    assert r["pm_evening"] == pytest.approx(PM["2026-01-31 18:00":"2026-01-31 23:00"].mean())
    assert r["pm_night"] == pytest.approx(PM["2026-02-01 00:00":"2026-02-01 03:00"].mean())


def test_fallbacks_use_yesterday():
    no_t2 = row(without(PM, "2026-01-30", "2026-01-31")).iloc[0]
    assert no_t2["pm_2"] == no_t2["pm_1"]
    three_valid_days = row(without(PM, "2026-01-25", "2026-01-29")).iloc[0]
    assert three_valid_days["pm_7d"] == three_valid_days["pm_1"]
    four_valid_days = row(without(PM, "2026-01-25", "2026-01-28")).iloc[0]
    assert four_valid_days["pm_7d"] != four_valid_days["pm_1"]
    three_evening_hours = row(without(PM, "2026-01-31 18:00", "2026-01-31 21:00")).iloc[0]
    assert three_evening_hours["pm_evening"] == three_evening_hours["pm_1"]
    four_evening_hours = row(without(PM, "2026-01-31 18:00", "2026-01-31 20:00")).iloc[0]
    assert four_evening_hours["pm_evening"] == pytest.approx(np.log(PM["2026-01-31 20:00":"2026-01-31 23:00"].mean()))
    two_night_hours = row(without(PM, "2026-02-01 00:00", "2026-02-01 02:00")).iloc[0]
    assert two_night_hours["pm_night"] == two_night_hours["pm_evening"]


def test_no_row_when_yesterday_is_invalid():
    assert row(without(PM, "2026-01-31 00:00", "2026-01-31 07:00")).empty


def test_missing_weather_hour_only_drops_its_own_horizon():
    broken = W.copy()
    broken.loc[(broken["lead_day"] == 2) & (broken.index == "2026-02-02 05:00"), "humidity"] = None
    assert row(w=broken, horizon=2).empty
    assert len(row(w=broken, horizon=1)) == len(row(w=broken, horizon=3)) == 1


def test_a_valid_day_has_18_hours():
    day = PM["2026-01-05"]
    assert len(daily_mean(day.iloc[:18])) == 1
    assert len(daily_mean(day.iloc[:17])) == 0


def test_17_utc_is_the_next_day_in_hanoi():
    s = to_series([(datetime(2026, 1, 1, 16, tzinfo=timezone.utc), 1), (datetime(2026, 1, 1, 17, tzinfo=timezone.utc), 2)])
    assert list(s.index) == [pd.Timestamp("2026-01-01 23:00"), pd.Timestamp("2026-01-02 00:00")]


def test_load_with_no_data(conn):
    hourly, w = load(conn)
    assert hourly.empty and w.empty and daily_mean(hourly).empty
