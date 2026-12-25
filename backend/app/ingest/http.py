import time

import requests

RETRIES = 4


class SourceError(Exception):
    """Nguồn dữ liệu không trả lời được. Thông báo không chứa khóa API."""


def _wait_seconds(headers, attempt: int) -> float:
    for name in ("Retry-After", "x-ratelimit-reset"):
        if headers.get(name, "").isdigit():
            return min(int(headers[name]) + 1, 65)
    return 5 * 2**attempt


def get_json(source: str, url: str, params: dict, headers: dict | None = None) -> dict:
    for attempt in range(RETRIES + 1):
        reply_headers = {}
        try:
            r = requests.get(url, params=params, headers=headers, timeout=60)
            if r.ok:
                return r.json()
            problem, reply_headers = f"HTTP {r.status_code}", r.headers
            if r.status_code != 429 and r.status_code < 500:
                break
        except requests.RequestException as e:
            problem = type(e).__name__
        if attempt < RETRIES:
            time.sleep(_wait_seconds(reply_headers, attempt))
    raise SourceError(f"{source}: {problem}")
