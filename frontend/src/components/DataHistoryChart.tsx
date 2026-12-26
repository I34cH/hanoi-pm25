"use client";

import { useId, useState } from "react";
import type { HistoryDay, HorizonKey } from "@/lib/api";
import { shortDate } from "@/lib/forecast";
import { TimeSeriesPlot } from "@/components/TimeSeriesPlot";
import type { ChartPoint } from "@/components/TimeSeriesPlot";

type PeriodDays = 14 | 30 | 90;

const HORIZON_OPTIONS: { value: HorizonKey; label: string }[] = [
  { value: "1", label: "Hôm nay" },
  { value: "2", label: "Ngày mai" },
  { value: "3", label: "Ngày kia" },
  { value: "4", label: "3 ngày nữa" },
];

const PERIOD_OPTIONS: { value: PeriodDays; label: string }[] = [
  { value: 14, label: "14 ngày" },
  { value: 30, label: "30 ngày" },
  { value: 90, label: "90 ngày" },
];

const DEFAULT_READOUT = "Chọn một ngày trên biểu đồ để xem số.";

export type DataHistoryChartProps = {
  history: HistoryDay[];
};

export function DataHistoryChart({ history }: DataHistoryChartProps) {
  const idPrefix = useId();
  const [horizon, setHorizon] = useState<HorizonKey>("2");
  const [period, setPeriod] = useState<PeriodDays>(30);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const slice = history.slice(-period);
  const horizonLabel =
    HORIZON_OPTIONS.find((o) => o.value === horizon)?.label ?? "Ngày mai";

  const pts: ChartPoint[] = slice.map((h) => ({
    kind: "measured",
    date: h.date,
    short: shortDate(h.date),
    measured: h.measured,
    pastForecast: h.forecasts[horizon]?.ridge ?? null,
    validHours: h.valid_hours,
  }));

  const hasAnyForecast = pts.some(
    (p) => p.kind === "measured" && p.pastForecast !== null,
  );

  const safeIdx =
    selectedIdx !== null && selectedIdx < pts.length ? selectedIdx : null;

  let readout = DEFAULT_READOUT;
  if (safeIdx !== null) {
    const h = slice[safeIdx];
    const pf = h.forecasts[horizon];
    const measTxt =
      h.measured === null
        ? `Không có số đo (${h.valid_hours}/24 giờ)`
        : `Số đo thật ${Math.round(h.measured)} µg/m³`;
    const fcTxt =
      pf?.ridge !== null && pf?.ridge !== undefined
        ? ` · Dự báo (${horizonLabel}): ${Math.round(pf.ridge)} µg/m³`
        : " · Không có dự báo";
    readout = `${shortDate(h.date)}: ${measTxt}${fcTxt}.`;
  }

  function handleHorizonChange(next: HorizonKey) {
    setHorizon(next);
    setSelectedIdx(null);
  }

  function handlePeriodChange(next: PeriodDays) {
    setPeriod(next);
    setSelectedIdx(null);
  }

  const tableRows = slice.slice().reverse().map((h) => {
    const pf = h.forecasts[horizon];
    return {
      date: h.date,
      measured: h.measured === null ? "Không có số đo" : String(Math.round(h.measured)),
      ridge:
        pf?.ridge !== null && pf?.ridge !== undefined
          ? String(Math.round(pf.ridge))
          : "—",
      persistence:
        pf?.persistence !== null && pf?.persistence !== undefined
          ? String(Math.round(pf.persistence))
          : "—",
      cams:
        pf?.cams !== null && pf?.cams !== undefined
          ? String(Math.round(pf.cams))
          : "—",
    };
  });

  return (
    <section
      aria-labelledby="data-chart-title"
      className="border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="data-chart-title" className="m-0 text-lg font-bold text-ink">
          Đối chiếu số đo và dự báo theo ngày
        </h2>

        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-[2.5px] w-4 bg-ink" />
            Số đo thật
          </span>
          {hasAnyForecast && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full border-2 border-accent bg-panel"
              />
              Dự báo ({horizonLabel})
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-0 w-4 border-t-2 border-dashed border-threshold"
            />
            Mức Kém từ 50
          </span>
        </div>
      </div>

      {/* Real radio groups for horizon and period */}
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-3">
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1.5 text-sm font-semibold text-ink-3">Mốc dự báo</legend>
          <div className="inline-flex flex-wrap gap-1.5">
            {HORIZON_OPTIONS.map((opt) => {
              const checked = horizon === opt.value;
              const inputId = `${idPrefix}-h-${opt.value}`;
              return (
                <label
                  key={opt.value}
                  htmlFor={inputId}
                  className={`inline-flex min-h-11 cursor-pointer items-center rounded-control border px-3 text-[0.9375rem] font-semibold has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                    checked
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-line-strong bg-panel text-ink-2 hover:bg-panel-2"
                  }`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name="horizon"
                    value={opt.value}
                    checked={checked}
                    onChange={() => handleHorizonChange(opt.value)}
                    className="sr-only"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1.5 text-sm font-semibold text-ink-3">Khoảng thời gian</legend>
          <div className="inline-flex flex-wrap gap-1.5">
            {PERIOD_OPTIONS.map((opt) => {
              const checked = period === opt.value;
              const inputId = `${idPrefix}-p-${opt.value}`;
              return (
                <label
                  key={opt.value}
                  htmlFor={inputId}
                  className={`inline-flex min-h-11 cursor-pointer items-center rounded-control border px-3 text-[0.9375rem] font-semibold has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                    checked
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-line-strong bg-panel text-ink-2 hover:bg-panel-2"
                  }`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name="period"
                    value={opt.value}
                    checked={checked}
                    onChange={() => handlePeriodChange(opt.value)}
                    className="sr-only"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      {!hasAnyForecast && (
        <p className="mb-2.5 text-sm text-ink-3">
          Chưa có dự báo nào trong {period} ngày này. Biểu đồ chỉ hiện số đo thật.
        </p>
      )}

      <div
        aria-live="polite"
        className="tnum mb-3 flex min-h-12 items-center border border-line bg-panel-2 px-3 py-2 text-[0.9375rem] text-ink md:min-h-10"
      >
        {readout}
      </div>

      <div className="md:hidden">
        <TimeSeriesPlot
          pts={pts}
          splitIdx={pts.length}
          hasForecast={false}
          width={308}
          height={236}
          isPhone
          selectedIdx={safeIdx}
          onSelect={setSelectedIdx}
        />
      </div>

      <div className="hidden md:block xl:hidden">
        <TimeSeriesPlot
          pts={pts}
          splitIdx={pts.length}
          hasForecast={false}
          width={680}
          height={264}
          isPhone={false}
          selectedIdx={safeIdx}
          onSelect={setSelectedIdx}
        />
      </div>

      <div className="hidden xl:block">
        <TimeSeriesPlot
          pts={pts}
          splitIdx={pts.length}
          hasForecast={false}
          width={1140}
          height={296}
          isPhone={false}
          selectedIdx={safeIdx}
          onSelect={setSelectedIdx}
        />
      </div>

      <details className="group mt-3 border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[0.9375rem] font-semibold text-link hover:text-link-hover [&::-webkit-details-marker]:hidden">
          <span>Xem bảng số liệu</span>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="disclosure-chevron h-[18px] w-[18px] shrink-0 group-open:rotate-180"
          >
            <polyline points="5 8 10 13 15 8" />
          </svg>
        </summary>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="data-table-caption"
          className="mt-2 overflow-x-auto"
        >
          <table className="tnum w-full border-collapse text-[0.9375rem]">
            <caption id="data-table-caption" className="sr-only">
              Số đo và dự báo mốc {horizonLabel} trong {period} ngày qua, đơn vị µg/m³
            </caption>
            <thead>
              <tr className="border-b border-line-strong text-left text-ink">
                <th scope="col" className="py-2 pr-4 font-bold whitespace-nowrap">Ngày</th>
                <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Số đo thật</th>
                <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Mô hình của trang</th>
                <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Đoán giống hôm qua</th>
                <th scope="col" className="py-2 text-right font-bold whitespace-nowrap">CAMS</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.date} className="border-b border-line text-ink-2">
                  <td className="py-2 pr-4 whitespace-nowrap">{shortDate(r.date)}</td>
                  <td className="py-2 pr-4 text-right whitespace-nowrap">{r.measured}</td>
                  <td className="py-2 pr-4 text-right whitespace-nowrap">{r.ridge}</td>
                  <td className="py-2 pr-4 text-right whitespace-nowrap">{r.persistence}</td>
                  <td className="py-2 text-right whitespace-nowrap">{r.cams}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
