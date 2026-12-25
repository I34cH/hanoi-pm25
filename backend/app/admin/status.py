"""Sáng nay ổn không: các lần chạy của job và độ trễ trạm (FR34, US8)."""

from datetime import datetime

from app.config import STATION

STEPS = ("ingest", "forecast", "log", "refresh")
RECENT = 14
COLUMNS = ("id", "step", "started_at", "finished_at", "ok", "message")


def _runs(conn, query: str, params: tuple = ()) -> list[dict]:
    return [dict(zip(COLUMNS, r)) for r in conn.execute(query, params).fetchall()]


def status(conn, now: datetime) -> dict:
    latest = dict.fromkeys(STEPS)
    for run in _runs(conn, """SELECT DISTINCT ON (step) id, step, started_at, finished_at, ok, message
                              FROM app.pipeline_runs ORDER BY step, id DESC"""):
        latest[run["step"]] = run
    runs = _runs(conn, """SELECT id, step, started_at, finished_at, ok, message
                          FROM app.pipeline_runs ORDER BY id DESC LIMIT %s""", (RECENT,))
    # Đọc số đo thô: giờ bị loại vẫn chứng tỏ trạm còn gửi.
    hour = conn.execute(
        "SELECT max(hour_utc) FROM app.measurements WHERE sensor_id = %s", (STATION.sensor_id,)
    ).fetchone()[0]
    return {
        "latest": latest,
        "station_latest_hour": hour,
        "station_delay_hours": None if hour is None else round((now - hour).total_seconds() / 3600, 1),
        "runs": runs,
    }
