import numpy as np
import pandas as pd

from app.forecast.features import HORIZONS, WEATHER


def hourly_pm(start: str, end: str, seed=0) -> pd.Series:
    """Số đo giả theo giờ Hà Nội, gồm cả ngày `end`."""
    index = pd.date_range(start, pd.Timestamp(end) + pd.Timedelta(hours=23), freq="h", unit="s")
    rng = np.random.default_rng(seed)
    day_level = np.repeat(rng.uniform(10, 90, len(index) // 24), 24)
    return pd.Series(day_level + rng.uniform(-5, 5, len(index)), index=index)


def weather(start: str, end: str, seed=1) -> pd.DataFrame:
    index = pd.date_range(start, pd.Timestamp(end) + pd.Timedelta(hours=23), freq="h", unit="s")
    rng = np.random.default_rng(seed)
    parts = [
        pd.DataFrame(rng.uniform(1, 30, (len(index), len(WEATHER))), index=index, columns=WEATHER).assign(lead_day=h)
        for h in HORIZONS
    ]
    return pd.concat(parts)
