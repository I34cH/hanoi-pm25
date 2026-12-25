import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryDay, ModelScore, Scores } from "./api.ts";
import { accuracyLine, addDays, dayName, hanoiDate, issuedAt, levelByName, oneDayAhead, scaleMax } from "./forecast.ts";

test("ngày Hà Nội đổi lúc 17:00 UTC", () => {
  assert.equal(hanoiDate(new Date("2026-12-24T16:59:59Z")), "2026-12-24");
  assert.equal(hanoiDate(new Date("2026-12-24T17:00:00Z")), "2026-12-25");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(issuedAt("2026-12-24T23:21:04Z"), "06:21 ngày 25/12/2026");
});

test("dự báo cũ không được gọi là hôm nay", () => {
  assert.equal(dayName("2026-12-25", "2026-12-25"), "Hôm nay");
  assert.equal(dayName("2026-12-26", "2026-12-25"), "Ngày mai");
  assert.equal(dayName("2026-12-27", "2026-12-25"), "Chủ nhật");
  assert.equal(dayName("2026-12-25", "2026-12-26"), "Thứ sáu");
});

test("thang đo vừa với cận trên", () => {
  assert.deepEqual([[], [100], [100.1], [250], [251]].map(scaleMax), [100, 100, 250, 250, 500]);
});

test("hôm qua thiếu dữ liệu thì không bịa số", () => {
  const day = { measured: 47.1, forecasts: { "1": null, "2": null, "3": null } } as HistoryDay;
  assert.deepEqual(oneDayAhead(day), { forecast: null, measured: 47.1 });
  assert.deepEqual(oneDayAhead(undefined), { forecast: null, measured: null });
});

test("dưới 14 ngày thì chưa kết luận", () => {
  const live = (days: number, mae: number | null) => {
    const score = (value: number | null) => ({ mae: value }) as ModelScore;
    return { horizons: { "2": { days, models: { ridge: score(mae), persistence: score(12.4) } } } } as Scores["live"];
  };
  assert.equal(accuracyLine(live(0, null)), "Mới có 0 ngày, chưa đủ dữ liệu để kết luận.");
  assert.match(accuracyLine(live(13, 9)), /^Mới có 13 ngày/);
  assert.equal(accuracyLine(live(14, 8.6)), "Trong 14 ngày, dự báo cho ngày mai lệch trung bình 9 µg/m³. Đoán giống hôm qua thì lệch 12.");
});

test("tên mức lạ thì báo lỗi", () => {
  assert.equal(levelByName("Kém").from, 50);
  assert.throws(() => levelByName("Moderate"));
});
