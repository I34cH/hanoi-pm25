"""python -m app.forecast.backtest  chấm mô hình trên quá khứ, ghi backtest.json"""

import json
from pathlib import Path

import numpy as np
import pandas as pd

from app.api.aqi import exceeds
from app.config import HORIZONS, STATION
from app.db import connect
from app.forecast.features import DAY, build, daily_mean, load, log_pm
from app.forecast.model import predict, train

FIRST_MONTH = pd.Timestamp("2026-03-01")
RESULT_FILE = Path(__file__).with_name("backtest.json")


def score(pred: pd.Series, measured: pd.Series) -> dict:
    error = pred - measured
    said = pred.map(lambda v: exceeds(v, 50))
    was = measured.map(lambda v: exceeds(v, 50))
    return {
        "mae": round(float(error.abs().mean()), 2),
        "bias": round(float(error.mean()), 2),
        "over50_hit": int((said & was).sum()),
        "over50_missed": int((~said & was).sum()),
        "over50_false": int((said & ~was).sum()),
    }


def run_horizon(hourly: pd.Series, weather: pd.DataFrame, horizon: int) -> pd.DataFrame:
    """Dự báo từng tháng bằng mô hình chỉ học dữ liệu có trước tháng đó.

    Tháng tính theo ngày phát hành, nên mọi số đo dùng để học đều đã có vào lúc phát hành.
    """
    daily = daily_mean(hourly)
    X = build(hourly, weather, horizon, pd.date_range(daily.index[0] + DAY, daily.index[-1] + DAY))
    parts = []
    for month in pd.date_range(FIRST_MONTH, daily.index[-1], freq="MS"):
        test = X[(X.index >= month) & (X.index < month + pd.offsets.MonthBegin())]
        if len(test):
            ridge = predict(train(X, daily, horizon, before=month), test)
            targets = test.index + (horizon - 1) * DAY
            parts.append(pd.DataFrame(
                {"measured": daily.reindex(targets).to_numpy(), "ridge": ridge,
                 "persistence": daily.reindex(test.index - DAY).to_numpy()},
                index=targets,
            ))
    return pd.concat(parts).dropna()


def backtest(hourly: pd.Series, weather: pd.DataFrame) -> dict:
    results = {h: run_horizon(hourly, weather, h) for h in HORIZONS}
    horizons = {}
    for h, r in results.items():
        log_error = log_pm(r["measured"]) - np.log(r["ridge"])
        horizons[str(h)] = {
            "days": len(r),
            "models": {m: score(r[m], r["measured"]) for m in ("ridge", "persistence")},
            "log_error_q10": round(float(log_error.quantile(0.1)), 4),
            "log_error_q90": round(float(log_error.quantile(0.9)), 4),
        }
    return {
        "sensor_id": STATION.sensor_id,
        "from": min(r.index[0] for r in results.values()).date().isoformat(),
        "to": max(r.index[-1] for r in results.values()).date().isoformat(),
        "horizons": horizons,
    }


def main() -> None:
    with connect() as conn:
        result = backtest(*load(conn))
    RESULT_FILE.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8", newline="\n")
    for h, r in result["horizons"].items():
        ridge, base = r["models"]["ridge"], r["models"]["persistence"]
        print(f"Horizon {h}, {r['days']} ngày: ridge {ridge}")
        print(f"  giống hôm qua {base}; MAE giảm {1 - ridge['mae'] / base['mae']:.0%}")


if __name__ == "__main__":
    main()
