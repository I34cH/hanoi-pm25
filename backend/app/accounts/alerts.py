"""Ngưỡng cảnh báo của chính người gọi và những ngày đã báo vượt (FR29, FR30). Id luôn lấy từ token."""

from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, StrictBool

from app.accounts.deps import Member, no_store
from app.api import daily
from app.api.aqi import exceeds
from app.api.routes import database, no_params
from app.config import STATION

HISTORY_DAYS = 30

router = APIRouter(prefix="/api/me/alert", dependencies=[Depends(no_store), Depends(no_params)])


class AlertSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    threshold: Literal[25, 50, 80]
    early_warning: StrictBool = False


def _settings(conn, user_id) -> dict:
    row = conn.execute(
        "SELECT threshold, early_warning FROM app.alert_settings WHERE user_id = %s", (user_id,)
    ).fetchone()
    return {"threshold": row[0] if row else None, "early_warning": row[1] if row else False}


@router.get("")
def get_alert(user: Member):
    with database() as conn:
        return _settings(conn, user.id)


@router.put("")
def put_alert(body: AlertSettings, user: Member):
    with database() as conn:
        conn.execute(
            """INSERT INTO app.alert_settings (user_id, threshold, early_warning) VALUES (%s, %s, %s)
               ON CONFLICT (user_id) DO UPDATE
               SET threshold = excluded.threshold, early_warning = excluded.early_warning""",
            (user.id, body.threshold, body.early_warning),
        )
    return body


@router.delete("", status_code=204)
def delete_alert(user: Member):
    with database() as conn:
        conn.execute("DELETE FROM app.alert_settings WHERE user_id = %s", (user.id,))


@router.get("/history")
def alert_history(user: Member):
    end = daily.today() - timedelta(days=1)
    start = end - timedelta(days=HISTORY_DAYS - 1)
    with database() as conn:
        settings = _settings(conn, user.id)
        if settings["threshold"] is None:
            return {**settings, "days": []}
        # Báo trước một ngày: phát hành hôm trước ngày đích (mốc 2).
        rows = conn.execute(
            """SELECT target_date, pm25, hi80 FROM app.forecasts
               WHERE sensor_id = %s AND model = 'ridge' AND issued_on = target_date - 1
                 AND target_date BETWEEN %s AND %s
               ORDER BY target_date DESC""",
            (STATION.sensor_id, start, end),
        ).fetchall()
        measured = daily.measured_days(conn)

    threshold = settings["threshold"]
    days = []
    for day, pm25, hi80 in rows:
        if not exceeds(hi80 if settings["early_warning"] else pm25, threshold):
            continue
        value = measured.get(day, (None, 0))[0]
        days.append({
            "date": day,
            "forecast": round(pm25, 1),
            "hi80": round(hi80, 1),
            "measured": None if value is None else round(value, 1),
            "exceeded": None if value is None else exceeds(value, threshold),
        })
    return {**settings, "days": days}
