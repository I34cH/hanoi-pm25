import pytest

from app.forecast import log

HEADER = ",".join(log.COLUMNS) + "\n"
INSERT = """INSERT INTO app.forecasts (issued_on, target_date, sensor_id, model, pm25, lo80, hi80, created_at)
            VALUES (%s, %s, 1, %s, %s, %s, %s, '2026-01-01 23:21:04.123456+00')"""


@pytest.fixture
def path(tmp_path):
    return tmp_path / "forecasts.csv"


def add(conn, day, model="ridge", pm25=38.7321, lo80=27.5, hi80=55.25):
    conn.execute(INSERT, (day, day, model, pm25, lo80, hi80))


def rows(conn):
    return conn.execute("SELECT * FROM app.forecasts ORDER BY issued_on, model").fetchall()


def test_round_trip_keeps_every_value(conn, path):
    add(conn, "2026-01-02")
    add(conn, "2026-01-02", "cams", 40.1, None, None)
    before = rows(conn)
    log.append(conn, path)
    conn.execute("TRUNCATE app.forecasts")
    log.restore(conn, path)
    assert rows(conn) == before
    log.restore(conn, path)
    assert rows(conn) == before


def test_append_twice_adds_nothing_and_catches_up_a_missed_day(conn, path):
    add(conn, "2026-01-02")
    log.append(conn, path)
    first = path.read_text(encoding="utf-8")
    log.append(conn, path)
    assert path.read_text(encoding="utf-8") == first
    add(conn, "2026-01-03")
    add(conn, "2026-01-04")
    log.append(conn, path)
    text = path.read_text(encoding="utf-8")
    assert text.startswith(first) and len(text.splitlines()) == 4


def test_old_lines_win_over_a_changed_database(conn, path):
    add(conn, "2026-01-02")
    log.append(conn, path)
    first = path.read_text(encoding="utf-8")
    conn.execute("UPDATE app.forecasts SET pm25 = 1")
    log.append(conn, path)
    assert path.read_text(encoding="utf-8") == first
    log.restore(conn, path)
    assert rows(conn)[0][4] == 1.0  # restore cũng không ghi đè DB


def test_first_day_has_no_file(conn, path):
    log.restore(conn, path)
    assert rows(conn) == [] and not path.exists()


@pytest.mark.parametrize("text", [
    "",
    "issued_on,pm25\n2026-01-02,5\n",
    HEADER + "2026-01-02,2026-01-02,1,ridge,5\n",
    HEADER + "2026-01-02,2026-01-02,1,ridge,5,4,6,2026-01-01T23:21:04+00:00",  # ghi dở, thiếu xuống dòng
])
def test_damaged_file_stops_both_commands(conn, path, text):
    path.write_text(text, encoding="utf-8")
    add(conn, "2026-01-05")
    for command in (log.restore, log.append):
        with pytest.raises(SystemExit) as e:
            command(conn, path)
        assert e.value.code
    assert path.read_text(encoding="utf-8") == text and len(rows(conn)) == 1


def test_bad_value_restores_nothing(conn, path):
    good = "2026-01-02,2026-01-02,1,ridge,5,4,6,2026-01-01T23:21:04+00:00\n"
    path.write_text(HEADER + good + good.replace("ridge", "la"), encoding="utf-8")
    with pytest.raises(SystemExit):
        log.restore(conn, path)
    assert rows(conn) == []
