import logging
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api import routes
from app.main import MAX_BODY, create_app

SECRET = "postgresql://u:mat-khau-bi-mat@127.0.0.1:1/x?connect_timeout=2"
TOKEN = "abc123"
DOCS = ("/docs", "/redoc", "/openapi.json")


def test_health_ok(client):
    assert client.get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize("url", [SECRET, "sai mat-khau-bi-mat"])
def test_health_503_does_not_leak_the_connection_string(monkeypatch, caplog, url):
    monkeypatch.setenv("DATABASE_URL", url)
    response = TestClient(create_app(dev=False)).get("/health")
    assert response.status_code == 503
    assert response.json() == {"detail": "Không kết nối được cơ sở dữ liệu"}
    assert "mat-khau" not in caplog.text


def test_production_hides_docs_and_sends_no_cors():
    client = TestClient(create_app(dev=False))
    for path in DOCS:
        response = client.get(path, headers={"Origin": "https://la.example"})
        assert response.status_code == 404 and response.json() == {"detail": "Không tìm thấy"}
        assert not [h for h in response.headers if h.startswith("access-control")]
    preflight = client.options("/health", headers={"Origin": "https://la.example", "Access-Control-Request-Method": "GET"})
    assert preflight.status_code == 405 and "access-control-allow-origin" not in preflight.headers


@pytest.mark.parametrize("value, status", [("dev", 200), ("production", 404), ("", 404)])
def test_docs_open_only_when_app_env_is_dev(monkeypatch, value, status):
    monkeypatch.setenv("APP_ENV", value)
    monkeypatch.setattr("app.config.ENV_FILE", Path("khong-co"))
    assert TestClient(create_app()).get("/openapi.json").status_code == status


def test_unexpected_error_returns_a_code_and_leaks_nothing(monkeypatch, caplog):
    def broken():
        raise RuntimeError(f"token={TOKEN} {SECRET}")

    monkeypatch.setattr(routes, "database", broken)
    with caplog.at_level(logging.ERROR):
        response = TestClient(create_app(dev=False)).get("/api/forecast/latest")
    assert response.status_code == 500
    detail = response.json()["detail"]
    code = detail.rsplit(" ", 1)[1]
    assert detail == f"Lỗi máy chủ. Mã tra cứu: {code}" and code in caplog.text and "RuntimeError" in caplog.text
    for secret in (TOKEN, "mat-khau", "Traceback"):
        assert secret not in response.text and secret not in caplog.text


def test_access_log_hides_the_query(caplog):
    # Quản trị tìm tài khoản bằng ?q=<email>, nên email không được nằm lại trong log.
    log = logging.getLogger("uvicorn.access")
    with caplog.at_level(logging.INFO, log.name):
        log.info('%s - "%s %s HTTP/%s" %d', "127.0.0.1:1", "GET", "/api/admin/users?q=a%40example.com", "1.1", 200)
    assert '"GET /api/admin/users HTTP/1.1" 200' in caplog.text and "example.com" not in caplog.text


@pytest.mark.parametrize("path, content, status", [("/nope", b"", 404), ("/nope", b"x" * (MAX_BODY + 1), 413), ("/api/scores", b"", 500)])
def test_every_response_is_nosniff(path, content, status):
    response = TestClient(create_app(dev=False)).request("GET", path, content=content)
    assert response.status_code == status and response.headers["x-content-type-options"] == "nosniff"


def test_body_over_10_kb_is_rejected():
    client = TestClient(create_app(dev=False))
    big = b"x" * (MAX_BODY + 1)
    for content in (big, iter([big[:6000], big[6000:]])):  # có và không có Content-Length
        response = client.request("GET", "/health", content=content)
        assert response.status_code == 413 and response.json()["detail"]
    assert client.request("GET", "/nope", content=b"x" * MAX_BODY).status_code == 404


def test_api_needs_no_pandas_or_scikit_learn():
    code = """
import sys
banned = ["pandas", "numpy", "sklearn", "scipy", "app.forecast", "app.forecast.features",
          "app.forecast.model", "app.forecast.backtest"]
for name in banned:
    sys.modules[name] = None  # import các tên này sẽ lỗi
import app.main
"""
    subprocess.run([sys.executable, "-c", code], cwd=Path(__file__).resolve().parents[1], check=True)
