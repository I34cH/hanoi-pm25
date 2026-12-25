import psycopg
from psycopg.conninfo import conninfo_to_dict

from app.config import env

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
TLS_MODES = {"require", "verify-ca", "verify-full"}


def conn_params(url: str) -> dict:
    try:
        params = conninfo_to_dict(url.replace("postgresql+psycopg://", "postgresql://", 1))
    except psycopg.ProgrammingError:
        # Lỗi gốc có thể chứa một mẩu mật khẩu nên không in ra.
        raise SystemExit("DATABASE_URL sai định dạng") from None
    if not params.get("dbname") or not str(params.get("port", "5432")).isdigit():
        # Mật khẩu có ký tự như / hoặc @ mà chưa mã hóa thì bị cắt nhầm thành cổng.
        raise SystemExit("DATABASE_URL sai định dạng. Ký tự đặc biệt trong mật khẩu phải viết dạng %XX")
    if params.get("host") not in LOCAL_HOSTS and params.get("sslmode") not in TLS_MODES:
        params["sslmode"] = "require"
    return {"connect_timeout": 10, **params, "options": "-c timezone=UTC"}


def connect(url: str | None = None) -> psycopg.Connection:
    # Transaction pooler của Supabase không giữ prepared statement giữa các giao dịch.
    return psycopg.connect(**conn_params(url or env("DATABASE_URL")), prepare_threshold=None)


def usable_measurements(conn: psycopg.Connection, sensor_id: int) -> list[tuple]:
    """(giờ UTC, PM2.5) theo thứ tự thời gian, đã bỏ giờ bị loại. Mọi phép tính dùng hàm này."""
    return conn.execute(
        """
        SELECT m.hour_utc, m.pm25 FROM app.measurements m
        WHERE m.sensor_id = %s AND NOT EXISTS (
          SELECT 1 FROM app.measurement_exclusions e
          WHERE e.sensor_id = m.sensor_id AND e.hour_utc = m.hour_utc AND NOT e.restored)
        ORDER BY m.hour_utc
        """,
        (sensor_id,),
    ).fetchall()


def measurements_with_reason(conn: psycopg.Connection, sensor_id: int, start, end) -> list[tuple]:
    """Chỉ để tải CSV: mọi số đo trong [start, end), giờ đang bị loại kèm lý do. Phép tính dùng usable_measurements."""
    return conn.execute(
        """
        SELECT m.hour_utc, m.pm25, e.reason FROM app.measurements m
        LEFT JOIN app.measurement_exclusions e
          ON e.sensor_id = m.sensor_id AND e.hour_utc = m.hour_utc AND NOT e.restored
        WHERE m.sensor_id = %s AND m.hour_utc >= %s AND m.hour_utc < %s
        ORDER BY m.hour_utc
        """,
        (sensor_id, start, end),
    ).fetchall()
