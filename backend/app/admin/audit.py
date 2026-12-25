"""Nhật ký quản trị, chỉ thêm (FR37, FR49). detail không được chứa email."""

from uuid import UUID

from psycopg.types.json import Jsonb

PAGE_SIZE = 50


def write(conn, actor: UUID, action: str, detail: dict) -> None:
    """Gọi trong cùng transaction với thay đổi: ghi nhật ký lỗi thì thay đổi cũng bị hủy."""
    conn.execute(
        "INSERT INTO app.audit_log (actor_id, action, detail) VALUES (%s, %s, %s)", (actor, action, Jsonb(detail))
    )


def write_denied(conn, actor: UUID, method: str, path: str) -> None:
    """Cùng một người, cùng một đường dẫn thì mỗi phút ghi một dòng, để không ai làm đầy DB bằng cách gọi liên tục."""
    detail = Jsonb({"method": method, "path": path})
    conn.execute(
        """INSERT INTO app.audit_log (actor_id, action, detail)
           SELECT %(actor)s, 'denied', %(detail)s WHERE NOT EXISTS (
             SELECT 1 FROM app.audit_log WHERE actor_id = %(actor)s AND action = 'denied'
               AND detail = %(detail)s AND at > now() - interval '1 minute')""",
        {"actor": actor, "detail": detail},
    )


def page(conn, number: int) -> dict:
    rows = conn.execute(
        "SELECT id, actor_id, action, detail, at FROM app.audit_log ORDER BY id DESC LIMIT %s OFFSET %s",
        (PAGE_SIZE, (number - 1) * PAGE_SIZE),
    ).fetchall()
    total = conn.execute("SELECT count(*) FROM app.audit_log").fetchone()[0]
    return {"total": total, "items": [dict(zip(("id", "actor_id", "action", "detail", "at"), r)) for r in rows]}
