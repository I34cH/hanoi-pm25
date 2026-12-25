from datetime import datetime, timedelta, timezone

from app.ingest.filters import FLAGGED, STUCK, classify

T0 = datetime(2026, 1, 1, tzinfo=timezone.utc)


def rows(*values, flags=()):
    return [(T0 + timedelta(hours=i), v, i in flags) for i, v in enumerate(values)]


def test_empty_and_negative_are_dropped_flagged_is_kept_with_reason():
    kept, excluded = classify(rows(None, -1, 5, 6, flags={2}))
    assert [v for _, v in kept] == [5, 6]
    assert excluded == {T0 + timedelta(hours=2): FLAGGED}


def test_six_equal_hours_are_stuck_five_are_not():
    assert classify(rows(1, 7, 7, 7, 7, 7, 2))[1] == {}
    kept, excluded = classify(rows(1, 7, 7, 7, 7, 7, 7, 7, 2))
    assert len(kept) == 9
    assert excluded == {T0 + timedelta(hours=i): STUCK for i in range(1, 8)}


def test_a_missing_hour_breaks_the_run():
    data = rows(*[7] * 9)
    assert classify(data[:4] + data[5:])[1] == {}
    assert classify(rows(7, 7, 7, 7, None, 7, 7, 7, 7))[1] == {}


def test_single_zero_is_a_real_value():
    assert classify(rows(3, 0, 4)) == ([(T0, 3), (T0 + timedelta(hours=1), 0), (T0 + timedelta(hours=2), 4)], {})
