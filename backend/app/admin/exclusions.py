"""Loại và khôi phục số đo theo khoảng giờ [start, end) (FR35). Không bao giờ sửa measurements hay forecasts."""

from datetime import datetime
from math import isclose

from app.api.daily import daily_means
from app.config import STATION
from app.db import usable_measurements


def exclude(conn, start: datetime, end: datetime, reason: str) -> int:
    """Trả số giờ bị loại. Giờ đã loại từ trước thì đổi lý do."""
    return conn.execute(
        """INSERT INTO app.measurement_exclusions (sensor_id, hour_utc, reason, source)
           SELECT sensor_id, hour_utc, %s, 'admin' FROM app.measurements
           WHERE sensor_id = %s AND hour_utc >= %s AND hour_utc < %s
           ON CONFLICT (sensor_id, hour_utc) DO UPDATE
             SET reason = excluded.reason, source = 'admin', restored = false""",
        (reason, STATION.sensor_id, start, end),
    ).rowcount


def restore(conn, start: datetime, end: datetime) -> int:
    return conn.execute(
        """UPDATE app.measurement_exclusions SET restored = true
           WHERE sensor_id = %s AND hour_utc >= %s AND hour_utc < %s AND NOT restored""",
        (STATION.sensor_id, start, end),
    ).rowcount


def preview(conn, start: datetime, end: datetime) -> dict:
    """Loại khoảng này thì bao nhiêu giờ đang dùng bị bỏ, bao nhiêu ngày đổi trung bình hoặc thành không hợp lệ."""
    rows = usable_measurements(conn, STATION.sensor_id)
    kept = [r for r in rows if not start <= r[0] < end]
    before, after = daily_means(rows), daily_means(kept)

    def changed(day):
        old, new = before[day][0], after.get(day, (None, 0))[0]
        return old is not None and (new is None or not isclose(old, new))

    return {"hours": len(rows) - len(kept), "days": sum(map(changed, before))}
