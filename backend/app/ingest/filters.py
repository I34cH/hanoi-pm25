from datetime import timedelta

STUCK_HOURS = 6
FLAGGED = "Nguồn gắn cờ"
STUCK = "Số đo đứng yên"


def classify(rows: list[tuple]) -> tuple[list[tuple], dict]:
    """Nhận (giờ, giá trị, có cờ) theo thứ tự thời gian.

    Trả về (số đo được lưu, {giờ bị loại: lý do}). Giá trị rỗng hoặc âm bị bỏ hẳn.
    """
    kept = [r for r in rows if r[1] is not None and r[1] >= 0]
    excluded = {}
    run = []
    for hour, value, _ in kept:
        if not run or value != run[-1][1] or hour - run[-1][0] != timedelta(hours=1):
            run = []
        run.append((hour, value))
        if len(run) >= STUCK_HOURS:
            excluded.update((h, STUCK) for h, _ in run)
    excluded.update((hour, FLAGGED) for hour, _, flagged in kept if flagged)
    return [(hour, value) for hour, value, _ in kept], excluded
