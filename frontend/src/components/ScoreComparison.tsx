import type { HorizonKey, HorizonScores, Scores } from "@/lib/api";
import { MIN_LIVE_DAYS, accuracyLine, decimal, fullDate } from "@/lib/forecast";

const HORIZONS: { key: HorizonKey; label: string }[] = [
  { key: "1", label: "Hôm nay" },
  { key: "2", label: "Ngày mai" },
  { key: "3", label: "Ngày kia" },
  { key: "4", label: "3 ngày nữa" },
];

function supportsMissedWarning(horizons: Record<HorizonKey, HorizonScores>): boolean {
  let ridgeMaeSum = 0;
  let persistMaeSum = 0;
  let maeCount = 0;
  let ridgeMissed = 0;
  let persistMissed = 0;

  for (const { key } of HORIZONS) {
    const h = horizons[key];
    const r = h.models.ridge;
    const p = h.models.persistence;
    if (r.mae !== null && p.mae !== null) {
      ridgeMaeSum += r.mae;
      persistMaeSum += p.mae;
      maeCount += 1;
    }
    ridgeMissed += r.over50_missed;
    persistMissed += p.over50_missed;
  }

  return maeCount > 0 && ridgeMaeSum < persistMaeSum && ridgeMissed > persistMissed;
}

type MaeBlockProps = {
  title: string;
  subtitle: string;
  horizons: Record<HorizonKey, HorizonScores>;
  includeCams: boolean;
  showMaeNote: boolean;
  accent?: boolean;
};

function MaeBlock({
  title,
  subtitle,
  horizons,
  includeCams,
  showMaeNote,
  accent = false,
}: MaeBlockProps) {
  const allMaes: number[] = [];
  for (const { key } of HORIZONS) {
    const m = horizons[key].models;
    if (m.ridge.mae !== null) allMaes.push(m.ridge.mae);
    if (m.persistence.mae !== null) allMaes.push(m.persistence.mae);
    if (includeCams && m.cams?.mae !== null && m.cams?.mae !== undefined) {
      allMaes.push(m.cams.mae);
    }
  }
  const barMax = Math.max(10, Math.ceil((Math.max(0, ...allMaes) * 1.12) / 5) * 5);

  const hasCams =
    includeCams &&
    HORIZONS.some(({ key }) => {
      const c = horizons[key].models.cams;
      return c !== undefined && c.mae !== null;
    });

  return (
    <section
      className={`border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6 ${
        accent ? "border-t-[3px] border-t-accent" : ""
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="m-0 text-lg font-bold text-ink">{title}</h2>
        <span className="tnum text-sm text-ink-3">{subtitle}</span>
      </div>

      {showMaeNote && (
        <p className="mt-1.5 mb-0 text-base text-ink-2">
          MAE là sai số trung bình: dự báo lệch số đo bao nhiêu µg/m³, càng nhỏ càng tốt.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-mark bg-accent" />
          Mô hình của trang
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-mark bg-series-alt" />
          Đoán giống hôm qua
        </span>
        {hasCams && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-mark bg-series-cams" />
            CAMS
          </span>
        )}
        <span className="tnum text-ink-3 md:ml-auto">Cùng thang 0–{barMax} µg/m³</span>
      </div>

      <div className="mt-3 flex flex-col divide-y divide-line">
        {HORIZONS.map(({ key, label }) => {
          const h = horizons[key];
          const bars: { name: string; value: number | null; barClass: string }[] = [
            { name: "Mô hình của trang", value: h.models.ridge.mae, barClass: "bg-accent" },
            { name: "Đoán giống hôm qua", value: h.models.persistence.mae, barClass: "bg-series-alt" },
          ];
          if (hasCams) {
            bars.push({
              name: "CAMS",
              value: h.models.cams?.mae ?? null,
              barClass: "bg-series-cams",
            });
          }

          return (
            <div
              key={key}
              className="tnum grid grid-cols-1 gap-2 py-3 first:pt-1 last:pb-0 md:grid-cols-[150px_minmax(0,1fr)] md:items-center md:gap-5"
            >
              <div>
                <div className="text-base font-bold text-ink">{label}</div>
                <div className="text-sm text-ink-3">{h.days} ngày</div>
              </div>

              <div className="flex flex-col gap-2.5 sm:gap-2">
                {bars.map((b) => {
                  const pct =
                    b.value !== null ? Math.max(2, Math.min(100, (b.value / barMax) * 100)) : 0;
                  return (
                    <div
                      key={b.name}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 sm:grid-cols-[164px_minmax(0,1fr)_78px]"
                    >
                      <span className="text-sm text-ink-2">{b.name}</span>
                      <span className="text-right text-sm font-semibold text-ink whitespace-nowrap sm:order-3">
                        {b.value !== null ? `${decimal(b.value)} µg/m³` : "—"}
                      </span>
                      <div
                        aria-hidden="true"
                        className="col-span-2 h-3.5 w-full rounded-track border border-line bg-track sm:order-2 sm:col-span-1"
                      >
                        {b.value !== null && (
                          <div
                            className={`h-full rounded-[3px] ${b.barClass}`}
                            style={{ width: `${pct.toFixed(1)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

type PollutedTableProps = {
  caption: string;
  captionId: string;
  horizons: Record<HorizonKey, HorizonScores>;
  includeCams: boolean;
};

function PollutedTable({ caption, captionId, horizons, includeCams }: PollutedTableProps) {
  const hasCams =
    includeCams &&
    HORIZONS.some(({ key }) => horizons[key].models.cams !== undefined);

  const rows: {
    key: string;
    horizon: string;
    model: string;
    total: number;
    hit: number;
    missed: number;
    falseAlarm: number;
    isFirstOfGroup: boolean;
  }[] = [];

  for (const { key, label } of HORIZONS) {
    const m = horizons[key].models;
    const list: { id: string; name: string; score: HorizonScores["models"]["ridge"] }[] = [
      { id: "ridge", name: "Mô hình của trang", score: m.ridge },
      { id: "persistence", name: "Đoán giống hôm qua", score: m.persistence },
    ];
    if (hasCams && m.cams) {
      list.push({ id: "cams", name: "CAMS", score: m.cams });
    }
    list.forEach((item, idx) => {
      rows.push({
        key: `${key}-${item.id}`,
        horizon: label,
        model: item.name,
        total: item.score.over50_hit + item.score.over50_missed,
        hit: item.score.over50_hit,
        missed: item.score.over50_missed,
        falseAlarm: item.score.over50_false,
        isFirstOfGroup: idx === 0,
      });
    });
  }

  return (
    <>
      {supportsMissedWarning(horizons) && (
        <p className="mt-0 mb-2.5 text-base font-semibold text-ink">
          Mô hình lệch ít hơn, nhưng bỏ sót nhiều ngày ô nhiễm hơn.
        </p>
      )}
      {/* Bố cục xếp dọc trên điện thoại 360px để thấy đủ mọi con số mà không phải cuộn ngang */}
      <div className="tnum flex flex-col divide-y divide-line md:hidden">
        {HORIZONS.map(({ key, label }) => {
          const groupRows = rows.filter((r) => r.horizon === label);
          const total = groupRows[0]?.total ?? 0;
          return (
            <div key={key} className="py-3 first:pt-1 last:pb-0">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-ink">{label}</span>
                <span className="text-sm text-ink-3">{total} ngày PM2.5 &gt; 50</span>
              </div>
              <div className="flex flex-col gap-2">
                {groupRows.map((r) => (
                  <div
                    key={r.key}
                    className="rounded-control border border-line bg-panel-2 px-3 py-2 text-sm"
                  >
                    <div className="font-semibold text-ink">{r.model}</div>
                    <div className="mt-0.5 text-ink-2">
                      Bắt được <strong className="text-ink">{r.hit}/{r.total}</strong> · Bỏ sót{" "}
                      <strong className="text-ink">{r.missed}</strong> · Báo thừa {r.falseAlarm}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bảng đầy đủ 6 cột trên máy tính bảng và máy tính */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="hidden overflow-x-auto md:block"
      >
        <table className="tnum w-full border-collapse text-[0.9375rem]">
          <caption id={captionId} className="sr-only">
            {caption}
          </caption>
          <thead>
            <tr className="border-b border-line-strong text-left text-ink">
              <th scope="col" className="py-2 pr-4 font-bold whitespace-nowrap">Mốc ngày</th>
              <th scope="col" className="py-2 pr-4 font-bold whitespace-nowrap">Mô hình</th>
              <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Tổng ngày &gt; 50</th>
              <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Bắt được</th>
              <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Bỏ sót</th>
              <th scope="col" className="py-2 text-right font-bold whitespace-nowrap">Báo thừa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.key}
                className={`text-ink-2 ${r.isFirstOfGroup ? "" : "border-b border-line last:border-b-0"}`}
              >
                <td className="py-2 pr-4 font-semibold text-ink whitespace-nowrap">
                  {r.isFirstOfGroup ? r.horizon : ""}
                </td>
                <td className="py-2 pr-4 whitespace-nowrap">{r.model}</td>
                <td className="py-2 pr-4 text-right whitespace-nowrap">{r.total}</td>
                <td className="py-2 pr-4 text-right font-semibold text-ink whitespace-nowrap">
                  {r.hit}
                </td>
                <td className="py-2 pr-4 text-right whitespace-nowrap">{r.missed}</td>
                <td className="py-2 text-right whitespace-nowrap">{r.falseAlarm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export type ScoreComparisonProps = {
  scores: Scores;
};

export function ScoreComparison({ scores }: ScoreComparisonProps) {
  const liveDays = scores.live.horizons["2"].days;
  const hasLive = liveDays >= MIN_LIVE_DAYS && scores.live.from !== null;

  const backtestSub = `${fullDate(scores.backtest.from)} – ${fullDate(scores.backtest.to)} · ${scores.backtest.horizons["1"].days} ngày`;
  const liveSub =
    scores.live.from !== null
      ? `Từ ${fullDate(scores.live.from)} · ${liveDays} ngày`
      : `${liveDays} ngày`;

  const liveBlock = hasLive ? (
    <MaeBlock
      title="Chạy thật"
      subtitle={liveSub}
      horizons={scores.live.horizons}
      includeCams
      showMaeNote
      accent
    />
  ) : (
    <section className="border border-line bg-panel px-3.5 py-4 md:px-6 md:py-5 xl:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="m-0 text-lg font-bold text-ink">Chạy thật</h2>
        <span className="tnum text-sm text-ink-3">{liveDays} ngày</span>
      </div>
      <p className="mt-1.5 mb-0 text-base text-ink-2">{accuracyLine(scores.live)}</p>
    </section>
  );

  const backtestBlock = (
    <MaeBlock
      title="Thử trên dữ liệu quá khứ"
      subtitle={backtestSub}
      horizons={scores.backtest.horizons}
      includeCams={false}
      showMaeNote={!hasLive}
      accent={!hasLive}
    />
  );

  return (
    <>
      {hasLive ? (
        <>
          {liveBlock}
          {backtestBlock}
        </>
      ) : (
        <>
          {backtestBlock}
          {liveBlock}
        </>
      )}

      {/* 3. Những ngày PM2.5 trên 50 */}
      <section
        aria-labelledby="over50-title"
        className="border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
      >
        <h2 id="over50-title" className="m-0 text-lg font-bold text-ink">
          Những ngày PM2.5 trên 50
        </h2>

        <p className="mt-1.5 mb-0 text-sm text-ink-3">
          Ngưỡng 50 µg/m³ là ranh giới bắt đầu mức Kém. Bảng đếm số ngày ô nhiễm bắt được, bỏ sót và
          báo thừa theo từng mô hình.
        </p>

        {hasLive ? (
          <div className="mt-4 flex flex-col gap-5">
            <div>
              <h3 className="m-0 mb-2 text-base font-bold text-ink">
                Chạy thật ({liveSub})
              </h3>
              <PollutedTable
                caption="Bắt ngày PM2.5 trên 50 khi chạy thật"
                captionId="over50-live-caption"
                horizons={scores.live.horizons}
                includeCams
              />
            </div>
            <div className="border-t border-line pt-4">
              <h3 className="m-0 mb-2 text-base font-bold text-ink">
                Thử trên dữ liệu quá khứ ({backtestSub})
              </h3>
              <PollutedTable
                caption="Bắt ngày PM2.5 trên 50 khi thử trên dữ liệu quá khứ"
                captionId="over50-bt-caption"
                horizons={scores.backtest.horizons}
                includeCams={false}
              />
            </div>
          </div>
        ) : (
          <div className="mt-3">
            <p className="m-0 mb-2 text-sm text-ink-3">
              Thử trên dữ liệu quá khứ ({backtestSub})
            </p>
            <PollutedTable
              caption="Bắt ngày PM2.5 trên 50 khi thử trên dữ liệu quá khứ"
              captionId="over50-bt-caption"
              horizons={scores.backtest.horizons}
              includeCams={false}
            />
          </div>
        )}
      </section>
    </>
  );
}
