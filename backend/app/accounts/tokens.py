"""Kiểm tra access token của Supabase bằng khóa công khai (FR22)."""

from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import urlsplit
from uuid import UUID

import jwt
from fastapi import HTTPException

from app.config import env
from app.db import LOCAL_HOSTS

# Cố định thuật toán bất đối xứng, để không ai ký token bằng "none" hay dùng khóa công khai làm mật khẩu HS256.
ALGORITHMS = ["ES256", "RS256"]


@dataclass(frozen=True)
class Token:
    user_id: UUID
    email: str


def unauthorized(detail: str) -> HTTPException:
    return HTTPException(401, detail, {"WWW-Authenticate": "Bearer"})


def _issuer() -> str:
    try:
        url = env("SUPABASE_URL").rstrip("/")
    except SystemExit:
        raise HTTPException(503, "Đăng nhập chưa được bật") from None
    parts = urlsplit(url)
    if parts.scheme != "https" and parts.hostname not in LOCAL_HOSTS:
        raise RuntimeError("SUPABASE_URL phải dùng https")
    return f"{url}/auth/v1"


@lru_cache
def _keys(issuer: str) -> jwt.PyJWKClient:
    """Giữ một client để khóa được lưu tạm giữa các lần gọi."""
    return jwt.PyJWKClient(f"{issuer}/.well-known/jwks.json", timeout=5)


def verify(raw: str) -> Token:
    issuer = _issuer()
    try:
        claims = jwt.decode(
            raw,
            _keys(issuer).get_signing_key_from_jwt(raw),
            algorithms=ALGORITHMS,
            issuer=issuer,
            audience="authenticated",
            leeway=10,
            options={"require": ["exp", "iat", "iss", "aud", "sub", "email"]},
        )
        if not claims["email"]:
            raise ValueError("thiếu email")
        return Token(UUID(claims["sub"]), str(claims["email"]))
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Chưa kiểm tra được đăng nhập, hãy thử lại sau") from None
    except (jwt.PyJWTError, ValueError):
        raise unauthorized("Phiên đăng nhập không hợp lệ hoặc đã hết hạn") from None
