/**
 * API giả để dựng giao diện và chạy CI, không cần PostgreSQL. Số liệu bịa, chỉ dùng khi phát triển.
 *   node fake-api.mjs [cổng]            rồi đặt API_URL=http://127.0.0.1:<cổng>
 *   curl "http://127.0.0.1:8001/trang-thai?ten=o-nhiem-nang"   đổi trạng thái lúc đang chạy
 */
import { createServer } from "node:http";

const STATES = ["mac-dinh", "o-nhiem-nang", "ca-ba-ngay-tot", "du-lieu-cu", "thieu-mot-moc", "chua-co-so-do", "chua-co-du-bao", "co-diem", "hong"];
let state = process.env.STATE ?? "mac-dinh";

const LEVELS = [[25, "Tốt"], [50, "Trung bình"], [80, "Kém"], [150, "Xấu"], [250, "Rất xấu"], [Infinity, "Nguy hại"]];
const POINTS = [[0, 0], [25, 50], [50, 100], [80, 150], [150, 200], [250, 300], [350, 400], [500, 500]];
const day = (offset) => new Date(Date.now() + 7 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);
const round = (x) => Math.round(x * 10) / 10;

function aqi(pm) {
  const i = Math.max(1, POINTS.findIndex(([x]) => pm <= x));
  const [[x0, y0], [x1, y1]] = [POINTS[i - 1], POINTS[i]];
  return Math.round(y0 + ((pm - x0) * (y1 - y0)) / (x1 - x0));
}

function latest() {
  const values = { "o-nhiem-nang": [128, 162, 96, 74], "ca-ba-ngay-tot": [12, 18, 21, 16] }[state] ?? [38.7, 21.6, 43.9, 53.2];
  const start = state === "du-lieu-cu" ? -1 : 0;
  const days = values.map((pm25, i) => ({
    date: day(start + i), horizon: i + 1, pm25, lo80: round(pm25 * 0.7), hi80: round(pm25 * 1.5), aqi: aqi(pm25),
    level: LEVELS.find(([top]) => pm25 <= top)[1], may_exceed_50: aqi(pm25 * 1.5) > 100,
  }));
  const now = round(values[0] * 1.1);
  return {
    today: state === "chua-co-so-do" || start ? null
      : { date: day(0), measured: now, hours: 14, until: 14, aqi: aqi(now), level: LEVELS.find(([top]) => now <= top)[1] },
    issued_on: day(start), created_at: `${day(start - 1)}T23:21:04Z`, station: "Công viên Nhân Chính - Khuất Duy Tiến",
    days: state === "thieu-mot-moc" ? days.filter((d) => d.horizon !== 2) : days,
  };
}

function history(count) {
  const live = state === "co-diem" ? 20 : 3;
  return {
    days: Array.from({ length: count }, (_, i) => {
      const ago = count - i;
      const value = round(38 + 26 * Math.sin(ago / 2.3) + 9 * Math.cos(ago * 1.7));
      const silent = ago === 17 || ago === 18 || (state === "du-lieu-cu" && ago === 1);
      const past = (h) => ({
        ridge: round(value + 6 * Math.sin(ago + h)), lo80: round(value * 0.7), hi80: round(value * 1.5),
        persistence: round(value + 12 * Math.cos(ago)), cams: round(value * 0.8),
      });
      return {
        date: day(-ago), measured: silent ? null : value, valid_hours: silent ? 9 : 24, excluded_hours: 0,
        forecasts: Object.fromEntries([1, 2, 3, 4].map((h) => [h, ago <= live ? past(h) : null])),
      };
    }),
  };
}

function scores() {
  const model = (mae, hit) => ({ mae, bias: mae && -0.4, over50_hit: hit, over50_missed: 28 - hit, over50_false: 6 });
  const block = (days, cams) => Object.fromEntries([[6.6, 8.1], [7.8, 11], [8.3, 12.5], [9.2, 12.8]].map(([ridge, naive], i) => [
    i + 1, { days, models: { ridge: model(days ? ridge : null, 12), persistence: model(days ? naive : null, 17), ...(cams && { cams: model(days ? 14.2 : null, 9) }) } },
  ]));
  const live = state === "co-diem" ? 20 : 0;
  return {
    live: { from: live ? day(-live) : null, horizons: block(live, true) },
    backtest: { from: "2026-03-01", to: "2026-12-24", horizons: block(290, false) },
    excluded: live ? [{ reason: "Số đo đứng yên", source: "auto", hours: 7 }] : [],
  };
}

createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (status, body) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  if (url.pathname === "/trang-thai") {
    const name = url.searchParams.get("ten");
    if (!STATES.includes(name)) return send(422, { detail: STATES });
    state = name;
    return send(200, { state });
  }
  if (state === "hong") return send(500, { detail: "Lỗi máy chủ" });
  if (url.pathname === "/api/forecast/latest") return state === "chua-co-du-bao" ? send(404, { detail: "Chưa có dự báo" }) : send(200, latest());
  if (url.pathname === "/api/history") return send(200, history(Number(url.searchParams.get("days") ?? 30)));
  if (url.pathname === "/api/scores") return send(200, scores());
  if (url.pathname === "/api/export.csv") { // API thật từ chối tham số lạ, nên ở đây cũng vậy
    const ok = [...url.searchParams.keys()].sort().join() === "from,kind,to";
    return ok ? response.writeHead(200, { "Content-Type": "text/csv" }).end("hour,pm25\n") : send(422, { detail: "Tham số không hợp lệ" });
  }
  send(404, { detail: "Không tìm thấy" });
}).listen(Number(process.argv[2] ?? 8001), "127.0.0.1");
