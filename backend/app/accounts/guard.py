"""Không để mất quản trị viên cuối cùng (FR28)."""

from uuid import UUID

from fastapi import HTTPException


def lock_admins(conn) -> set[UUID]:
    """Quản trị viên đang hoạt động. Khóa dòng tới hết transaction, nên hai thao tác cùng lúc phải xếp hàng."""
    rows = conn.execute(
        "SELECT id FROM app.users WHERE role = 'admin' AND NOT locked ORDER BY id FOR UPDATE"
    ).fetchall()
    return {r[0] for r in rows}


def keep_one_admin(admins: set[UUID], losing: UUID) -> None:
    if admins == {losing}:
        raise HTTPException(409, "Đây là quản trị viên cuối cùng. Hãy cấp quyền quản trị cho người khác trước")
