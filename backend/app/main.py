"""uvicorn app.main:app  API công khai, tài khoản và quản trị. Đặt APP_ENV=dev để mở /docs."""

import logging
import secrets
import traceback

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.accounts.alerts import router as alerts
from app.accounts.routes import router as accounts
from app.admin.routes import router as admin
from app.api.routes import router
from app.config import dev_mode

MAX_BODY = 10 * 1024
log = logging.getLogger("pm25.api")


def error(status: int, detail: str, headers: dict | None = None) -> JSONResponse:
    return JSONResponse({"detail": detail}, status_code=status, headers=headers)


def hide_query(record: logging.LogRecord) -> bool:
    """Bỏ phần sau dấu ? trong log truy cập: ô tìm tài khoản của quản trị chứa email."""
    client, method, path, *rest = record.args
    record.args = (client, method, path.partition("?")[0], *rest)
    return True


logging.getLogger("uvicorn.access").addFilter(hide_query)


class Guard:
    """Chặn thân yêu cầu trên 10 KB, đổi lỗi bất ngờ thành mã tra cứu, gắn nosniff vào mọi phản hồi."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def respond(message):
            if message["type"] == "http.response.start":
                message["headers"] = [*message.get("headers", []), (b"x-content-type-options", b"nosniff")]
            await send(message)

        # Đọc trước cả thân, vì yêu cầu chunked không khai Content-Length.
        messages, size, more = [], 0, True
        while more:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            if size > MAX_BODY:
                return await error(413, "Thân yêu cầu quá 10 KB")(scope, receive, respond)
            more = message.get("more_body", False)

        async def replay():
            return messages.pop(0) if messages else await receive()

        try:
            await self.app(scope, replay, respond)
        except Exception as e:
            code = secrets.token_hex(4)
            # Không ghi nội dung lỗi: nó có thể chứa chuỗi kết nối hoặc khóa.
            log.error(
                "Lỗi %s: %s %s\n%s",
                code, type(e).__name__, getattr(e, "sqlstate", None) or "",
                "".join(traceback.format_tb(e.__traceback__)),
            )
            await error(500, f"Lỗi máy chủ. Mã tra cứu: {code}")(scope, receive, respond)


def http_error(request, exc: HTTPException):
    default = {404: "Không tìm thấy", 405: "Phương thức không được hỗ trợ"}
    detail = default.get(exc.status_code, exc.detail) if exc.detail in ("Not Found", "Method Not Allowed") else exc.detail
    return error(exc.status_code, detail, exc.headers)


def invalid(request, exc: RequestValidationError):
    fields = ", ".join(sorted({str(e["loc"][-1]) for e in exc.errors()}))
    return error(422, f"Tham số không hợp lệ: {fields}")


def create_app(dev: bool | None = None) -> FastAPI:
    dev = dev_mode() if dev is None else dev
    app = FastAPI(
        docs_url="/docs" if dev else None,
        redoc_url="/redoc" if dev else None,
        openapi_url="/openapi.json" if dev else None,
    )
    app.add_middleware(Guard)
    app.add_exception_handler(HTTPException, http_error)
    app.add_exception_handler(RequestValidationError, invalid)
    for r in (router, accounts, alerts, admin):
        app.include_router(r)
    return app


app = create_app()
