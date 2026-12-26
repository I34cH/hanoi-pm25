import type { Slot } from "@/lib/forecast";
import { LEVELS, levelByName, scaleMax, shortDate } from "@/lib/forecast";

export type ThreeDayPanelProps = {
  slots: Slot[];
};

function levelStripGradient(max: number): string {
  const stops: string[] = [];
  for (let i = 0; i < LEVELS.length; i++) {
    const start = LEVELS[i].from;
    const end = i + 1 < LEVELS.length ? LEVELS[i + 1].from : 500;
    if (start >= max) break;
    const a = ((start / max) * 100).toFixed(2) + "%";
    const b = ((Math.min(end, max) / max) * 100).toFixed(2) + "%";
    stops.push(`${LEVELS[i].color} ${a}, ${LEVELS[i].color} ${b}`);
  }
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

export function ThreeDayPanel({ slots }: ThreeDayPanelProps) {
  if (slots.length === 0) return null;

  const upperValues = slots.flatMap((s) => (s.day ? [s.day.hi80, s.day.pm25] : []));
  const max = scaleMax(upperValues);
  const pct50 = ((50 / max) * 100).toFixed(2);
  const stripGrad = levelStripGradient(max);
  const heading = `Dự báo ${slots.length} ngày tới`;

  return (
    <section
      aria-labelledby="days-title"
      className="border border-line border-t-[3px] border-t-accent bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
    >
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="days-title" className="m-0 text-lg font-bold text-ink">
          {heading}
        </h2>
        <span className="tnum text-sm text-ink-3 md:hidden">
          Cùng thang 0–{max} µg/m³ · Kém từ 50
        </span>
      </div>

      <div
        aria-hidden="true"
        className="hidden md:grid md:grid-cols-[148px_136px_96px_minmax(180px,1fr)] md:items-end md:gap-3.5 md:pb-2 md:text-sm md:text-ink-3 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-6"
      >
        <span>Ngày</span>
        <span>Mức</span>
        <span>PM2.5</span>
        <div className="tnum relative h-5">
          <span className="absolute bottom-0 left-0">0</span>
          <span
            className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap font-bold text-ink"
            style={{ left: `${pct50}%` }}
          >
            Kém từ 50
          </span>
          <span className="absolute bottom-0 right-0">{max}</span>
        </div>
      </div>

      <div className="flex flex-col">
        {slots.map((slot) => {
          const dateLabel = shortDate(slot.date);
          const day = slot.day;

          if (!day) {
            return (
              <article
                key={slot.date}
                className="tnum grid grid-cols-1 items-center gap-y-1 border-t border-line py-2.5 first:border-t-0 first:pt-0.5 last:pb-0.5 md:grid-cols-[148px_136px_96px_minmax(180px,1fr)] md:gap-x-3.5 md:py-3.5 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-x-6"
              >
                <div className="whitespace-nowrap text-base font-bold text-ink">
                  {slot.name}{" "}
                  <span className="ml-1 font-normal text-ink-3">{dateLabel}</span>
                </div>
                <div className="text-[0.9375rem] text-ink-3 md:col-span-3">
                  Chưa có dự báo cho ngày này
                </div>
              </article>
            );
          }

          const lv = levelByName(day.level);
          const loPct = Math.max(0, Math.min(100, (day.lo80 / max) * 100));
          const hiPct = Math.max(0, Math.min(100, (day.hi80 / max) * 100));
          const spanW = Math.max(2, hiPct - loPct);
          const dotPct = Math.max(0, Math.min(100, (day.pm25 / max) * 100));
          const showMayExceed =
            day.may_exceed_50 && (day.level === "Tốt" || day.level === "Trung bình");

          const rangeText = `Có thể từ ${Math.round(day.lo80)} đến ${Math.round(day.hi80)} µg/m³${
            showMayExceed ? " · có thể lên mức Kém" : ""
          }`;

          return (
            <article
              key={slot.date}
              className="tnum grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 border-t border-line py-2.5 first:border-t-0 first:pt-0.5 last:pb-0.5 md:grid-cols-[148px_136px_96px_minmax(180px,1fr)] md:gap-x-3.5 md:gap-y-2 md:py-3.5 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-x-6"
            >
              <div className="whitespace-nowrap text-base font-bold text-ink">
                {slot.name}{" "}
                <span className="ml-1 font-normal text-ink-3">{dateLabel}</span>
              </div>

              <div className="inline-flex items-baseline gap-2 justify-self-end md:contents">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-ink-2 md:justify-self-start md:text-[0.9375rem]">
                  <span
                    aria-hidden="true"
                    className="aqi-swatch inline-block h-3.5 w-3.5 shrink-0 rounded-mark border border-swatch-edge"
                    style={{ backgroundColor: lv.color }}
                  />
                  {day.level}
                </span>
                <span className="whitespace-nowrap text-[1.25rem] leading-[1.1] font-bold text-ink md:justify-self-start md:text-2xl">
                  {Math.round(day.pm25)}
                  <span className="ml-0.5 text-sm font-normal text-ink-3">µg/m³</span>
                </span>
              </div>

              <div className="col-span-2 flex flex-col gap-1 md:col-span-1 md:gap-1.5">
                <div
                  aria-hidden="true"
                  className="relative h-4.5 w-full rounded-track border border-line-strong bg-track"
                >
                  <span
                    className="aqi-swatch absolute inset-x-0 bottom-0 h-[5px] rounded-b-[3px] border-t border-swatch-edge"
                    style={{ background: stripGrad }}
                  />
                  <span
                    className="absolute -bottom-[3px] -top-[3px] w-[2px] bg-threshold"
                    style={{ left: `${pct50}%` }}
                  />
                  <span
                    className="absolute bottom-[5px] top-[2px] rounded-[2px] border-[1.5px] border-accent bg-accent-band"
                    style={{
                      left: `${loPct.toFixed(2)}%`,
                      width: `${spanW.toFixed(2)}%`,
                    }}
                  />
                  <span
                    className="absolute top-[7px] h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel bg-accent outline outline-1 outline-ink"
                    style={{ left: `${dotPct.toFixed(2)}%` }}
                  />
                </div>
                <div className="text-sm text-ink-3">{rangeText}</div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
