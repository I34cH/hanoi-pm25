"""Tìm, khóa và đổi quyền tài khoản (FR36). Không bao giờ trả ngưỡng cảnh báo của người khác."""

from uuid import UUID

from fastapi import HTTPException

from app.accounts.guard import keep_one_admin, lock_admins
from app.admin import audit

PAGE_SIZE = 50


def search(conn, q: str, number: int) -> dict:
    # strpos thay cho LIKE, để ký tự % và _ người dùng gõ chỉ là chữ thường.
    where = "strpos(lower(email), lower(%s)) > 0"
    rows = conn.execute(
        f"""SELECT id, email, role, locked, created_at FROM app.users WHERE {where}
            ORDER BY created_at, id LIMIT %s OFFSET %s""",
        (q, PAGE_SIZE, (number - 1) * PAGE_SIZE),
    ).fetchall()
    total = conn.execute(f"SELECT count(*) FROM app.users WHERE {where}", (q,)).fetchone()[0]
    return {"total": total, "items": [dict(zip(("id", "email", "role", "locked", "created_at"), r)) for r in rows]}


def change(conn, actor: UUID, target: UUID, changes: dict) -> dict:
    """changes chỉ gồm role và locked, đã kiểm tra ở route."""
    with conn.transaction():
        admins = lock_admins(conn)
        if actor not in admins:  # vừa bị người khác khóa hoặc hạ quyền
            raise HTTPException(403, "Bạn không có quyền làm việc này")
        row = conn.execute("SELECT role, locked FROM app.users WHERE id = %s FOR UPDATE", (target,)).fetchone()
        if row is None:
            raise HTTPException(404, "Không tìm thấy tài khoản")
        before = dict(zip(("role", "locked"), row))
        after = before | changes
        if after["role"] != "admin" or after["locked"]:
            keep_one_admin(admins, target)
        if after != before:
            conn.execute(
                "UPDATE app.users SET role = %s, locked = %s WHERE id = %s", (after["role"], after["locked"], target)
            )
            audit.write(conn, actor, "user.change", {"user_id": str(target), "before": before, "after": after})
    return {"id": target, **after}
