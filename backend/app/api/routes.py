"""Endpoint công khai, chỉ đọc (SPEC 05)."""

import logging
from datetime import date, timedelta, timezone
from typing import Annotated, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app import db
from app.api import export
from app.api.aqi import aqi, exceeds, level
from app.api.daily import measured_days, measured_today, today
from app.api.scores import scores
from app.config import HORIZONS, STATION

MAX_DAYS = 366

router = APIRouter()
log = logging.getLogger("pm25.api")


def database() -> psycopg.Connection:
    try:
        return db.connect()
    except SystemExit as e:  # lỗi cấu hình của lệnh dòng lệnh, không được làm tắt server
        raise RuntimeError(str(e)) from None


def no_params(request: Request) -> None:
    if request.query_params:
        raise HTTPException(422, "Đường dẫn này không nhận tham số")


class HistoryParams(BaseModel):
    model_config = ConfigDict(extra="forbid")
    days: int = Field(30, ge=1, le=365)


class ExportParams(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start: date = Field(alias="from")
    end: date = Field(alias="to", lt=date.max)  # CSV tính tới hết ngày này, tức là cần ngày kế tiếp
    kind: Literal["measurements", "forecasts"] = "measurements"

    @model_validator(mode="after")
    def check_range(self):
        if not 0 <= (self.end - self.start).days < MAX_DAYS:
            raise ValueError("Khoảng ngày phải từ 1 đến 366 ngày")
        return self


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, 1)


@router.get("/health")
def health():
    try:
        with database() as conn:
            conn.execute("SELECT 1")
    except (psycopg.Error, RuntimeError) as e:
        log.error("Không kết nối được DB: %s", type(e).__name__)
        raise HTTPException(503, "Không kết nối được cơ sở dữ liệu") from None
    return {"status": "ok"}


@router.get("/api/forecast/latest", dependencies=[Depends(no_params)])
def latest():
    with database() as conn:
        rows = conn.execute(
            """SELECT issued_on, target_date, pm25, lo80, hi80, created_at FROM app.forecasts
               WHERE sensor_id = %(sensor)s AND model = 'ridge' AND issued_on = (
                 SELECT max(issued_on) FROM app.forecasts WHERE sensor_id = %(sensor)s AND model = 'ridge')
               ORDER BY target_date""",
            {"sensor": STATION.sensor_id},
        ).fetchall()
        measured = measured_today(conn)
    if not rows:
        raise HTTPException(404, "Chưa có dự báo")
    issued_on = rows[0][0]
    created_at = max(r[5] for r in rows).astimezone(timezone.utc)
    return {
        "issued_on": issued_on,
        "created_at": created_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "station": STATION.name,
        "today": measured and {
            **measured, "measured": _round(measured["measured"]),
            "aqi": aqi(measured["measured"]), "level": level(measured["measured"])[0],
        },
        "days": [
            {
                "date": target,
                "horizon": (target - issued_on).days + 1,
                "pm25": _round(pm25),
                "lo80": _round(lo80),
                "hi80": _round(hi80),
                "aqi": aqi(pm25),
                "level": level(pm25)[0],
                "may_exceed_50": exceeds(hi80, 50),
            }
            for _, target, pm25, lo80, hi80, _ in rows
        ],
    }


def _history_forecasts(conn, start: date, end: date) -> dict:
    """(ngày đích, mốc) -> {ridge, lo80, hi80, persistence, cams}."""
    rows = conn.execute(
        """SELECT target_date, target_date - issued_on + 1, model, pm25, lo80, hi80 FROM app.forecasts
           WHERE sensor_id = %s AND target_date BETWEEN %s AND %s""",
        (STATION.sensor_id, start, end),
    ).fetchall()
    out = {}
    for target, horizon, model, pm25, lo80, hi80 in rows:
        entry = out.setdefault((target, horizon), dict.fromkeys(("ridge", "lo80", "hi80", "persistence", "cams")))
        entry[model] = _round(pm25)
        if model == "ridge":
            entry["lo80"], entry["hi80"] = _round(lo80), _round(hi80)
    return out


@router.get("/api/history")
def history(params: Annotated[HistoryParams, Query()]):
    end = today() - timedelta(days=1)
    start = end - timedelta(days=params.days - 1)
    with database() as conn:
        daily = measured_days(conn)
        forecasts = _history_forecasts(conn, start, end)
        excluded = dict(conn.execute(
            """SELECT (hour_utc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day, count(*)
               FROM app.measurement_exclusions WHERE sensor_id = %s AND NOT restored GROUP BY day""",
            (STATION.sensor_id,),
        ).fetchall())

    days = []
    for offset in range(params.days):
        day = start + timedelta(days=offset)
        measured, hours = daily.get(day, (None, 0))
        days.append({
            "date": day,
            "measured": _round(measured),
            "valid_hours": hours,
            "excluded_hours": excluded.get(day, 0),
            "forecasts": {str(h): forecasts.get((day, h)) for h in HORIZONS},
        })
    return {"days": days}


@router.get("/api/scores", dependencies=[Depends(no_params)])
def get_scores():
    with database() as conn:
        return scores(conn)


@router.get("/api/export.csv")
def export_csv(params: Annotated[ExportParams, Query()]):
    with database() as conn:
        content = export.to_csv(conn, params.kind, params.start, params.end)
    name = f"{params.kind}_{params.start}_{params.end}.csv"
    return Response(
        content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
