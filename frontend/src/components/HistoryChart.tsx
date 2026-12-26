"use client";

import { useState } from "react";
import type { HistoryDay } from "@/lib/api";
import type { Slot } from "@/lib/forecast";
import { missingDays, oneDayAhead, shortDate } from "@/lib/forecast";
import { TimeSeriesPlot } from "@/components/TimeSeriesPlot";
import type { ChartPoint } from "@/components/TimeSeriesPlot";

export type HistoryChartProps = {
  history: HistoryDay[];
  slots: Slot[];
  yesterdayText: string | null;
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

  const tableRows = [
    ...slots
      .map(({ date, day }) => ({
        date,
        measured: "—",
        forecast: day ? String(Math.round(day.pm25)) : "Chưa có",
        range: day ? `${Math.round(day.lo80)}–${Math.round(day.hi80)}` : "—",
      }))
      .reverse(),
    ...history
      .map((h) => {
        const { forecast, measured } = oneDayAhead(h);
        return {
          date: h.date,
          measured: measured === null ? "Không có số đo" : String(Math.round(measured)),
          forecast: forecast === null ? "—" : String(Math.round(forecast)),
          range: "—",
        };
      })
      .reverse(),
  ];

  return (
    <section
      aria-labelledby="chart-title"
      className="border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="chart-title" className="m-0 text-lg font-bold text-ink">
            Số đo gần đây{hasForecast ? " và dự báo" : ""}
          </h2>
          {yesterdayText && (
            <p className="tnum mt-1 mb-0 text-base text-ink-2">{yesterdayText}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2">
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
                  className="inline-block h-2.5 w-2.5 rotate-45 border border-panel bg-accent"
                />
                Dự báo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 rounded-[2px] border border-dashed border-accent bg-accent-band"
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
        className="tnum mb-3 flex min-h-14 items-center border border-line bg-panel-2 px-3 py-2 text-[0.9375rem] text-ink md:hidden"
      >
        {phoneReadout}
      </div>
      <div
        aria-live="polite"
        className="tnum mb-3 hidden min-h-10 items-center border border-line bg-panel-2 px-3 py-2 text-[0.9375rem] text-ink md:flex"
      >
        {desktopReadout}
      </div>

      {/* Phone 14-day variant */}
      <div className="md:hidden">
        <TimeSeriesPlot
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
        <TimeSeriesPlot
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

      {/* Desktop 30-day variant */}
      <div className="hidden xl:block">
        <TimeSeriesPlot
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
          aria-labelledby="home-table-caption"
          className="mt-2 overflow-x-auto"
        >
          <table className="tnum w-full border-collapse text-[0.9375rem]">
            <caption id="home-table-caption" className="sr-only">
              Số đo và dự báo PM2.5 theo ngày, đơn vị µg/m³
            </caption>
            <thead>
              <tr className="border-b border-line-strong text-left text-ink">
                <th scope="col" className="py-2 pr-4 font-bold whitespace-nowrap">Ngày</th>
                <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Số đo</th>
                <th scope="col" className="py-2 pr-4 text-right font-bold whitespace-nowrap">Báo trước 1 ngày</th>
                <th scope="col" className="py-2 text-right font-bold whitespace-nowrap">Khoảng</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.date} className="border-b border-line text-ink-2">
                  <td className="py-2 pr-4 whitespace-nowrap">{shortDate(r.date)}</td>
                  <td className="py-2 pr-4 text-right whitespace-nowrap">{r.measured}</td>
                  <td className="py-2 pr-4 text-right whitespace-nowrap">{r.forecast}</td>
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
