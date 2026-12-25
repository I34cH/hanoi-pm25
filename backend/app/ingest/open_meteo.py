from datetime import date, datetime, timezone

from app.config import Station
from app.ingest.http import get_json

# Thứ tự này trùng với thứ tự cột trong app.weather_forecasts.
VARIABLES = [
    "temperature_2m",
    "relative_humidity_2m",
    "wind_speed_10m",
    "wind_direction_10m",
    "precipitation",
    "surface_pressure",
]
LEAD_DAYS = (1, 2, 3)


def _hourly(source: str, url: str, station: Station, start: date, end: date, variables: list[str]) -> dict:
    data = get_json(source, url, {
        "latitude": station.lat, "longitude": station.lon, "timezone": "GMT",
        "start_date": start.isoformat(), "end_date": end.isoformat(), "hourly": ",".join(variables),
    })["hourly"]
    data["time"] = [datetime.fromisoformat(t).replace(tzinfo=timezone.utc) for t in data["time"]]
    return data


def weather(station: Station, start: date, end: date) -> list[tuple]:
    """(giờ UTC, lead_day, 6 biến). previous_dayN là giá trị được dự báo trước giờ đó N ngày."""
    data = _hourly(
        "Open-Meteo thời tiết", "https://previous-runs-api.open-meteo.com/v1/forecast", station, start, end,
        [f"{v}_previous_day{n}" for n in LEAD_DAYS for v in VARIABLES],
    )
    rows = []
    for n in LEAD_DAYS:
        for hour, *values in zip(data["time"], *(data[f"{v}_previous_day{n}"] for v in VARIABLES)):
            if any(v is not None for v in values):
                rows.append((hour, n, *values))
    return rows


def cams(station: Station, start: date, end: date) -> list[tuple]:
    """(giờ UTC, PM2.5) của mô hình CAMS, chỉ để so sánh."""
    data = _hourly(
        "Open-Meteo CAMS", "https://air-quality-api.open-meteo.com/v1/air-quality", station, start, end, ["pm2_5"],
    )
    return [(t, v) for t, v in zip(data["time"], data["pm2_5"]) if v is not None]
