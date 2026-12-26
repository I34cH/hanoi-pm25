"""Đặc trưng của mô hình. Backtest và chạy thật dùng chung các hàm ở đây.

T là ngày phát hành (giờ Hà Nội), số đo chỉ dùng đến 04:00 sáng ngày T: trạm chậm khoảng 2 giờ và job chạy
sớm nhất lúc 06:17. Horizon h dự báo cho ngày T+h-1 và chỉ đọc thời tiết có lead_day = h.
"""

import numpy as np
import pandas as pd

from app.config import HANOI, HORIZONS, STATION
from app.db import usable_measurements

MIN_HOURS = 18
NIGHT_HOURS = 4  # 00:00 đến 03:59 ngày T
WEATHER = ["temperature", "humidity", "wind_speed", "wind_direction", "precipitation", "pressure"]
DAY = pd.Timedelta(days=1)


def log_pm(values):
    return np.log(np.maximum(values, 1.0))


def _hanoi_index(times) -> pd.DatetimeIndex:
    """Giờ UTC -> giờ Hà Nội không kèm múi giờ, để gộp theo ngày. Việt Nam không đổi giờ mùa."""
    return pd.DatetimeIndex(pd.to_datetime(times, utc=True)).tz_convert(HANOI).tz_localize(None).as_unit("s")


def load(conn) -> tuple[pd.Series, pd.DataFrame]:
    hourly = to_series(usable_measurements(conn, STATION.sensor_id))
    rows = conn.execute(
        f"SELECT valid_utc, lead_day, {', '.join(WEATHER)} FROM app.weather_forecasts ORDER BY valid_utc"
    ).fetchall()
    weather = pd.DataFrame(rows, columns=["time", "lead_day", *WEATHER])
    weather.index = _hanoi_index(weather.pop("time"))
    return hourly, weather


def to_series(rows: list[tuple]) -> pd.Series:
    return pd.Series([v for _, v in rows], index=_hanoi_index([t for t, _ in rows]), dtype=float)


def daily_mean(hourly: pd.Series) -> pd.Series:
    """Trung bình ngày, chỉ gồm ngày có ít nhất 18 giờ số đo."""
    by_day = hourly.groupby(hourly.index.normalize())
    return by_day.mean()[by_day.count() >= MIN_HOURS]


def _measured(hourly: pd.Series, issue_days: pd.DatetimeIndex) -> pd.DataFrame:
    daily = daily_mean(hourly)
    evening = hourly[hourly.index.hour >= 18]
    evening = evening.groupby(evening.index.normalize()).agg(["mean", "count"])
    evening = evening["mean"][evening["count"] >= 4]

    night = hourly[hourly.index.hour < NIGHT_HOURS]
    night = night.groupby(night.index.normalize()).agg(["mean", "count"])
    night = night["mean"][night["count"] >= NIGHT_HOURS - 1]

    yesterday = daily.reindex(issue_days - DAY).to_numpy()
    week = pd.DataFrame({n: daily.reindex(issue_days - n * DAY).to_numpy() for n in range(1, 8)})
    out = pd.DataFrame(
        {
            "pm_1": yesterday,
            "pm_2": week[2].to_numpy(),
            "pm_7d": week.mean(axis=1).where(week.count(axis=1) >= 4).to_numpy(),
            "pm_evening": evening.reindex(issue_days - DAY).to_numpy(),
        },
        index=issue_days,
    )
    # Thiếu T-1 thì bỏ cả ngày; thiếu các số còn lại thì dùng tạm T-1.
    out = out.dropna(subset="pm_1")
    out = out.apply(lambda col: col.fillna(out["pm_1"]))
    out["pm_night"] = night.reindex(out.index).fillna(out["pm_evening"])
    return log_pm(out)


def _weather(weather: pd.DataFrame, horizon: int) -> pd.DataFrame:
    w = weather[weather["lead_day"] == horizon][WEATHER].dropna()
    angle = np.deg2rad(w["wind_direction"])
    w = w.assign(wind_u=w["wind_speed"] * np.sin(angle), wind_v=w["wind_speed"] * np.cos(angle))
    by_day = w.groupby(w.index.normalize())
    out = by_day[["temperature", "humidity", "wind_speed", "precipitation", "pressure", "wind_u", "wind_v"]].mean()
    out["wind_min"] = by_day["wind_speed"].min()
    out["temperature_range"] = by_day["temperature"].max() - by_day["temperature"].min()
    return out[by_day.size() == 24]


def build(hourly: pd.Series, weather: pd.DataFrame, horizon: int, issue_days: pd.DatetimeIndex) -> pd.DataFrame:
    """Mỗi dòng là một ngày phát hành T. Ngày thiếu đầu vào thì không có dòng."""
    out = _measured(hourly, issue_days)
    targets = out.index + (horizon - 1) * DAY
    out = out.join(_weather(weather, horizon).reindex(targets).set_index(out.index)).dropna()
    season = 2 * np.pi * (out.index + (horizon - 1) * DAY).day_of_year / 365.25
    return out.assign(season_sin=np.sin(season), season_cos=np.cos(season))
