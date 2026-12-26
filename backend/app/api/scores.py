"""Điểm số: live tính từ DB, backtest đọc từ backtest.json."""

import json
from datetime import date, time
from pathlib import Path
from statistics import fmean

from app.api.aqi import exceeds
from app.api.daily import measured_days, today
from app.config import HANOI, HORIZONS, STATION

BACKTEST_FILE = Path(__file__).resolve().parents[1] / "forecast" / "backtest.json"
MODELS = ("ridge", "persistence", "cams")


def score(pairs: list[tuple[float, float]]) -> dict:
    """pairs: (dự báo, đo được)."""
    said_was = [(exceeds(p, 50), exceeds(m, 50)) for p, m in pairs]
    return {
        "mae": round(fmean(abs(p - m) for p, m in pairs), 2) if pairs else None,
        "bias": round(fmean(p - m for p, m in pairs), 2) if pairs else None,
        "over50_hit": sum(said and was for said, was in said_was),
        "over50_missed": sum(was and not said for said, was in said_was),
        "over50_false": sum(said and not was for said, was in said_was),
    }


def backtest() -> dict:
    past = json.loads(BACKTEST_FILE.read_text(encoding="utf-8"))
    if past["sensor_id"] != STATION.sensor_id:  # file của trạm khác thì không phải điểm của trạm này
        return {"from": None, "to": None, "horizons": {}}
    horizons = {h: {"days": r["days"], "models": r["models"]} for h, r in past["horizons"].items()}
    return {"from": past["from"], "to": past["to"], "horizons": horizons}


def _issued(conn, end: date) -> dict[tuple[int, date], dict[str, float]]:
    """(mốc, ngày đích trước `end`) -> {mô hình: pm25}, chỉ dự báo tạo trước 12:00 trưa ngày phát hành."""
    rows = conn.execute(
        """SELECT target_date - issued_on + 1, target_date, model, pm25 FROM app.forecasts
           WHERE sensor_id = %s AND target_date < %s
             AND created_at < (issued_on + %s::time) AT TIME ZONE %s""",
        (STATION.sensor_id, end, time(12), HANOI.key),
    ).fetchall()
    out = {}
    for horizon, target, model, pm25 in rows:
        out.setdefault((horizon, target), {})[model] = pm25
    return out


def _excluded(conn, start: date, end: date) -> list[dict]:
    rows = conn.execute(
        """SELECT reason, source, count(*) FROM app.measurement_exclusions
           WHERE sensor_id = %s AND NOT restored
             AND (hour_utc AT TIME ZONE %s)::date >= %s AND (hour_utc AT TIME ZONE %s)::date < %s
           GROUP BY reason, source ORDER BY count(*) DESC, reason, source""",
        (STATION.sensor_id, HANOI.key, start, HANOI.key, end),
    ).fetchall()
    return [{"reason": reason, "source": source, "hours": hours} for reason, source, hours in rows]


def scores(conn) -> dict:
    end = today()  # hôm nay chưa đo xong nên chưa chấm
    complete = {key: p for key, p in _issued(conn, end).items() if all(m in p for m in MODELS)}
    start = min((target for _, target in complete), default=None)
    daily = measured_days(conn)

    horizons = {}
    for h in HORIZONS:
        days = [
            (p, daily[target][0])
            for (horizon, target), p in complete.items()
            if horizon == h and daily.get(target, (None,))[0] is not None
        ]
        models = {m: score([(p[m], measured) for p, measured in days]) for m in MODELS}
        horizons[str(h)] = {"days": len(days), "models": models}

    return {
        "live": {"from": start and start.isoformat(), "horizons": horizons},
        "backtest": backtest(),
        "excluded": _excluded(conn, start, end) if start else [],
    }
