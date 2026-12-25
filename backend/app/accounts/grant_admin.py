"""python -m app.accounts.grant_admin <email>  Cấp quyền quản trị cho người đã đăng nhập (FR27)."""

import argparse

from app.db import connect


def grant_admin(conn, email: str) -> None:
    rows = conn.execute(
        "SELECT id, locked FROM app.users WHERE lower(email) = lower(%s) FOR UPDATE", (email,)
    ).fetchall()
    if not rows:
        raise SystemExit("Không có tài khoản nào dùng email này. Người đó phải đăng nhập một lần trước")
    if len(rows) > 1:
        raise SystemExit("Có nhiều hơn một tài khoản dùng email này nên không đổi gì")
    user_id, locked = rows[0]
    if locked:
        raise SystemExit("Tài khoản này đang bị khóa nên không được cấp quyền")
    conn.execute("UPDATE app.users SET role = 'admin' WHERE id = %s", (user_id,))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.accounts.grant_admin")
    parser.add_argument("email")
    email = parser.parse_args(argv).email
    with connect() as conn:
        grant_admin(conn, email)
    print("Đã cấp quyền quản trị")


if __name__ == "__main__":
    main()
