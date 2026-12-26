import os
from dataclasses import dataclass
from pathlib import Path
from zoneinfo import ZoneInfo

HANOI = ZoneInfo("Asia/Ho_Chi_Minh")
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


@dataclass(frozen=True)
class Station:
    sensor_id: int
    name: str
    lat: float
    lon: float


# Đổi trạm thì phải nạp lại lịch sử (--backfill) và chạy lại backtest.
# Trạm dự phòng: sensor 13502154, Số 1 Giải Phóng - ĐHBK.
STATION = Station(13502151, "Công viên Nhân Chính - Khuất Duy Tiến", 21.0031, 105.7947)


def env(name: str) -> str:
    """Đọc biến môi trường; không có thì tìm trong file .env ở gốc dự án."""
    value = os.environ.get(name)
    if not value and ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8-sig").splitlines():
            key, sep, val = line.partition("=")
            if sep and key.strip() == name:
                value = val.strip()
    if not value:
        raise SystemExit(f"Thiếu biến môi trường {name}")
    return value


def dev_mode() -> bool:
    """Chỉ APP_ENV=dev mới mở /docs; không đặt gì thì coi là chạy thật."""
    try:
        return env("APP_ENV") == "dev"
    except SystemExit:
        return False

# Mốc h dự báo cho ngày T+h-1: 1 là hôm nay, 2 đến 4 là ba ngày tới. Cũng là số ngày báo trước của thời tiết.
HORIZONS = (1, 2, 3, 4)
