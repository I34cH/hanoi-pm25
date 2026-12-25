"""Người dùng và token giả cho test. Ký bằng khóa tạo tại chỗ, không gọi Supabase."""

import json
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

PROJECT = "https://du-an-test.supabase.co"
KEY = ec.generate_private_key(ec.SECP256R1())
JWKS = {"keys": [{**json.loads(ECAlgorithm.to_jwk(KEY.public_key())), "kid": "k1", "alg": "ES256", "use": "sig"}]}
fetches = []


def fetch_keys(client):
    """Thay cho PyJWKClient.fetch_data: giữ nguyên phần lưu tạm, bỏ phần gọi mạng."""
    fetches.append(client.uri)
    client.jwk_set_cache.put(JWKS)
    return JWKS


def claims(user_id: UUID, email="a@example.com", **override) -> dict:
    now = datetime.now(timezone.utc)
    return {"sub": str(user_id), "email": email, "iss": f"{PROJECT}/auth/v1", "aud": "authenticated",
            "iat": now, "exp": now + timedelta(hours=1), "role": "authenticated", **override}


def token(user_id: UUID, key=KEY, algorithm="ES256", kid="k1", **override) -> str:
    return jwt.encode(claims(user_id, **override), key, algorithm, headers={"kid": kid})


def bearer(user_id: UUID, **override) -> dict:
    return {"Authorization": f"Bearer {token(user_id, **override)}"}


def signup(conn) -> UUID:
    """Người đã đăng nhập Google nhưng chưa có dòng trong app.users."""
    user_id = uuid4()
    conn.execute("INSERT INTO auth.users VALUES (%s)", (user_id,))
    return user_id


def add_user(conn, email="a@example.com", role="member", locked=False) -> UUID:
    user_id = signup(conn)
    conn.execute("INSERT INTO app.users (id, email, role, locked) VALUES (%s, %s, %s, %s)", (user_id, email, role, locked))
    return user_id
