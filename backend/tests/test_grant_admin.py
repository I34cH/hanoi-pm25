import pytest
from authdata import add_user

from app.accounts.grant_admin import main


def users(conn):
    return conn.execute("SELECT email, role, locked FROM app.users ORDER BY email").fetchall()


def test_cap_quyen_khong_phan_biet_hoa_thuong(conn):
    add_user(conn, "Quan.Tri@Example.com")
    add_user(conn, "khac@example.com")
    main(["quan.tri@example.COM"])
    assert users(conn) == [("khac@example.com", "member", False), ("Quan.Tri@Example.com", "admin", False)]
    assert conn.execute("SELECT count(*) FROM app.audit_log").fetchone()[0] == 0


@pytest.mark.parametrize("existing, email", [
    ([("a@example.com", False)], "chua-dang-nhap@example.com"),
    ([("a@example.com", False)], "%@example.com"),
    ([("a@example.com", False), ("A@example.com", False)], "a@example.com"),
    ([("a@example.com", True)], "a@example.com"),
])
def test_tu_choi_va_khong_doi_gi(conn, existing, email):
    for address, locked in existing:
        add_user(conn, address, locked=locked)
    before = users(conn)
    with pytest.raises(SystemExit) as error:
        main([email])
    assert error.value.code not in (0, None)
    assert users(conn) == before
