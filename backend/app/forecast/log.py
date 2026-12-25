"""Sao lưu dự báo ra forecasts.csv, file được giữ ở nhánh forecast-log.

python -m app.forecast.log restore FILE  nạp dự báo cũ từ file vào DB
python -m app.forecast.log append FILE   thêm vào file những dự báo trong DB mà file chưa có
"""

import argparse
import csv
import sys
from pathlib import Path

import psycopg

from app.db import connect

COLUMNS = ["issued_on", "target_date", "sensor_id", "model", "pm25", "lo80", "hi80", "created_at"]
KEY = slice(0, 4)


def read(path: Path) -> list[list[str]]:
    """Đọc file, dừng ngay nếu file hỏng: thà không chạy còn hơn ghi tiếp lên lịch sử sai."""
    text = path.read_text(encoding="utf-8")
    rows = list(csv.reader(text.splitlines()))
    if not text.endswith("\n") or rows[0] != COLUMNS or any(len(r) != len(COLUMNS) for r in rows):
        sys.exit(f"{path.name} bị hỏng hoặc thiếu cột")
    return rows[1:]


def restore(conn, path: Path) -> None:
    if not path.exists():
        print(f"Chưa có {path.name}, bỏ qua")
        return
    rows = read(path)
    try:
        with conn.transaction(), conn.cursor() as cur:
            cur.executemany(
                f"INSERT INTO app.forecasts ({', '.join(COLUMNS)}) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
                [[cell or None for cell in r] for r in rows],
            )
    except (psycopg.DataError, psycopg.IntegrityError) as e:
        sys.exit(f"{path.name} có giá trị sai: {type(e).__name__}")
    print(f"Đã nạp {len(rows)} dự báo cũ")


def append(conn, path: Path) -> None:
    old = read(path) if path.exists() else []
    known = {tuple(r[KEY]) for r in old}
    rows = conn.execute(
        f"SELECT {', '.join(COLUMNS)} FROM app.forecasts ORDER BY issued_on, target_date, sensor_id, model"
    ).fetchall()
    new = [r for r in rows if tuple(map(str, r[KEY])) not in known]
    with path.open("a", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        if not path.stat().st_size:
            writer.writerow(COLUMNS)
        writer.writerows([*r[:-1], r[-1].isoformat()] for r in new)
    print(f"Thêm {len(new)} dự báo vào {path.name}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.forecast.log")
    parser.add_argument("action", choices=["restore", "append"])
    parser.add_argument("file", type=Path)
    args = parser.parse_args()
    with connect() as conn:
        {"restore": restore, "append": append}[args.action](conn, args.file)


if __name__ == "__main__":
    main()
