import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryDay, Latest, ModelScore, Scores } from "./api.ts";
import { accuracyLine, addDays, dayName, hanoiDate, homeView, issuedAt, levelByName, decimal, missingDays, oneDayAhead, scaleMax, yesterdayLine } from "./forecast.ts";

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
  const day = { measured: 47.1, forecasts: { "1": null, "2": null, "3": null, "4": null } } as HistoryDay;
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

const latest = {
  issued_on: "2026-12-24",
  today: { date: "2026-12-24", measured: 18.5, hours: 9, until: 9, aqi: 37, level: "Tốt" },
  days: [1, 2, 3, 4].map((horizon) => ({ horizon, date: addDays("2026-12-24", horizon - 1), pm25: horizon * 10 })),
} as Latest;
const past = (valid_hours: number, measured: number | null, ridge?: number) =>
  [{ date: "2026-12-24", valid_hours, measured, forecasts: { "2": ridge ? { ridge } : null } }] as unknown as HistoryDay[];

test("đúng ngày phát hành: hôm nay kèm số đo và ba ngày tới, không có thông báo", () => {
  const view = homeView(latest, [], "2026-12-24T06:30");
  assert.deepEqual(view.slots.map((s) => s.name), ["Hôm nay", "Ngày mai", "Thứ bảy", "Chủ nhật"]);
  assert.equal(view.measured?.measured, 18.5);
  assert.equal(view.notice, null);
});

test("bản hôm qua: lấy dự báo cho hôm nay, bỏ ngày đã qua", () => {
  const view = homeView(latest, past(24, 40), "2026-12-25T10:00");
  assert.deepEqual(view.slots.map((s) => [s.name, s.day?.pm25]), [["Hôm nay", 20], ["Ngày mai", 30], ["Chủ nhật", 40]]);
  assert.equal(view.measured, null, "số đo của hôm qua không được gọi là hôm nay");
  assert.equal(view.notice, "Hôm nay chưa có dự báo mới. Đang dùng bản phát hành ngày 24/12.");
  assert.match(homeView(latest, past(9, null), "2026-12-25T10:00").notice!, /chỉ đo được 9 trên 24 giờ/);
  assert.match(homeView(latest, past(9, null), "2026-12-25T00:01").notice!, /^Dự báo mới thường có sau 06:17/);
});

test("hết ngày được dự báo thì không còn gì để hiện; đồng hồ chậm thì theo ngày phát hành", () => {
  assert.equal(homeView(latest, [], "2026-12-27T10:00").slots.length, 1);
  assert.deepEqual(homeView(latest, [], "2026-12-28T10:00").slots, []);
  assert.equal(homeView(latest, [], "2026-12-20T10:00").slots[0].name, "Hôm nay");
});

test("thiếu một mốc thì ô đó trống, không dồn ngày", () => {
  const gap = { ...latest, days: latest.days.filter((d) => d.horizon !== 2) };
  assert.deepEqual(homeView(gap, [], "2026-12-24T07:00").slots.map((s) => s.day?.pm25 ?? null), [10, null, 30, 40]);
});

test("câu về hôm qua", () => {
  assert.equal(yesterdayLine(past(24, 47.2, 52), "2026-12-25"), "Hôm qua: báo trước một ngày là 52, đo được 47 µg/m³.");
  assert.equal(yesterdayLine(past(24, 47.2), "2026-12-25"), "Hôm qua đo được 47 µg/m³.");
  assert.equal(yesterdayLine(past(9, null, 52), "2026-12-25"), "Hôm qua trạm không có đủ số đo.");
  assert.equal(yesterdayLine([], "2026-12-25"), null);
});

test("ngày chưa nạp số đo vẫn có chỗ trên biểu đồ", () => {
  assert.deepEqual(missingDays(past(24, 40), "2026-12-25"), []);
  assert.deepEqual(missingDays(past(24, 40), "2026-12-27"), ["2026-12-25", "2026-12-26"]);
  assert.deepEqual(missingDays([], "2026-12-27"), []);
  assert.deepEqual(missingDays(past(24, 40), undefined), []);
});

test("số lẻ viết kiểu Việt Nam", () => {
  assert.deepEqual([6.6, 11, 12.48, null].map(decimal), ["6,6", "11", "12,5", "—"]);
});
