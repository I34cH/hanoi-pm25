"use client";

import type { KeyboardEvent, PointerEvent } from "react";

export type ChartPoint =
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

export function computeYAxis(pts: ChartPoint[]): { yMax: number; ticks: number[] } {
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

export type TimeSeriesPlotProps = {
  pts: ChartPoint[];
  splitIdx: number;
  hasForecast: boolean;
  width: number;
  height: number;
  isPhone: boolean;
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
};

export function TimeSeriesPlot({
  pts,
  splitIdx,
  hasForecast,
  width,
  height,
  isPhone,
  selectedIdx,
  onSelect,
}: TimeSeriesPlotProps) {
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
  let xTickIndices: number[];
  if (isPhone) {
    xTickIndices = [0, Math.floor((n - 1) / 2), n - 1];
  } else if (n > 45) {
    const tickCount = 6;
    xTickIndices = Array.from({ length: tickCount }, (_, idx) =>
      Math.round((idx * (n - 1)) / (tickCount - 1)),
    );
  } else if (hasForecast) {
    xTickIndices = [0, 7, 14, 21, splitIdx - 1, n - 1];
  } else {
    xTickIndices = [0, 7, 14, 21, n - 1];
  }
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

  const dense = n > 45;
  const dotR = dense ? 2.1 : 3.2;
  const pastR = dense ? 3.2 : 4.0;

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`Biểu đồ PM2.5 ${splitIdx} ngày đo gần đây${hasForecast ? ` và ${n - splitIdx} ngày dự báo` : ""}. Dùng phím mũi tên trái phải, Home hoặc End để xem từng ngày.`}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onPointerMove={mapPointerToIndex}
      onPointerDown={mapPointerToIndex}
      className="cursor-crosshair select-none rounded-[3px] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        aria-hidden="true"
      >
        {/* Subtle daytime sky tint for forecast zone */}
        {hasForecast && (
          <>
            <rect
              x={padL + splitIdx * step}
              y={padT}
              width={plotRight - (padL + splitIdx * step)}
              height={plotH}
              fill="var(--color-accent-soft)"
            />
            <line
              x1={padL + splitIdx * step}
              y1={padT}
              x2={padL + splitIdx * step}
              y2={padT + plotH}
              stroke="var(--color-line-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={plotRight - 4}
              y={16}
              textAnchor="end"
              fontSize="14"
              fontWeight="700"
              fill="var(--color-accent-strong)"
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
                stroke={is50 ? "var(--color-threshold)" : "var(--color-grid)"}
                strokeWidth={is50 ? 1.75 : 1}
                strokeDasharray={is50 ? "6 4" : undefined}
              />
              <text
                x={padL - 8}
                y={yy + 5}
                textAnchor="end"
                fontSize="14"
                fontWeight={is50 ? "700" : "400"}
                fill={is50 ? "var(--color-ink)" : "var(--color-ink-3)"}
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
            stroke="var(--color-guide)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {/* Measured polylines (solid near-black segments, broken at silent days) */}
        {segments.map((points, idx) => (
          <polyline
            key={idx}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth={dense ? "1.9" : "2.3"}
            points={points}
          />
        ))}

        {/* Past forecasts as hollow sky-blue rings (distinct from solid dots even in B&W print) */}
        {pts.slice(0, splitIdx).map((p, i) => {
          if (p.kind !== "measured" || p.pastForecast === null) return null;
          return (
            <circle
              key={`pf-${p.date}`}
              cx={xOf(i)}
              cy={yOf(p.pastForecast)}
              r={pastR}
              fill="var(--color-panel)"
              stroke="var(--color-accent)"
              strokeWidth="2.2"
            />
          );
        })}

        {/* Measured dots (solid near-black circles) */}
        {pts.slice(0, splitIdx).map((p, i) => {
          if (p.kind !== "measured" || p.measured === null) return null;
          return (
            <circle
              key={`m-${p.date}`}
              cx={xOf(i)}
              cy={yOf(p.measured)}
              r={dotR}
              fill="var(--color-ink)"
            />
          );
        })}

        {/* Future forecast days: dashed range band + diamond marker (distinct in B&W print) */}
        {pts.slice(splitIdx).map((p, offset) => {
          if (
            p.kind !== "forecast" ||
            p.missing ||
            p.pm25 === null ||
            p.lo80 === null ||
            p.hi80 === null
          ) {
            return null;
          }
          const i = splitIdx + offset;
          const fx = xOf(i);
          const fy = yOf(p.pm25);
          const yHi = yOf(p.hi80);
          const yLo = yOf(p.lo80);
          const d = 5.5;
          const diamond = `${fx},${fy - d} ${fx + d},${fy} ${fx},${fy + d} ${fx - d},${fy}`;
          return (
            <g key={`f-${p.date}`}>
              <rect
                x={fx - bandW / 2}
                y={yHi}
                width={bandW}
                height={Math.max(4, yLo - yHi)}
                rx="2"
                fill="var(--color-accent-band)"
                stroke="var(--color-accent)"
                strokeWidth="1.25"
                strokeDasharray="3 2"
              />
              <line x1={fx - 5} y1={yHi} x2={fx + 5} y2={yHi} stroke="var(--color-accent-strong)" strokeWidth="2" />
              <line x1={fx - 5} y1={yLo} x2={fx + 5} y2={yLo} stroke="var(--color-accent-strong)" strokeWidth="2" />
              <polygon
                points={diamond}
                fill="var(--color-accent)"
                stroke="var(--color-panel)"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* Selected day outer highlight ring */}
        {safeSelected !== null && activeDotY !== null && (
          <circle
            cx={xOf(safeSelected)}
            cy={activeDotY}
            r="9"
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="2"
          />
        )}

        {/* X-axis ticks */}
        {uniqueXTicks.map((ti) => (
          <text
            key={ti}
            x={xOf(ti)}
            y={height - 7}
            textAnchor="middle"
            fontSize="14"
            fontWeight={ti >= splitIdx ? "700" : "400"}
            fill={ti >= splitIdx ? "var(--color-ink)" : "var(--color-ink-3)"}
          >
            {pts[ti].short}
          </text>
        ))}
      </svg>
    </div>
  );
}
