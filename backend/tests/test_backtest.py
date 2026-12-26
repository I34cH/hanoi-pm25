import json

import numpy as np
import pandas as pd
import pytest
from synthetic import hourly_pm, weather

from app.config import STATION
from app.forecast import backtest as bt
from app.forecast.features import build, daily_mean
from app.forecast.model import log_pm, predict, train

PM = hourly_pm("2025-12-01", "2026-04-20")
W = weather("2025-12-01", "2026-04-25")
APRIL = pd.Timestamp("2026-04-01")


@pytest.mark.parametrize("horizon", [1, 2, 3, 4])
def test_april_forecasts_ignore_what_was_measured_after_they_were_issued(horizon):
    """Đổi số đo từ 04:00 ngày 01/04: dự báo phát hành ngày 01/04 trở về trước không được đổi."""
    changed = PM.copy()
    changed[changed.index >= APRIL + pd.Timedelta(hours=4)] = 500.0
    last_target = APRIL + pd.Timedelta(days=horizon - 1)
    a, b = (bt.run_horizon(s, W, horizon)["ridge"][:last_target] for s in (PM, changed))
    assert a.index[-1] == last_target
    pd.testing.assert_series_equal(a, b)


@pytest.mark.parametrize("horizon", [1, 2, 3, 4])
def test_training_only_uses_targets_before_the_month(monkeypatch, horizon):
    seen = []

    class Spy:
        def fit(self, X, y):
            seen.append(X.index + pd.Timedelta(days=horizon - 1))
            return self

    monkeypatch.setattr("app.forecast.model.make_pipeline", lambda *steps: Spy())
    X = build(PM, W, horizon, pd.date_range("2025-12-02", "2026-04-20"))
    train(X, daily_mean(PM), horizon, before=APRIL)
    assert seen[0].max() == APRIL - pd.Timedelta(days=1)


def test_invalid_days_are_not_scored():
    gap = PM[(PM.index < "2026-03-10") | (PM.index >= "2026-03-10 10:00")]
    r = bt.run_horizon(gap, W, 1)
    assert pd.Timestamp("2026-03-10") not in r.index  # ngày đích thiếu số đo
    assert pd.Timestamp("2026-03-11") not in r.index  # hôm trước không hợp lệ
    assert not r.isna().any().any()  # ridge và persistence luôn chấm trên cùng tập ngày


def test_result_file_shape():
    result = bt.backtest(PM, W)
    assert result["sensor_id"] == STATION.sensor_id and result["from"] == "2026-03-01"
    for h in "1234":
        r = result["horizons"][h]
        assert set(r["models"]) == {"ridge", "persistence"}
        assert r["log_error_q10"] < 0 < r["log_error_q90"]


def test_score_counts_polluted_days_by_rounded_aqi():
    s = bt.score(pd.Series([60.0, 60.0, 40.0, 50.2]), pd.Series([70.0, 50.2, 55.0, 40.0]))
    assert (s["over50_hit"], s["over50_missed"], s["over50_false"]) == (1, 1, 1)
    assert s["mae"] == pytest.approx(11.25) and s["bias"] == pytest.approx(-1.25)


def test_zero_reading_does_not_break_the_log():
    assert log_pm(np.array([0.0, 1.0])).tolist() == [0.0, 0.0]
    zero = PM.copy()
    zero["2026-01-10"] = 0.0
    X = build(zero, W, 1, pd.date_range("2025-12-02", "2026-04-20"))
    assert np.isfinite(predict(train(X, daily_mean(zero), 1, before=APRIL), X)).all()


def test_committed_result_meets_the_goal():
    """SC1: MAE thấp hơn cách đoán 'giống hôm qua' ít nhất 10% ở mọi mốc."""
    result = json.loads(bt.RESULT_FILE.read_text(encoding="utf-8"))
    assert result["sensor_id"] == STATION.sensor_id
    for r in result["horizons"].values():
        assert r["models"]["ridge"]["mae"] <= 0.9 * r["models"]["persistence"]["mae"]
