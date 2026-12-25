"""Endpoint quản trị (SPEC 05). require_admin gắn ở router, nên endpoint mới tự được bảo vệ."""

from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StrictBool, StringConstraints, model_validator

from app.accounts.deps import Admin, no_store, require_admin
from app.admin import audit, exclusions, users
from app.admin.status import status
from app.api.routes import MAX_DAYS, database, no_params
from app.config import STATION
from app.db import measurements_with_reason

router = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin), Depends(no_store)])


class PageParams(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: int = Field(1, ge=1, le=100_000)


class UserParams(PageParams):
    q: str = Field("", max_length=100, pattern=r"^[^\x00]*$")


class UserChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["member", "admin"] = None
    locked: StrictBool = None

    @model_validator(mode="after")
    def not_empty(self):
        if not self.model_fields_set:
            raise ValueError("Phải đổi ít nhất một mục")
        return self


class HourRange(BaseModel):
    """Nửa mở [from, to), đúng đầu giờ, có múi giờ."""

    model_config = ConfigDict(extra="forbid")
    start: AwareDatetime = Field(alias="from")
    end: AwareDatetime = Field(alias="to")

    @model_validator(mode="after")
    def check_range(self):
        if any(t.minute or t.second or t.microsecond for t in (self.start, self.end)):
            raise ValueError("Chỉ nhận đúng đầu giờ")
        if not timedelta() < self.end - self.start <= timedelta(days=MAX_DAYS):
            raise ValueError("Khoảng giờ phải dài hơn 0 và không quá 366 ngày")
        return self


class Exclusion(HourRange):
    reason: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200, pattern=r"^[^\x00-\x1f\x7f]+$")
    ]


def _log_range(conn, admin, action: str, body: HourRange, **more) -> None:
    detail = {"from": body.start.isoformat(), "to": body.end.isoformat(), **more}
    audit.write(conn, admin.id, action, detail)


@router.get("/audit")
def get_audit(params: Annotated[PageParams, Query()]):
    with database() as conn:
        return audit.page(conn, params.page)


@router.get("/users")
def get_users(params: Annotated[UserParams, Query()]):
    with database() as conn:
        return users.search(conn, params.q, params.page)


@router.patch("/users/{user_id}", dependencies=[Depends(no_params)])
def patch_user(user_id: UUID, body: UserChange, admin: Admin):
    with database() as conn:
        return users.change(conn, admin.id, user_id, body.model_dump(exclude_unset=True))


@router.get("/measurements")
def get_measurements(params: Annotated[HourRange, Query()]):
    with database() as conn:
        rows = measurements_with_reason(conn, STATION.sensor_id, params.start, params.end)
    return {"items": [{"hour": h, "pm25": round(v, 1), "excluded_reason": reason} for h, v, reason in rows]}


@router.post("/exclusions/preview", dependencies=[Depends(no_params)])
def preview_exclusion(body: HourRange):
    with database() as conn:
        return exclusions.preview(conn, body.start, body.end)


@router.post("/exclusions", dependencies=[Depends(no_params)])
def add_exclusion(body: Exclusion, admin: Admin):
    with database() as conn:
        hours = exclusions.exclude(conn, body.start, body.end, body.reason)
        _log_range(conn, admin, "measurement.exclude", body, hours=hours, reason=body.reason)
    return {"hours": hours}


@router.post("/exclusions/restore", dependencies=[Depends(no_params)])
def restore_exclusion(body: HourRange, admin: Admin):
    with database() as conn:
        hours = exclusions.restore(conn, body.start, body.end)
        _log_range(conn, admin, "measurement.restore", body, hours=hours)
    return {"hours": hours}


@router.get("/status", dependencies=[Depends(no_params)])
def get_status():
    with database() as conn:
        return status(conn, datetime.now(timezone.utc))
