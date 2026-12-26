/** Phần tính toán và câu chữ, không phụ thuộc React, để thử được bằng `npm test`. */

import type { ForecastDay, HistoryDay, Latest, MeasuredToday, Scores } from "./api.ts";

/** Tên, màu, ngưỡng µg/m³ và câu sức khỏe theo SPEC 04. Không dùng màu này làm màu chữ. */
export const LEVELS = [
  { name: "Tốt", color: "#00e400", from: 0, health: "Không ảnh hưởng tới sức khỏe." },
  { name: "Trung bình", color: "#ffff00", from: 25, health: "Chấp nhận được. Người nhạy cảm có thể chịu tác động nhất định." },
  { name: "Kém", color: "#ff7e00", from: 50, health: "Người nhạy cảm có thể gặp vấn đề sức khỏe. Người bình thường ít ảnh hưởng." },
  { name: "Xấu", color: "#ff0000", from: 80, health: "Người bình thường bắt đầu bị ảnh hưởng. Người nhạy cảm có thể bị nặng hơn." },
  { name: "Rất xấu", color: "#8f3f97", from: 150, health: "Mọi người bị ảnh hưởng sức khỏe nghiêm trọng hơn." },
  { name: "Nguy hại", color: "#7e0023", from: 250, health: "Toàn bộ dân số bị ảnh hưởng sức khỏe nghiêm trọng." },
] as const;

export function levelByName(name: string) {
  const level = LEVELS.find((l) => l.name === name);
  if (!level) throw new Error(`Mức lạ: ${name}`);
  return level;
}

/** Ngày ở Hà Nội dạng YYYY-MM-DD, không phụ thuộc múi giờ của máy người xem. */
export function hanoiDate(now: Date): string {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 25/12 */
export function shortDate(date: string): string {
  return `${date.slice(8)}/${date.slice(5, 7)}`;
}

/** "25/12/2026" */
export function fullDate(date: string): string {
  return `${shortDate(date)}/${date.slice(0, 4)}`;
}

/** Tối đa một số lẻ, dấu phẩy kiểu Việt Nam: 6,6 */
export function decimal(value: number | null): string {
  return value === null ? "—" : String(Math.round(value * 10) / 10).replace(".", ",");
}

const WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

/** "Hôm nay", "Ngày mai", hoặc tên thứ. Ngày đã qua không bao giờ được gọi là hôm nay. */
export function dayName(date: string, today: string): string {
  if (date === today) return "Hôm nay";
  if (date === addDays(today, 1)) return "Ngày mai";
  return WEEKDAYS[new Date(date).getUTCDay()];
}

/** Giờ phát hành theo giờ Hà Nội: "06:21 ngày 25/12/2026". */
export function issuedAt(createdAt: string): string {
  const local = new Date(Date.parse(createdAt) + 7 * 3600_000).toISOString();
  return `${local.slice(11, 16)} ngày ${shortDate(local.slice(0, 10))}/${local.slice(0, 4)}`;
}

/** Thang chung cho mọi ngày: 100, hoặc 250 khi có cận trên vượt 100, hoặc 500. */
export function scaleMax(values: number[]): 100 | 250 | 500 {
  const top = Math.max(0, ...values);
  return top <= 100 ? 100 : top <= 250 ? 250 : 500;
}

/** Dự báo báo trước một ngày cho ngày đó (mốc 2), kèm số đo; null khi thiếu. */
export function oneDayAhead(day: HistoryDay | undefined) {
  return { forecast: day?.forecasts["2"]?.ridge ?? null, measured: day?.measured ?? null };
}

export const MIN_LIVE_DAYS = 14;

/** Một câu về độ chính xác khi chạy thật, cho dự báo ngày mai. Dưới 14 ngày thì không kết luận. */
export function accuracyLine(live: Scores["live"]): string {
  const { days, models } = live.horizons["2"];
  if (days < MIN_LIVE_DAYS || models.ridge.mae === null || models.persistence.mae === null) {
    return `Mới có ${days} ngày, chưa đủ dữ liệu để kết luận.`;
  }
  const [ours, naive] = [models.ridge.mae, models.persistence.mae].map(Math.round);
  return `Trong ${days} ngày, dự báo cho ngày mai lệch trung bình ${ours} µg/m³. Đoán giống hôm qua thì lệch ${naive}.`;
}

export type Slot = { date: string; name: string; day: ForecastDay | null };
export type HomeView = { today: string; measured: MeasuredToday | null; slots: Slot[]; notice: string | null };

/** Giờ Hà Nội dạng "2026-12-25T06:17", đổi mỗi phút một lần. */
export function hanoiMinute(now: Date): string {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 16);
}

/**
 * Chọn những ngày sẽ hiện, theo giờ của người xem chứ không theo giờ dựng trang (FR17).
 * Bản phát hành hôm qua vẫn có dự báo cho hôm nay, nên hiện nó thay vì lặp lại ngày đã qua.
 * slots[0] là hôm nay, phần còn lại là những ngày tới (đủ ba khi bản mới phát hành hôm nay);
 * slots rỗng khi bản gần nhất không còn ngày nào dùng được. measured là số đo của hôm nay, null khi chưa có.
 */
export function homeView(latest: Latest, history: HistoryDay[], minute: string): HomeView {
  const clock = minute.slice(0, 10);
  const today = clock < latest.issued_on ? latest.issued_on : clock; // đồng hồ của người xem chạy chậm
  const measured = latest.today?.date === today ? latest.today : null; // trang dựng từ hôm qua thì số đo đó đã cũ
  const slots = [0, 1, 2, 3]
    .map((i) => addDays(latest.issued_on, i))
    .filter((date) => date >= today)
    .map((date) => ({ date, name: dayName(date, today), day: latest.days.find((d) => d.date === date) ?? null }));
  if (today === latest.issued_on) return { today, measured, slots, notice: null };

  const issued = `ngày ${shortDate(latest.issued_on)}`;
  if (slots.length === 0) {
    return { today, measured, slots, notice: `Bản dự báo gần nhất phát hành ${issued} nên không còn dùng được cho hôm nay.` };
  }
  const using = `Đang dùng bản phát hành ${issued}.`;
  // Lịch chạy 06:17 nhưng GitHub có thể trễ vài giờ, nên buổi sáng sớm chưa coi là có sự cố.
  if (minute.slice(11) < "09:00") return { today, measured, slots, notice: `Dự báo mới thường có sau 06:17 sáng. ${using}` };
  const hours = history.find((d) => d.date === addDays(today, -1))?.valid_hours;
  const reason = hours !== undefined && hours < 18 ? ` vì hôm qua trạm chỉ đo được ${hours} trên 24 giờ` : "";
  return { today, measured, slots, notice: `Hôm nay chưa có dự báo mới${reason}. ${using}` };
}

/** Những ngày nằm giữa số đo cuối cùng và ngày đầu tiên được dự báo, để trục ngày của biểu đồ không bị nhảy. */
export function missingDays(history: HistoryDay[], firstSlot: string | undefined): string[] {
  const days: string[] = [];
  const last = history.at(-1)?.date;
  if (!last || !firstSlot) return days;
  for (let date = addDays(last, 1); date < firstSlot; date = addDays(date, 1)) days.push(date);
  return days;
}

/** Một câu về hôm qua; null khi trang chưa có dữ liệu của hôm qua. */
export function yesterdayLine(history: HistoryDay[], today: string): string | null {
  const day = history.find((d) => d.date === addDays(today, -1));
  if (!day) return null;
  const { forecast, measured } = oneDayAhead(day);
  if (measured === null) return "Hôm qua trạm không có đủ số đo.";
  if (forecast === null) return `Hôm qua đo được ${Math.round(measured)} µg/m³.`;
  return `Hôm qua: báo trước một ngày là ${Math.round(forecast)}, đo được ${Math.round(measured)} µg/m³.`;
}
