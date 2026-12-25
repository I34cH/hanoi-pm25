"""python -m app.ingest             nạp 7 ngày gần nhất và thời tiết 3 ngày tới
python -m app.ingest --backfill  nạp toàn bộ lịch sử từ 2025-07-01"""

import argparse
import sys
from datetime import date, datetime, time, timedelta, timezone

from app.admin import runs
from app.config import HANOI, STATION
from app.db import connect
from app.ingest import filters, open_meteo, openaq
from app.ingest.http import SourceError

HISTORY_START = date(2025, 7, 1)


def ingest(conn, now: datetime, backfill: bool = False) -> None:
    today = now.astimezone(HANOI).date()
    first = HISTORY_START if backfill else today - timedelta(days=7)

    # Lấy đủ cả hai nguồn rồi mới ghi, để không bao giờ ghi dở dang.
    since = datetime.combine(first, time(), HANOI).astimezone(timezone.utc)
    kept, excluded = filters.classify(openaq.hours(STATION.sensor_id, since, now))
    # Ngày Hà Nội bắt đầu từ 17:00 UTC hôm trước nên lấy lùi một ngày.
    weather = open_meteo.weather(STATION, first - timedelta(days=1), today + timedelta(days=2))

    with conn.transaction(), conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO app.measurements VALUES (%s, %s, %s)
               ON CONFLICT (sensor_id, hour_utc) DO UPDATE SET pm25 = excluded.pm25""",
            [(STATION.sensor_id, hour, value) for hour, value in kept],
        )
        cur.executemany(
            """INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source)
               VALUES (%s, %s, %s, 'auto') ON CONFLICT DO NOTHING""",
            [(STATION.sensor_id, hour, reason) for hour, reason in excluded.items()],
        )
        cur.executemany(
            """INSERT INTO app.weather_forecasts VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (valid_utc, lead_day) DO UPDATE SET
                 temperature = excluded.temperature, humidity = excluded.humidity,
                 wind_speed = excluded.wind_speed, wind_direction = excluded.wind_direction,
                 precipitation = excluded.precipitation, pressure = excluded.pressure""",
            weather,
        )
    print(f"Số đo: {len(kept)} giờ, bị loại {len(excluded)}. Thời tiết: {len(weather)} dòng.")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.ingest")
    parser.add_argument("--backfill", action="store_true", help="nạp toàn bộ lịch sử")
    args = parser.parse_args()
    try:
        with runs.record("ingest"), connect() as conn:
            ingest(conn, datetime.now(timezone.utc), args.backfill)
    except SourceError as e:
        sys.exit(f"Không lấy được dữ liệu từ {e}")


if __name__ == "__main__":
    main()
