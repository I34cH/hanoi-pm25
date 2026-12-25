"""Ai được gọi endpoint nào (FR23-FR26). Quyền và trạng thái khóa luôn đọc từ DB, không đọc từ token."""

from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request, Response

from app.accounts.tokens import Token, unauthorized, verify
from app.admin import audit
from app.api.routes import database


@dataclass(frozen=True)
class User:
    id: UUID
    email: str
    role: str


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def token_user(request: Request) -> Token:
    """Token hợp lệ, có thể chưa có tài khoản. Chỉ POST /api/me dùng thẳng hàm này."""
    scheme, _, raw = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not raw:
        raise unauthorized("Bạn cần đăng nhập")
    return verify(raw)


def _deny(request: Request, user_id: UUID, detail: str) -> HTTPException:
    with database() as conn:
        audit.write_denied(conn, user_id, request.method, request.scope["route"].path)
    return HTTPException(403, detail)


def find_user(request: Request, user_id: UUID) -> User:
    with database() as conn:
        row = conn.execute("SELECT email, role, locked FROM app.users WHERE id = %s", (user_id,)).fetchone()
    if row is None:
        raise unauthorized("Tài khoản không còn tồn tại")
    if row[2]:
        raise _deny(request, user_id, "Tài khoản này đã bị khóa")
    return User(user_id, row[0], row[1])


def require_member(request: Request, token: Annotated[Token, Depends(token_user)]) -> User:
    return find_user(request, token.user_id)


def require_admin(request: Request, user: Annotated[User, Depends(require_member)]) -> User:
    if user.role != "admin":
        raise _deny(request, user.id, "Bạn không có quyền làm việc này")
    return user


Member = Annotated[User, Depends(require_member)]
Admin = Annotated[User, Depends(require_admin)]
