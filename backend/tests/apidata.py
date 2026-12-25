"""Ghi dữ liệu giả cho test API. Không dùng pandas."""

from datetime import datetime, time, timedelta

from app.config import HANOI, STATION


def at(day, hour=0, minute=0) -> datetime:
    return datetime.combine(day, time(hour, minute), HANOI)


def measure(conn, day, pm25=40.0, hours=24) -> None:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO app.measurements VALUES (%s, %s, %s)",
            [(STATION.sensor_id, at(day, h), pm25) for h in range(hours)],
        )


def exclude(conn, day, hour, reason="Số đo đứng yên", source="auto", restored=False) -> None:
    conn.execute(
        """INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source, restored)
           VALUES (%s, %s, %s, %s, %s)""",
        (STATION.sensor_id, at(day, hour), reason, source, restored),
    )


def forecast(conn, issued, horizon=1, model="ridge", pm25=40.0, lo80=None, hi80=None, created_at=None) -> None:
    if model == "ridge":
        lo80 = pm25 - 10 if lo80 is None else lo80
        hi80 = pm25 + 10 if hi80 is None else hi80
    conn.execute(
        """INSERT INTO app.forecasts (issued_on, target_date, sensor_id, model, pm25, lo80, hi80, created_at)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
        (issued, issued + timedelta(days=horizon - 1), STATION.sensor_id, model, pm25, lo80, hi80,
         created_at or at(issued, 6, 21)),
    )
