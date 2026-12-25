"""Ghi lại từng bước của job hằng ngày, kể cả khi lỗi (FR34)."""

from contextlib import contextmanager
from dataclasses import dataclass

from app.db import connect
from app.ingest.http import SourceError


@dataclass
class Run:
    ok: bool = True
    message: str | None = None


@contextmanager
def record(step: str):
    """Kết nối riêng cho lúc bắt đầu và lúc xong, nên bước bị lỗi và rollback vẫn để lại dòng."""
    with connect() as conn:
        run_id = conn.execute("INSERT INTO app.pipeline_runs (step) VALUES (%s) RETURNING id", (step,)).fetchone()[0]
    run = Run()
    try:
        yield run
    except BaseException as e:
        # Lỗi lạ có thể chứa khóa hoặc chuỗi kết nối nên chỉ ghi tên loại lỗi.
        _finish(run_id, False, f"Nguồn lỗi: {e}" if isinstance(e, SourceError) else f"Lỗi {type(e).__name__}")
        raise
    _finish(run_id, run.ok, run.message)


def _finish(run_id: int, ok: bool, message: str | None) -> None:
    with connect() as conn:
        conn.execute(
            "UPDATE app.pipeline_runs SET finished_at = now(), ok = %s, message = %s WHERE id = %s",
            (ok, message, run_id),
        )
