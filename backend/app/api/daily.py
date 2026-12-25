"""Trung bình ngày cho API, không dùng pandas. Cùng quy tắc với app.forecast.features.daily_mean."""

from collections import defaultdict
from datetime import date, datetime
from statistics import fmean

from app.config import HANOI, STATION
from app.db import usable_measurements

MIN_HOURS = 18


def today() -> date:
    return datetime.now(HANOI).date()


def daily_means(rows: list[tuple]) -> dict[date, tuple[float | None, int]]:
    """Ngày Hà Nội -> (trung bình, số giờ dùng được). Dưới 18 giờ thì trung bình là None."""
    days = defaultdict(list)
    for hour, pm25 in rows:
        days[hour.astimezone(HANOI).date()].append(pm25)
    return {d: (fmean(v) if len(v) >= MIN_HOURS else None, len(v)) for d, v in days.items()}


def measured_days(conn) -> dict[date, tuple[float | None, int]]:
    # shortcut: đọc cả chuỗi mỗi lần gọi; thêm lọc theo ngày khi lịch sử dài đến mức chậm.
    return daily_means(usable_measurements(conn, STATION.sensor_id))
