/** Lấy dữ liệu công khai từ FastAPI, chỉ chạy ở máy chủ lúc dựng trang. Dạng dữ liệu: SPEC 05. */

export type ForecastDay = {
  date: string;
  horizon: 1 | 2 | 3 | 4;
  pm25: number;
  lo80: number;
  hi80: number;
  aqi: number;
  level: string;
  may_exceed_50: boolean;
};

/** Trung bình các giờ đã đo trong ngày đang diễn ra. `until`: tính tới mấy giờ (1 đến 24). */
export type MeasuredToday = { date: string; measured: number; hours: number; until: number; aqi: number; level: string };

/** days gồm hôm nay (horizon 1) và ba ngày tới (2, 3, 4). */
export type Latest = {
  issued_on: string;
  created_at: string;
  station: string;
  today: MeasuredToday | null;
  days: ForecastDay[];
};

export type PastForecast = {
  ridge: number | null;
  lo80: number | null;
  hi80: number | null;
  persistence: number | null;
  cams: number | null;
};

export type HorizonKey = "1" | "2" | "3" | "4";

export type HistoryDay = {
  date: string;
  measured: number | null;
  valid_hours: number;
  excluded_hours: number;
  forecasts: Record<HorizonKey, PastForecast | null>;
};

export type ModelScore = {
  mae: number | null;
  bias: number | null;
  over50_hit: number;
  over50_missed: number;
  over50_false: number;
};

export type HorizonScores = {
  days: number;
  models: { ridge: ModelScore; persistence: ModelScore; cams?: ModelScore };
};

export type Scores = {
  live: { from: string | null; horizons: Record<HorizonKey, HorizonScores> };
  backtest: { from: string; to: string; horizons: Record<HorizonKey, HorizonScores> };
  excluded: { reason: string; source: "auto" | "admin"; hours: number }[];
};

/** Mọi trang công khai dùng chung nhãn này, để /revalidate làm mới tất cả một lần. */
export const PUBLIC_TAG = "cong-khai";

/** Lỗi thì ném ra, để Next.js giữ bản trang cũ thay vì dựng một trang trống. */
async function get(path: string): Promise<Response> {
  // Trên Netlify, DATA_URL là nhánh web-data trên GitHub: file tĩnh cùng đường dẫn với API, bỏ qua phần sau dấu ?.
  const response = await fetch(`${process.env.DATA_URL ?? process.env.API_URL}${path}`, {
    cache: "force-cache",
    next: { tags: [PUBLIC_TAG] },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok && response.status !== 404) throw new Error(`API trả ${response.status} ở ${path}`);
  return response;
}

/** null khi chưa từng có dự báo nào. */
export async function getLatest(): Promise<Latest | null> {
  const response = await get("/api/forecast/latest");
  return response.status === 404 ? null : response.json();
}

export async function getHistory(days = 30): Promise<HistoryDay[]> {
  const response = await get(`/api/history?days=${days}`);
  if (!response.ok) throw new Error("API không có /api/history");
  return (await response.json()).days.slice(-days);
}

export async function getScores(): Promise<Scores> {
  const response = await get("/api/scores");
  if (!response.ok) throw new Error("API không có /api/scores");
  return response.json();
}
