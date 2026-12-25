import time
from datetime import datetime

from app.config import env
from app.ingest.http import get_json

PAGE_SIZE = 1000


def hours(sensor_id: int, since: datetime, until: datetime) -> list[tuple]:
    """(giờ UTC, giá trị hoặc None, nguồn có gắn cờ không), theo thứ tự thời gian."""
    rows, page = [], 1
    while True:
        results = get_json(
            "OpenAQ",
            f"https://api.openaq.org/v3/sensors/{sensor_id}/hours",
            {"datetime_from": since.isoformat(), "datetime_to": until.isoformat(), "limit": PAGE_SIZE, "page": page},
            {"X-API-Key": env("OPENAQ_API_KEY")},
        )["results"]
        rows += [
            (
                datetime.fromisoformat(x["period"]["datetimeFrom"]["utc"]),
                x["value"],
                bool((x.get("flagInfo") or {}).get("hasFlags")),
            )
            for x in results
        ]
        if len(results) < PAGE_SIZE:
            return sorted(rows, key=lambda r: r[0])
        page += 1
        time.sleep(1)  # giới hạn của OpenAQ là 60 lần/phút
