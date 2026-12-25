"""Tự xóa tài khoản (FR33).

Đã thử ngày 2026-12-25 với Supabase chạy trên máy (Postgres 17, Auth thật): xóa hết auth.users, identities, sessions,
app.users, alert_settings. Chưa thử trên dự án Supabase trên mạng (task I3).
"""

from uuid import UUID

from fastapi import HTTPException

from app.accounts.guard import keep_one_admin, lock_admins


def delete_account(conn, user_id: UUID) -> None:
    with conn.transaction():
        keep_one_admin(lock_admins(conn), user_id)
        # Đọc lại trong transaction: có thể vừa bị khóa sau bước kiểm tra quyền.
        row = conn.execute("SELECT locked FROM app.users WHERE id = %s FOR UPDATE", (user_id,)).fetchone()
        if row and row[0]:
            raise HTTPException(403, "Tài khoản này đã bị khóa")
        conn.execute("SELECT app.delete_account(%s)", (user_id,))
