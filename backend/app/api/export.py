"""CSV số đo theo giờ và dự báo."""

import csv
import io
from datetime import date, datetime, time, timedelta

from app.config import HANOI, STATION
from app.db import measurements_with_reason

HEADERS = {
    "measurements": ["hour", "sensor_id", "pm25", "excluded_reason"],
    "forecasts": ["issued_on", "target_date", "sensor_id", "model", "pm25", "lo80", "hi80", "created_at"],
}


def safe(cell):
    """Ô chữ mở đầu bằng ký tự công thức thì thêm dấu ' để Excel không chạy. Số giữ nguyên."""
    return "'" + cell if isinstance(cell, str) and cell.startswith(("=", "+", "-", "@", "\t", "\r")) else cell


def _local(moment: datetime) -> str:
    return moment.astimezone(HANOI).isoformat(timespec="seconds")


def _measurements(conn, start: date, end: date) -> list[list]:
    first = datetime.combine(start, time(), HANOI)
    after = datetime.combine(end + timedelta(days=1), time(), HANOI)
    return [
        [_local(hour), STATION.sensor_id, pm25, reason]
        for hour, pm25, reason in measurements_with_reason(conn, STATION.sensor_id, first, after)
    ]


def _forecasts(conn, start: date, end: date) -> list[list]:
    rows = conn.execute(
        """SELECT issued_on, target_date, sensor_id, model, pm25, lo80, hi80, created_at FROM app.forecasts
           WHERE sensor_id = %s AND target_date BETWEEN %s AND %s ORDER BY target_date, issued_on, model""",
        (STATION.sensor_id, start, end),
    ).fetchall()
    return [[*row[:-1], _local(row[-1])] for row in rows]


def to_csv(conn, kind: str, start: date, end: date) -> str:
    if kind == "measurements":
        rows = _measurements(conn, start, end)
        source = f"OpenAQ - trạm {STATION.name}"
    else:
        rows = _forecasts(conn, start, end)
        source = "Dự báo của trang; thời tiết và CAMS từ Open-Meteo"

    out = io.StringIO()
    out.write("\ufeff")  # để Excel đọc đúng tiếng Việt
    writer = csv.writer(out)
    writer.writerow(["# Đơn vị: PM2.5 tính bằng µg/m³"])
    writer.writerow(["# Múi giờ: Asia/Ho_Chi_Minh (UTC+7)"])
    writer.writerow([f"# Nguồn: {source}"])
    writer.writerow(HEADERS[kind])
    writer.writerows([safe(cell) for cell in row] for row in rows)
    return out.getvalue()
