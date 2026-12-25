import base64
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import authdata
import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa

from app.accounts import tokens

ID = uuid4()
NOW = datetime.now(timezone.utc)


def raw(header: dict, payload: dict, sign) -> str:
    """Tự ghép token, vì PyJWT không chịu tạo những token tấn công này."""
    def b64(data):
        return base64.urlsafe_b64encode(data).rstrip(b"=")

    payload = {**payload, "iat": int(NOW.timestamp()), "exp": int((NOW + timedelta(hours=1)).timestamp())}
    body = b64(json.dumps(header).encode()) + b"." + b64(json.dumps(payload).encode())
    return (body + b"." + b64(sign(body))).decode()


def hs256_with_public_key():
    pem = authdata.KEY.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    return raw({"alg": "HS256", "kid": "k1"}, authdata.claims(ID), lambda b: hmac.digest(pem, b, hashlib.sha256))


def without(name):
    payload = authdata.claims(ID)
    del payload[name]
    return jwt.encode(payload, authdata.KEY, "ES256", headers={"kid": "k1"})


BAD = {
    "hết hạn": lambda: authdata.token(ID, exp=NOW - timedelta(minutes=1)),
    "ký bằng khóa khác": lambda: authdata.token(ID, key=ec.generate_private_key(ec.SECP256R1())),
    "khóa lạ": lambda: authdata.token(ID, kid="k2"),
    "không có kid": lambda: jwt.encode(authdata.claims(ID), authdata.KEY, "ES256"),
    "alg none": lambda: raw({"alg": "none", "kid": "k1"}, authdata.claims(ID), lambda b: b""),
    "HS256 bằng khóa công khai": hs256_with_public_key,
    "RS256 bằng khóa lạ, mượn kid": lambda: authdata.token(
        ID, key=rsa.generate_private_key(65537, 2048), algorithm="RS256"),
    "dự án khác": lambda: authdata.token(ID, iss="https://du-an-khac.supabase.co/auth/v1"),
    "sai aud": lambda: authdata.token(ID, aud="anon"),
    "sub không phải uuid": lambda: authdata.token("1 OR 1=1"),
    "email rỗng": lambda: authdata.token(ID, email=""),
    "email null": lambda: authdata.token(ID, email=None),
    "sửa một ký tự": lambda: authdata.token(ID)[:-6] + "AAAAAA",
    "rác": lambda: "a.b.c",
    "ký tự lạ": lambda: "é",
    **{f"thiếu {n}": (lambda n=n: without(n)) for n in ("exp", "iat", "iss", "aud", "sub", "email")},
}


@pytest.mark.parametrize("case", BAD)
def test_bad_token_is_401(client, conn, case):
    authdata.fetches.clear()
    conn.execute("INSERT INTO auth.users VALUES (%s)", (ID,))
    for method in ("GET", "POST"):
        r = client.request(method, "/api/me", headers={"Authorization": f"Bearer {BAD[case]()}".encode("latin-1")})
        assert r.status_code == 401 and r.headers["WWW-Authenticate"] == "Bearer"
    assert conn.execute("SELECT count(*) FROM app.users").fetchone()[0] == 0


def test_good_token_and_keys_are_fetched_once(client, conn):
    authdata.fetches.clear()
    user = authdata.add_user(conn)
    for _ in range(3):
        assert client.get("/api/me", headers=authdata.bearer(user)).status_code == 200
    assert authdata.fetches == [f"{authdata.PROJECT}/auth/v1/.well-known/jwks.json"]


def test_unknown_key_ids_cannot_flood_supabase(client, conn):
    authdata.fetches.clear()
    for i in range(20):
        client.get("/api/me", headers=authdata.bearer(ID, kid=f"la-{i}"))
    assert len(authdata.fetches) <= 2


def test_shared_secret_in_the_key_list_is_never_used(client, conn, monkeypatch):
    """Danh sách thuật toán cố định vẫn chặn khi chính danh sách khóa có khóa đối xứng."""
    secret = b"s" * 32
    key = {"kty": "oct", "alg": "HS256", "kid": "k1", "k": base64.urlsafe_b64encode(secret).rstrip(b"=").decode()}
    monkeypatch.setattr(authdata, "JWKS", {"keys": [key]})
    user = authdata.add_user(conn)
    assert client.get("/api/me", headers=authdata.bearer(user, key=secret, algorithm="HS256")).status_code == 401


def test_supabase_down_is_503_not_401(client, monkeypatch):
    def down(self):
        raise jwt.PyJWKClientConnectionError("mất mạng tới https://bi-mat")

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", down)
    r = client.get("/api/me", headers=authdata.bearer(ID))
    assert r.status_code == 503 and "bi-mat" not in r.text


def test_login_not_configured(client, monkeypatch, tmp_path):
    monkeypatch.delenv("SUPABASE_URL")
    monkeypatch.setattr("app.config.ENV_FILE", tmp_path / "khong-co")
    assert client.get("/api/me", headers=authdata.bearer(ID)).status_code == 503
    assert client.get("/api/me").status_code == 401
    assert client.get("/health").status_code == 200


def test_plain_http_project_is_refused(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://du-an.supabase.co")
    with pytest.raises(RuntimeError):
        tokens.verify(authdata.token(ID))
