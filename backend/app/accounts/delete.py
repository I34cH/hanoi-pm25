"""Tự xóa tài khoản (FR33). Chưa thử trên Supabase thật (task I3)."""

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
