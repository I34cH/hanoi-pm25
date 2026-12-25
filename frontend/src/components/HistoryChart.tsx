"use client";

import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { HistoryDay } from "@/lib/api";
import type { Slot } from "@/lib/forecast";
import { missingDays, oneDayAhead, shortDate } from "@/lib/forecast";

export type HistoryChartProps = {
  history: HistoryDay[];
  slots: Slot[];
  yesterdayText: string | null;
};

type ChartPoint =
  | {
      kind: "measured";
      date: string;
      short: string;
      measured: number | null;
      pastForecast: number | null;
      validHours: number | null; // null: trang chưa nạp ngày này
    }
  | {
      kind: "forecast";
      date: string;
      short: string;
      dayName: string;
      missing: boolean;
      pm25: number | null;
      lo80: number | null;
      hi80: number | null;
      aqi: number | null;
      level: string | null;
      mayExceed50: boolean;
    };

const DEFAULT_READOUT = "Chọn một ngày trên biểu đồ để xem số.";

function buildPoints(history: HistoryDay[], slots: Slot[], daysCount: number): ChartPoint[] {
  const measuredPts: ChartPoint[] = history.slice(-daysCount).map((h) => {
    const { forecast, measured } = oneDayAhead(h);
    return {
      kind: "measured",
      date: h.date,
      short: shortDate(h.date),
      measured,
      pastForecast: forecast,
      validHours: h.valid_hours,
    };
  });

  for (const date of missingDays(history, slots[0]?.date)) {
    measuredPts.push({
      kind: "measured",
      date,
      short: shortDate(date),
      measured: null,
      pastForecast: null,
      validHours: null,
    });
  }

  const forecastPts: ChartPoint[] = slots.map((s) =>
    s.day
      ? {
          kind: "forecast",
          date: s.date,
          short: shortDate(s.date),
          dayName: s.name,
          missing: false,
          pm25: s.day.pm25,
          lo80: s.day.lo80,
          hi80: s.day.hi80,
          aqi: s.day.aqi,
          level: s.day.level,
          mayExceed50:
            s.day.may_exceed_50 && (s.day.level === "Tốt" || s.day.level === "Trung bình"),
        }
      : {
          kind: "forecast",
          date: s.date,
          short: shortDate(s.date),
          dayName: s.name,
          missing: true,
          pm25: null,
          lo80: null,
          hi80: null,
          aqi: null,
          level: null,
          mayExceed50: false,
        },
  );

  return measuredPts.concat(forecastPts);
}

function computeYAxis(pts: ChartPoint[]): { yMax: number; ticks: number[] } {
  let maxVal = 60;
  for (const p of pts) {
    if (p.kind === "measured") {
      if (p.measured !== null) maxVal = Math.max(maxVal, p.measured);
      if (p.pastForecast !== null) maxVal = Math.max(maxVal, p.pastForecast);
    } else if (!p.missing) {
      if (p.pm25 !== null) maxVal = Math.max(maxVal, p.pm25);
      if (p.hi80 !== null) maxVal = Math.max(maxVal, p.hi80);
    }
  }
  if (maxVal <= 95) return { yMax: 100, ticks: [0, 25, 50, 75, 100] };
  if (maxVal <= 125) return { yMax: 125, ticks: [0, 25, 50, 75, 100, 125] };
  if (maxVal <= 200) return { yMax: 200, ticks: [0, 50, 100, 150, 200] };
  if (maxVal <= 250) return { yMax: 250, ticks: [0, 50, 100, 150, 200, 250] };
  return { yMax: 500, ticks: [0, 100, 200, 300, 400, 500] };
}

function formatReadout(pt: ChartPoint): string {
  if (pt.kind === "forecast") {
    if (pt.missing || pt.pm25 === null || pt.lo80 === null || pt.hi80 === null) {
      return `${pt.dayName} ${pt.short} (Dự báo): Chưa có dự báo cho ngày này.`;
    }
    const warn = pt.mayExceed50 ? " · có thể lên mức Kém" : "";
    return `${pt.dayName} ${pt.short} (Dự báo): ${Math.round(pt.pm25)} µg/m³ · ${pt.level} (AQI ${pt.aqi}) · Có thể từ ${Math.round(pt.lo80)} đến ${Math.round(pt.hi80)}${warn}.`;
  }
  const measTxt =
    pt.measured === null
      ? pt.validHours === null
        ? "Chưa có số đo"
        : `Không có số đo (${pt.validHours}/24 giờ)`
      : `Số đo thật ${Math.round(pt.measured)} µg/m³`;
  const pastTxt =
    pt.pastForecast !== null ? ` · Báo trước một ngày: ${Math.round(pt.pastForecast)} µg/m³` : "";
  return `${pt.short}: ${measTxt}${pastTxt}.`;
}

type PlotVariantProps = {
  pts: ChartPoint[];
  splitIdx: number;
  hasForecast: boolean;
  width: number;
  height: number;
  isPhone: boolean;
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
};

function PlotVariant({
  pts,
  splitIdx,
  hasForecast,
  width,
  height,
  isPhone,
  selectedIdx,
  onSelect,
}: PlotVariantProps) {
  const n = pts.length;
  if (n === 0) return null;

  const { yMax, ticks } = computeYAxis(pts);
  const padL = 42;
  const padR = 20;
  const padT = 28;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const plotRight = padL + plotW;
  const step = plotW / n;

  const xOf = (i: number) => padL + (i + 0.5) * step;
  const yOf = (v: number) => padT + (1 - v / yMax) * plotH;

  // Build contiguous measured segments so silent days show real gaps
  const segments: string[] = [];
  let curSeg: string[] = [];
  for (let i = 0; i < splitIdx; i++) {
    const p = pts[i];
    if (p.kind === "measured" && p.measured !== null) {
      curSeg.push(`${xOf(i).toFixed(1)},${yOf(p.measured).toFixed(1)}`);
    } else {
      if (curSeg.length >= 2) segments.push(curSeg.join(" "));
      curSeg = [];
    }
  }
  if (curSeg.length >= 2) segments.push(curSeg.join(" "));

  const bandW = Math.max(10, Math.min(18, step * 0.56));
  const xTickIndices = isPhone
    ? [0, Math.floor((n - 1) / 2), n - 1]
    : hasForecast
      ? [0, 7, 14, 21, splitIdx - 1, n - 1]
      : [0, 7, 14, 21, n - 1];
  const uniqueXTicks = Array.from(new Set(xTickIndices.filter((i) => i >= 0 && i < n)));

  const safeSelected = selectedIdx !== null ? Math.min(n - 1, Math.max(0, selectedIdx)) : null;

  function mapPointerToIndex(ev: PointerEvent<HTMLDivElement>) {
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((ev.clientX - rect.left) / rect.width) * width;
    const raw = Math.floor((svgX - padL) / step);
    onSelect(Math.max(0, Math.min(n - 1, raw)));
  }

  function handleKeyDown(ev: KeyboardEvent<HTMLDivElement>) {
    const base = safeSelected ?? (hasForecast ? splitIdx : n - 1);
    if (ev.key === "ArrowRight") {
      ev.preventDefault();
      onSelect(Math.min(n - 1, base + 1));
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      onSelect(Math.max(0, base - 1));
    } else if (ev.key === "Home") {
      ev.preventDefault();
      onSelect(0);
    } else if (ev.key === "End") {
      ev.preventDefault();
      onSelect(n - 1);
    }
  }

  function handleFocus() {
    if (safeSelected === null) {
      onSelect(hasForecast ? splitIdx : n - 1);
    }
  }

  const activePoint = safeSelected !== null ? pts[safeSelected] : null;
  let activeDotY: number | null = null;
  if (activePoint) {
    if (activePoint.kind === "measured") {
      const v = activePoint.measured ?? activePoint.pastForecast;
      if (v !== null) activeDotY = yOf(v);
    } else if (!activePoint.missing && activePoint.pm25 !== null) {
      activeDotY = yOf(activePoint.pm25);
    }
  }

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`Biểu đồ PM2.5 ${splitIdx} ngày đo gần đây${hasForecast ? ` và ${n - splitIdx} ngày dự báo` : ""}. Dùng phím mũi tên trái phải, Home hoặc End để xem từng ngày.`}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onPointerMove={mapPointerToIndex}
      onPointerDown={mapPointerToIndex}
      className="cursor-crosshair select-none rounded-[3px] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        aria-hidden="true"
      >
        {/* Subtle tint for forecast zone */}
        {hasForecast && (
          <>
            <rect
              x={padL + splitIdx * step}
              y={padT}
              width={plotRight - (padL + splitIdx * step)}
              height={plotH}
              fill="rgba(255,255,255,0.06)"
            />
            <text
              x={plotRight - 4}
              y={16}
              textAnchor="end"
              fontSize="14"
              fontWeight="700"
              fill="#dbe5ef"
            >
              Dự báo
            </text>
          </>
        )}

        {/* Horizontal gridlines + dashed 50 threshold */}
        {ticks.map((t) => {
          const yy = yOf(t);
          const is50 = t === 50;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={yy}
                x2={plotRight}
                y2={yy}
                stroke={is50 ? "#fbbf24" : "rgba(255,255,255,0.14)"}
                strokeWidth={is50 ? 1.6 : 1}
                strokeDasharray={is50 ? "5 4" : undefined}
              />
              <text
                x={padL - 8}
                y={yy + 5}
                textAnchor="end"
                fontSize="14"
                fontWeight={is50 ? "700" : "400"}
                fill={is50 ? "#ffffff" : "#c3d2e0"}
              >
                {t}
              </text>
            </g>
          );
        })}

        {/* Selected day guide rule */}
        {safeSelected !== null && (
          <line
            x1={xOf(safeSelected)}
            y1={padT}
            x2={xOf(safeSelected)}
            y2={padT + plotH}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {/* Measured polylines (straight segments, broken at silent days) */}
        {segments.map((points, idx) => (
          <polyline
            key={idx}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            points={points}
          />
        ))}

        {/* Past one-day-ahead forecasts as hollow lime dots (not joined) */}
        {pts.slice(0, splitIdx).map((p, i) => {
          if (p.kind !== "measured" || p.pastForecast === null) return null;
          return (
            <circle
              key={`pf-${p.date}`}
              cx={xOf(i)}
              cy={yOf(p.pastForecast)}
              r="3.8"
              fill="#243342"
              stroke="#b8dc3c"
              strokeWidth="2"
            />
          );
        })}

        {/* Measured dots */}
        {pts.slice(0, splitIdx).map((p, i) => {
          if (p.kind !== "measured" || p.measured === null) return null;
          return (
            <circle
              key={`m-${p.date}`}
              cx={xOf(i)}
              cy={yOf(p.measured)}
              r="3.1"
              fill="#ffffff"
            />
          );
        })}

        {/* Future forecast days: separate dots + vertical ranges (not connected) */}
        {pts.slice(splitIdx).map((p, offset) => {
          if (p.kind !== "forecast" || p.missing || p.pm25 === null || p.lo80 === null || p.hi80 === null) {
            return null;
          }
          const i = splitIdx + offset;
          const fx = xOf(i);
          const fy = yOf(p.pm25);
          const yHi = yOf(p.hi80);
          const yLo = yOf(p.lo80);
          return (
            <g key={`f-${p.date}`}>
              <rect
                x={fx - bandW / 2}
                y={yHi}
                width={bandW}
                height={Math.max(4, yLo - yHi)}
                rx="3"
                fill="rgba(184,220,60,0.28)"
                stroke="rgba(184,220,60,0.75)"
                strokeWidth="1"
              />
              <line x1={fx - 5} y1={yHi} x2={fx + 5} y2={yHi} stroke="#b8dc3c" strokeWidth="2" />
              <line x1={fx - 5} y1={yLo} x2={fx + 5} y2={yLo} stroke="#b8dc3c" strokeWidth="2" />
              <circle
                cx={fx}
                cy={fy}
                r="4.8"
                fill="#b8dc3c"
                stroke="#141f2a"
                strokeWidth="2"
              />
            </g>
          );
        })}

        {/* Selected day outer highlight ring */}
        {safeSelected !== null && activeDotY !== null && (
          <circle
            cx={xOf(safeSelected)}
            cy={activeDotY}
            r="8.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
          />
        )}

        {/* X-axis ticks — first and last centred under their own points */}
        {uniqueXTicks.map((ti) => (
          <text
            key={ti}
            x={xOf(ti)}
            y={height - 7}
            textAnchor="middle"
            fontSize="14"
            fontWeight={ti >= splitIdx ? "700" : "400"}
            fill={ti >= splitIdx ? "#ffffff" : "#c3d2e0"}
          >
            {pts[ti].short}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function HistoryChart({ history, slots, yesterdayText }: HistoryChartProps) {
  const [selectedDesktop, setSelectedDesktop] = useState<number | null>(null);
  const [selectedPhone, setSelectedPhone] = useState<number | null>(null);

  const phonePts = buildPoints(history, slots, 14);
  const desktopPts = buildPoints(history, slots, 30);
  const phoneSplit = phonePts.length - slots.length;
  const desktopSplit = desktopPts.length - slots.length;

  const hasForecast = slots.some((s) => s.day !== null);
  const hasPastForecastDesktop = desktopPts.some(
    (p) => p.kind === "measured" && p.pastForecast !== null,
  );
  const hasPastForecastPhone = phonePts.some(
    (p) => p.kind === "measured" && p.pastForecast !== null,
  );

  const phoneReadout =
    selectedPhone !== null && phonePts[selectedPhone]
      ? formatReadout(phonePts[selectedPhone])
      : DEFAULT_READOUT;
  const desktopReadout =
    selectedDesktop !== null && desktopPts[selectedDesktop]
      ? formatReadout(desktopPts[selectedDesktop])
      : DEFAULT_READOUT;

  // Mới nhất lên đầu
  const tableRows = [
    ...slots.map(({ date, day }) => ({
      date,
      measured: "—",
      forecast: day ? String(Math.round(day.pm25)) : "Chưa có",
      range: day ? `${Math.round(day.lo80)}–${Math.round(day.hi80)}` : "—",
    })).reverse(),
    ...history.map((h) => {
      const { forecast, measured } = oneDayAhead(h);
      return {
        date: h.date,
        measured: measured === null ? "Không có số đo" : String(Math.round(measured)),
        forecast: forecast === null ? "—" : String(Math.round(forecast)),
        range: "—",
      };
    }).reverse(),
  ];

  return (
    <section
      aria-labelledby="chart-title"
      className="border-t-[3px] border-white/14 bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-[22px]"
    >
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="chart-title" className="m-0 text-lg font-bold text-ink">
            Số đo gần đây{hasForecast ? " và dự báo" : ""}
          </h2>
          {yesterdayText && (
            <p className="tnum mt-1 text-base text-ink-2">{yesterdayText}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2" aria-label="Chú giải biểu đồ">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-[2.5px] w-4 bg-ink" />
            Số đo thật
          </span>

          {(hasPastForecastDesktop || hasPastForecastPhone) && (
            <span
              className={`${
                hasPastForecastPhone ? "inline-flex" : "hidden md:inline-flex"
              } items-center gap-1.5`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full border-2 border-accent bg-panel"
              />
              Báo trước một ngày
            </span>
          )}

          {hasForecast && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full border border-[#141f2a] bg-accent"
                />
                Dự báo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 rounded-[2px] border border-accent bg-accent/30"
                />
                Khoảng có thể
              </span>
            </>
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

      {/* Stable-height readout: separate phone/desktop live regions matching CSS-switched variants */}
      <div
        aria-live="polite"
        className="tnum mb-2.5 flex min-h-14 items-center bg-panel-2 px-3 py-2 text-[0.9375rem] text-ink md:hidden"
      >
        {phoneReadout}
      </div>
      <div
        aria-live="polite"
        className="tnum mb-2.5 hidden min-h-10 items-center bg-panel-2 px-3 py-2 text-[0.9375rem] text-ink md:flex"
      >
        {desktopReadout}
      </div>

      {/* Phone 14-day variant (CSS-controlled, works with JS off) */}
      <div className="md:hidden">
        <PlotVariant
          pts={phonePts}
          splitIdx={phoneSplit}
          hasForecast={hasForecast}
          width={308}
          height={236}
          isPhone
          selectedIdx={selectedPhone}
          onSelect={setSelectedPhone}
        />
      </div>

      {/* Tablet 30-day variant */}
      <div className="hidden md:block xl:hidden">
        <PlotVariant
          pts={desktopPts}
          splitIdx={desktopSplit}
          hasForecast={hasForecast}
          width={680}
          height={260}
          isPhone={false}
          selectedIdx={selectedDesktop}
          onSelect={setSelectedDesktop}
        />
      </div>

      {/* Desktop 30-day variant (1280 & 1600) */}
      <div className="hidden xl:block">
        <PlotVariant
          pts={desktopPts}
          splitIdx={desktopSplit}
          hasForecast={hasForecast}
          width={1140}
          height={292}
          isPhone={false}
          selectedIdx={selectedDesktop}
          onSelect={setSelectedDesktop}
        />
      </div>

      {/* Screen-reader & full numeric data table */}
      <details className="group mt-3 border-t border-white/14 pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[0.9375rem] font-semibold text-link [&::-webkit-details-marker]:hidden">
          <span>Xem bảng số liệu</span>
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-open:rotate-180"
          >
            <polyline points="5 8 10 13 15 8" />
          </svg>
        </summary>

        <div className="mt-2 overflow-x-auto">
          <table className="tnum w-full border-collapse text-[0.9375rem]">
            <caption className="pb-2 text-left text-sm text-ink-3">
              PM2.5 trung bình cả ngày, µg/m³. Với ngày đã qua, cột Dự báo là số báo trước một ngày.
            </caption>
            <thead>
              <tr className="border-b border-white/14 text-ink">
                <th scope="col" className="py-2 pr-3 text-left font-bold">Ngày</th>
                <th scope="col" className="py-2 pr-3 text-right font-bold">Số đo</th>
                <th scope="col" className="py-2 pr-3 text-right font-bold">Dự báo</th>
                <th scope="col" className="py-2 text-right font-bold">Khoảng</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.date} className="border-b border-white/14 text-ink-2">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">{shortDate(r.date)}</th>
                  <td className="py-2 pr-3 text-right">{r.measured}</td>
                  <td className="py-2 pr-3 text-right">{r.forecast}</td>
                  <td className="py-2 text-right whitespace-nowrap">{r.range}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
