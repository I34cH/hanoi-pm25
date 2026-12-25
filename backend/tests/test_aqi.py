import pytest

from app.api.aqi import aqi, exceeds, level


@pytest.mark.parametrize("pm25, expected", [
    (0, 0), (25, 50), (50, 100), (80, 150), (150, 200), (250, 300), (350, 400), (500, 500), (900, 500),
    (55.7, 110), (20.3, 41),  # ví dụ trong Quyết định 1459
    (0.25, 1),  # 0,5 làm tròn lên
])
def test_aqi(pm25, expected):
    assert aqi(pm25) == expected


def test_level_uses_the_rounded_aqi():
    assert level(25.2)[0] == "Tốt"  # AQI 50,4 -> 50
    assert level(25.3)[0] == "Trung bình"  # AQI 50,6 -> 51
    assert [level(v)[0] for v in (60, 100, 200, 300, 999)] == ["Kém", "Xấu", "Rất xấu", "Nguy hại", "Nguy hại"]


def test_exceeds_agrees_with_the_level_shown():
    assert aqi(50.2) == 100 and level(50.2)[0] == "Trung bình" and not exceeds(50.2, 50)
    assert exceeds(50.4, 50) and level(50.4)[0] == "Kém"


@pytest.mark.parametrize("bad", [-0.1, float("nan")])
def test_rejects_impossible_values(bad):
    with pytest.raises(ValueError):
        aqi(bad)
