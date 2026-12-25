"""Tài khoản của chính người gọi (SPEC 05, SPEC 06). Id luôn lấy từ token."""

from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, Request

from app.accounts.delete import delete_account
from app.accounts.deps import Member, User, find_user, no_store, token_user
from app.accounts.tokens import Token, unauthorized
from app.api.routes import database, no_params

router = APIRouter(prefix="/api/me", dependencies=[Depends(no_store), Depends(no_params)])


def _profile(user: User) -> dict:
    return {"email": user.email, "role": user.role}


@router.post("")
def register(request: Request, token: Annotated[Token, Depends(token_user)]):
    try:
        with database() as conn:
            conn.execute(
                """INSERT INTO app.users (id, email) VALUES (%s, %s)
                   ON CONFLICT (id) DO UPDATE SET email = excluded.email WHERE users.email <> excluded.email""",
                (token.user_id, token.email),
            )
    except psycopg.errors.ForeignKeyViolation:  # token còn hạn của người đã xóa tài khoản
        raise unauthorized("Tài khoản không còn tồn tại") from None
    return _profile(find_user(request, token.user_id))


@router.get("")
def me(user: Member):
    return _profile(user)


@router.delete("", status_code=204)
def delete_me(user: Member):
    with database() as conn:
        delete_account(conn, user.id)
