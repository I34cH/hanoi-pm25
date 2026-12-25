"""Xóa tài khoản và luật quản trị viên cuối cùng, kể cả khi hai thao tác xảy ra cùng lúc."""

from concurrent.futures import ThreadPoolExecutor
from threading import Event

import psycopg
import pytest
from authdata import add_user, bearer


def ids(conn, where="true"):
    return {r[0] for r in conn.execute(f"SELECT id FROM app.users WHERE {where}").fetchall()}


def at_the_same_time(conn, db_params, *calls):
    """Giữ khóa các dòng quản trị tới khi mọi lời gọi đều đang chờ, rồi thả cùng lúc."""
    with ThreadPoolExecutor(len(calls)) as pool:
        with psycopg.connect(**db_params) as holder:
            holder.execute("SELECT 1 FROM app.users FOR UPDATE")
            results = [pool.submit(c) for c in calls]
            for _ in range(200):
                waiting = conn.execute(
                    """SELECT count(*) FROM pg_stat_activity
                       WHERE wait_event_type = 'Lock' AND datname = current_database()""").fetchone()[0]
                if waiting == len(calls):
                    break
                Event().wait(0.02)
            assert waiting == len(calls)
        return sorted(r.result().status_code for r in results)


def test_member_deletes_only_their_own_account(client, conn):
    a, b = add_user(conn), add_user(conn, "b@example.com")
    conn.execute("INSERT INTO app.alert_settings VALUES (%s, 50), (%s, 80)", (a, b))
    assert client.delete("/api/me", headers=bearer(a)).status_code == 204
    assert ids(conn) == {b}
    assert conn.execute("SELECT user_id FROM app.alert_settings").fetchall() == [(b,)]


def test_last_admin_cannot_delete_themselves(client, conn):
    admin = add_user(conn, role="admin")
    add_user(conn, "khoa@example.com", role="admin", locked=True)  # quản trị bị khóa không được tính
    assert client.delete("/api/me", headers=bearer(admin)).status_code == 409
    assert admin in ids(conn)


def test_two_admins_delete_themselves_at_once(client, conn, db_params):
    a, b = add_user(conn, role="admin"), add_user(conn, "b@example.com", role="admin")
    codes = at_the_same_time(conn, db_params, *(
        lambda u=u: client.delete("/api/me", headers=bearer(u)) for u in (a, b)))
    assert codes == [204, 409] and len(ids(conn)) == 1


@pytest.mark.parametrize("change", [{"locked": True}, {"role": "member"}])
def test_two_admins_remove_each_other_at_once(client, conn, db_params, change):
    a, b = add_user(conn, role="admin"), add_user(conn, "b@example.com", role="admin")
    codes = at_the_same_time(conn, db_params, *(
        lambda me=me, you=you: client.patch(f"/api/admin/users/{you}", json=change, headers=bearer(me))
        for me, you in ((a, b), (b, a))))
    assert codes == [200, 403] and len(ids(conn, "role = 'admin' AND NOT locked")) == 1


def test_locked_while_deleting_keeps_the_account(client, conn, db_params):
    add_user(conn, role="admin")
    user = add_user(conn, "b@example.com")
    with ThreadPoolExecutor(1) as pool, psycopg.connect(**db_params) as holder:
        holder.execute("UPDATE app.users SET locked = true WHERE id = %s", (user,))
        result = pool.submit(lambda: client.delete("/api/me", headers=bearer(user)))
        for _ in range(200):
            if conn.execute("SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' "
                            "AND datname = current_database()").fetchone()[0]:
                break
            Event().wait(0.02)
        holder.commit()
        assert result.result().status_code == 403
    assert user in ids(conn)
