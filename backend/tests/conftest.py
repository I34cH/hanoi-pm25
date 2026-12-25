from pathlib import Path

import authdata
import jwt
import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from psycopg.conninfo import make_conninfo

from app.accounts import tokens
from app.config import env
from app import db
from app.db import LOCAL_HOSTS, conn_params
from app.main import create_app

MIGRATIONS = Path(__file__).resolve().parents[2] / "database" / "migrations"


def test_params(params: dict) -> dict:
    """DB test là '<tên DB>_test' trên chính máy này. Fixture xóa và tạo lại nó nên phải chặn nhầm DB thật."""
    name = params["dbname"] if params["dbname"].endswith("_test") else params["dbname"] + "_test"
    if params.get("host") not in LOCAL_HOSTS or name == params["dbname"]:
        raise RuntimeError("DATABASE_URL phải trỏ tới DB thật trên máy này, không phải DB test hay máy khác")
    return {**params, "dbname": name}


test_params.__test__ = False


@pytest.fixture(scope="session")
def db_params():
    real = conn_params(env("DATABASE_URL"))
    params = test_params(real)
    name = sql.Identifier(params["dbname"])
    with psycopg.connect(**real, autocommit=True) as admin:
        admin.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(name))
        admin.execute(sql.SQL("CREATE DATABASE {}").format(name))
    with psycopg.connect(**params, autocommit=True) as c:
        stub = MIGRATIONS.parent / "local" / "auth_stub.sql"
        for f in [stub, *sorted(MIGRATIONS.glob("*.sql")), MIGRATIONS.parent / "roles.sql"]:
            c.execute(f.read_text(encoding="utf-8"))
    return params


@pytest.fixture
def conn(db_params, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", make_conninfo(**db_params))
    with psycopg.connect(**db_params, autocommit=True) as c:
        c.execute(
            """TRUNCATE app.measurements, app.weather_forecasts, app.forecasts, app.measurement_exclusions,
                 app.audit_log, app.pipeline_runs, auth.users CASCADE"""
        )
        yield c


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Test không bao giờ gọi mạng thật hay chạm vào DB thật. Test cần DB thì dùng fixture conn."""

    def blocked(*args, **kwargs):
        raise AssertionError("Test đang gọi mạng thật")

    monkeypatch.setattr("requests.get", blocked)
    monkeypatch.setattr("urllib.request.urlopen", blocked)
    monkeypatch.setattr("urllib.request.OpenerDirector.open", blocked)
    monkeypatch.setattr("time.sleep", lambda s: None)
    monkeypatch.setenv("DATABASE_URL", "postgresql://127.0.0.1:1/khong_co")
    monkeypatch.setenv("OPENAQ_API_KEY", "khoa-gia-de-test")


@pytest.fixture
def client(conn, monkeypatch):
    """API trỏ vào DB test, chạy bằng đúng quyền của tài khoản api."""
    monkeypatch.setenv("SUPABASE_URL", authdata.PROJECT)
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", authdata.fetch_keys)
    tokens._keys.cache_clear()
    connect = db.connect

    def as_api():
        c = connect()
        c.execute("SET SESSION AUTHORIZATION api")
        c.commit()
        return c

    monkeypatch.setattr(db, "connect", as_api)
    return TestClient(create_app(dev=False))
