from datetime import date, datetime, timezone

import pytest
import requests

from app.config import STATION
from app.ingest import open_meteo, openaq
from app.ingest.http import SourceError, get_json

T0, T1 = datetime(2026, 1, 1, tzinfo=timezone.utc), datetime(2026, 1, 2, tzinfo=timezone.utc)


class Reply:
    def __init__(self, status=200, body=None, headers=None):
        self.status_code, self.body, self.headers = status, body, headers or {}
        self.ok = status < 400

    def json(self):
        return self.body


@pytest.fixture
def replies(monkeypatch):
    """Xếp sẵn các câu trả lời; trả về danh sách lần gọi. Câu cuối được lặp lại."""

    def setup(*queue):
        queue, calls = list(queue), []

        def get(url, **kwargs):
            calls.append((url, kwargs))
            reply = queue.pop(0) if len(queue) > 1 else queue[0]
            if isinstance(reply, Exception):
                raise reply
            return reply

        monkeypatch.setattr("requests.get", get)
        return calls

    return setup


def aq(hour, value=1.0, flags=False):
    return {"period": {"datetimeFrom": {"utc": f"2026-01-01T{hour:02}:00:00Z"}}, "value": value,
            "flagInfo": {"hasFlags": flags}}


def test_openaq_reads_every_page(replies, monkeypatch):
    monkeypatch.setattr(openaq, "PAGE_SIZE", 2)
    calls = replies(Reply(body={"results": [aq(1), aq(0, 7.5, True)]}), Reply(body={"results": [aq(2, None)]}))
    rows = openaq.hours(1, T0, T1)
    assert [(h.hour, v, f) for h, v, f in rows] == [(0, 7.5, True), (1, 1.0, False), (2, None, False)]
    assert rows[0][0] == T0
    assert [c[1]["params"]["page"] for c in calls] == [1, 2]
    assert calls[0][1]["headers"] == {"X-API-Key": "khoa-gia-de-test"}


def test_retry_then_success(replies):
    calls = replies(Reply(429, headers={"x-ratelimit-reset": "3"}), requests.Timeout(), Reply(body={"a": 1}))
    assert get_json("X", "http://x", {}) == {"a": 1}
    assert len(calls) == 3


@pytest.mark.parametrize("status", [429, 500])
def test_gives_up_after_four_retries(replies, status):
    calls = replies(Reply(status))
    with pytest.raises(SourceError) as e:
        openaq.hours(1, T0, T1)
    assert len(calls) == 5
    assert "OpenAQ" in str(e.value) and str(status) in str(e.value)
    assert "khoa-gia-de-test" not in str(e.value)


def test_wrong_key_is_not_retried(replies):
    calls = replies(Reply(401))
    with pytest.raises(SourceError):
        openaq.hours(1, T0, T1)
    assert len(calls) == 1


def test_weather_keeps_each_lead_day_apart(replies):
    hourly = {"time": ["2026-01-01T00:00", "2026-01-01T01:00"]}
    for n in (1, 2, 3, 4):
        for i, v in enumerate(open_meteo.VARIABLES):
            hourly[f"{v}_previous_day{n}"] = [n * 100 + i, None]
    hourly["temperature_2m_previous_day2"][1] = 9
    replies(Reply(body={"hourly": hourly}))
    rows = open_meteo.weather(STATION, date(2026, 1, 1), date(2026, 1, 1))
    assert rows == [
        (T0, 1, 100, 101, 102, 103, 104, 105),
        (T0, 2, 200, 201, 202, 203, 204, 205),
        (T0.replace(hour=1), 2, 9, None, None, None, None, None),  # rỗng vẫn là rỗng, không thành 0
        (T0, 3, 300, 301, 302, 303, 304, 305),
        (T0, 4, 400, 401, 402, 403, 404, 405),
    ]


def test_cams_drops_empty_hours(replies):
    replies(Reply(body={"hourly": {"time": ["2026-01-01T00:00", "2026-01-01T01:00"], "pm2_5": [12.5, None]}}))
    assert open_meteo.cams(STATION, date(2026, 1, 1), date(2026, 1, 1)) == [(T0, 12.5)]
