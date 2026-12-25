"""VN_AQI tính riêng theo PM2.5 trung bình 24 giờ, theo Quyết định 1459/QĐ-TCMT."""

import math

# (PM2.5, AQI) ở các mốc của bảng.
POINTS = [(0, 0), (25, 50), (50, 100), (80, 150), (150, 200), (250, 300), (350, 400), (500, 500)]
# (AQI cao nhất của mức, tên, màu)
LEVELS = [
    (50, "Tốt", "#00e400"),
    (100, "Trung bình", "#ffff00"),
    (150, "Kém", "#ff7e00"),
    (200, "Xấu", "#ff0000"),
    (300, "Rất xấu", "#8f3f97"),
    (500, "Nguy hại", "#7e0023"),
]


def aqi(pm25: float) -> int:
    if not pm25 >= 0:  # chặn cả NaN
        raise ValueError("PM2.5 phải là số không âm")
    for (x0, y0), (x1, y1) in zip(POINTS, POINTS[1:]):
        if pm25 <= x1:
            exact = y0 + (pm25 - x0) * (y1 - y0) / (x1 - x0)
            return math.floor(round(exact, 6) + 0.5)  # round() của Python làm tròn 0,5 về số chẵn
    return 500


def level(pm25: float) -> tuple[str, str]:
    value = aqi(pm25)
    return next((name, color) for top, name, color in LEVELS if value <= top)


def exceeds(pm25: float, threshold: float) -> bool:
    """So bằng AQI đã làm tròn, để cảnh báo không mâu thuẫn với chữ trên thẻ."""
    return aqi(pm25) > aqi(threshold)
