/** Phần tính toán và câu chữ, không phụ thuộc React, để thử được bằng `npm test`. */

import type { HistoryDay, Scores } from "./api.ts";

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

/** Thang chung cho cả ba ngày: 100, hoặc 250 khi có cận trên vượt 100, hoặc 500. */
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
