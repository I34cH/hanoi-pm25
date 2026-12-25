from datetime import date, timedelta

import pytest
from apidata import exclude, forecast, measure
from authdata import add_user, bearer

from app.api import daily

URL = "/api/me/alert/history"
TODAY = date(2027, 1, 10)


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setattr(daily, "today", lambda: TODAY)


def ago(n):
    return TODAY - timedelta(days=n)


def predict(conn, day, pm25, hi80=None, horizon=2, **kw):
    forecast(conn, day - timedelta(days=horizon - 1), horizon, pm25=pm25, hi80=pm25 if hi80 is None else hi80, **kw)


def member(client, conn, threshold=50, early=False, email="a@example.com"):
    auth = bearer(add_user(conn, email))
    if threshold:
        client.put("/api/me/alert", headers=auth, json={"threshold": threshold, "early_warning": early})
    return auth


def dates(client, auth):
    return [d["date"] for d in client.get(URL, headers=auth).json()["days"]]


def test_khach_bi_tu_choi(client):
    assert client.get(URL).status_code == 401


def test_chua_dat_nguong(client, conn):
    predict(conn, ago(1), 200)
    auth = member(client, conn, threshold=None)
    member(client, conn, email="b@example.com")  # ngưỡng của người khác không được dùng
    assert client.get(URL, headers=auth).json() == {"threshold": None, "early_warning": False, "days": []}


def test_nguong_bao_som_va_moc_du_bao(client, conn):
    predict(conn, ago(1), 50.2)  # AQI 100, không vượt 50
    predict(conn, ago(2), 52)
    predict(conn, ago(3), 40, hi80=70)  # chỉ hi80 vượt
    predict(conn, ago(4), 90, horizon=1)
    predict(conn, ago(5), 90, horizon=3)
    predict(conn, ago(6), 90, model="cams")
    predict(conn, TODAY, 90)
    predict(conn, ago(30), 60)
    predict(conn, ago(31), 90)
    assert dates(client, member(client, conn)) == [str(ago(2)), str(ago(30))]
    early = member(client, conn, early=True, email="b@example.com")
    assert dates(client, early) == [str(ago(2)), str(ago(3)), str(ago(30))]


def test_so_do_va_ngay_mat_so_do(client, conn):
    for n in (1, 2, 3):
        predict(conn, ago(n), 52.04, hi80=74.96)
    measure(conn, ago(1), pm25=50.2)
    measure(conn, ago(2), pm25=60, hours=18)
    exclude(conn, ago(2), 0)  # còn 17 giờ
    body = client.get(URL, headers=member(client, conn)).json()
    assert body["threshold"] == 50 and body["early_warning"] is False
    assert body["days"][0] == {"date": str(ago(1)), "forecast": 52.0, "hi80": 75.0, "measured": 50.2, "exceeded": False}
    assert [(d["measured"], d["exceeded"]) for d in body["days"][1:]] == [(None, None), (None, None)]
