"""python -m app.forecast.issue  phát hành dự báo của hôm nay cho hôm nay và 3 ngày tới. Không có cách phát hành bù.

Mã thoát: 0 khi hôm nay có đủ ridge cho mọi mốc, 3 khi thiếu mốc nào đó.
"""

import argparse
import json
import math
import sys
from datetime import datetime, timezone

import pandas as pd

from app.admin import runs
from app.config import HANOI, HORIZONS, STATION
from app.db import connect
from app.forecast.backtest import RESULT_FILE
from app.forecast.features import DAY, build, daily_mean, load, to_series
from app.forecast.model import predict, train
from app.ingest import open_meteo
from app.ingest.http import SourceError


def _save(conn, today: pd.Timestamp, model: str, rows: list[tuple]) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO app.forecasts (issued_on, target_date, sensor_id, model, pm25, lo80, hi80)
               VALUES (%s, %s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING""",
            [(today.date(), day.date(), STATION.sensor_id, model, *values) for day, *values in rows],
        )
    conn.commit()  # lỗi ở bước sau không được làm mất dự báo đã ghi


def issue(conn, now: datetime, notes: list[str] | None = None) -> int:
    """Trả 0 nếu đủ ridge cho mọi mốc, 3 nếu thiếu. Lý do thiếu được thêm vào notes."""
    notes = [] if notes is None else notes
    past = json.loads(RESULT_FILE.read_text(encoding="utf-8"))
    if past["sensor_id"] != STATION.sensor_id:
        sys.exit("backtest.json là của trạm khác. Chạy lại python -m app.forecast.backtest")

    today = pd.Timestamp(now.astimezone(HANOI).date())
    hourly, weather = load(conn)
    daily = daily_mean(hourly)

    if today - DAY not in daily.index:
        notes.append(f"Không phát hành ridge và persistence: ngày {(today - DAY).date()} có dưới 18 giờ số đo hợp lệ")
        print(notes[-1])
    else:
        yesterday = float(daily[today - DAY])
        _save(conn, today, "persistence", [(today + (h - 1) * DAY, yesterday, None, None) for h in HORIZONS])
        ridge = []
        for h in HORIZONS:
            X = build(hourly, weather, h, pd.date_range(daily.index[0] + DAY, today))
            target = today + (h - 1) * DAY
            if today not in X.index:
                notes.append(f"Không phát hành ridge cho {target.date()}: thiếu dự báo thời tiết")
                print(notes[-1])
                continue
            pm25 = float(predict(train(X, daily, h, before=today), X.loc[[today]])[0])
            quantiles = past["horizons"][str(h)]
            ridge.append((target, pm25, *(pm25 * math.exp(quantiles[q]) for q in ("log_error_q10", "log_error_q90"))))
        _save(conn, today, "ridge", ridge)

    try:
        cams = daily_mean(to_series(open_meteo.cams(STATION, (today - DAY).date(), (today + 3 * DAY).date())))
    except SourceError as e:
        print(f"Cảnh báo: không lấy được {e}")
        cams = pd.Series(dtype=float)
    targets = [today + (h - 1) * DAY for h in HORIZONS]
    _save(conn, today, "cams", [(d, float(cams[d]), None, None) for d in targets if d in cams.index])
    if missing := [str(d.date()) for d in targets if d not in cams.index]:
        print(f"Cảnh báo: không có CAMS cho {', '.join(missing)}")

    issued = conn.execute(
        """SELECT target_date, pm25, lo80, hi80 FROM app.forecasts
           WHERE issued_on = %s AND sensor_id = %s AND model = 'ridge' ORDER BY target_date""",
        (today.date(), STATION.sensor_id),
    ).fetchall()
    for day, pm25, lo80, hi80 in issued:
        print(f"{day}: {pm25:.1f} µg/m³ (80%: {lo80:.1f} đến {hi80:.1f})")
    return 0 if len(issued) == len(HORIZONS) else 3


def main() -> None:
    argparse.ArgumentParser(prog="python -m app.forecast.issue").parse_args()
    with runs.record("forecast") as run, connect() as conn:
        notes = []
        code = issue(conn, datetime.now(timezone.utc), notes)
        run.ok, run.message = code == 0, "; ".join(notes) or None
    sys.exit(code)


if __name__ == "__main__":
    main()
