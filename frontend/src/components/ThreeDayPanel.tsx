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
  const heading = slots.length === 3 ? "Dự báo 3 ngày" : "Dự báo";

  return (
    <section
      aria-labelledby="days-title"
      className="relative z-20 -mt-2.5 border-t-[3px] border-accent bg-panel px-3.5 pb-4 pt-3.5 shadow-[0_8px_24px_rgba(10,18,26,0.28)] md:-mt-7 md:px-6 md:py-5 xl:px-7 xl:py-[22px]"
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
        className="hidden md:grid md:grid-cols-[168px_150px_104px_minmax(240px,1fr)] md:items-end md:gap-4 md:pb-2 md:text-sm md:text-ink-3 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-6"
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
        {slots.map((slot, idx) => {
          const dateLabel = shortDate(slot.date);
          const day = slot.day;

          if (!day) {
            return (
              <article
                key={slot.date}
                className="tnum grid grid-cols-1 items-center gap-y-1 border-t border-white/14 py-2.5 first:border-t-0 first:pt-0.5 last:pb-0.5 md:grid-cols-[168px_150px_104px_minmax(240px,1fr)] md:gap-x-4 md:py-3.5 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-x-6"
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

          const rangeText =
            idx === 0
              ? `${Math.round(day.lo80)}–${Math.round(day.hi80)} µg/m³`
              : `Có thể từ ${Math.round(day.lo80)} đến ${Math.round(day.hi80)} µg/m³${
                  showMayExceed ? " · có thể lên mức Kém" : ""
                }`;

          return (
            <article
              key={slot.date}
              className="tnum grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-t border-white/14 py-2.5 first:border-t-0 first:pt-0.5 last:pb-0.5 md:grid-cols-[168px_150px_104px_minmax(240px,1fr)] md:gap-x-4 md:gap-y-2 md:py-3.5 xl:grid-cols-[184px_168px_118px_minmax(420px,1fr)] xl:gap-x-6"
            >
              <div className="whitespace-nowrap text-base font-bold text-ink">
                {slot.name}{" "}
                <span className="ml-1 font-normal text-ink-3">{dateLabel}</span>
              </div>

              <div className="inline-flex items-baseline gap-2 justify-self-end md:contents">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-ink-2 md:justify-self-start md:text-[0.9375rem]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3.5 w-3.5 shrink-0 rounded-mark border border-white/55"
                    style={{ backgroundColor: lv.color }}
                  />
                  {day.level}
                </span>
                <span className="whitespace-nowrap text-[1.25rem] leading-[1.1] font-bold text-ink md:justify-self-start md:text-2xl">
                  {Math.round(day.pm25)}
                  <span className="ml-0.5 text-sm font-normal text-ink-3">µg/m³</span>
                </span>
              </div>

              <div className="col-span-2 flex flex-col gap-1 md:col-span-1 md:gap-[5px]">
                <div
                  aria-hidden="true"
                  className="relative h-4 w-full rounded-track border border-white/16 bg-track"
                >
                  <span
                    className="absolute inset-x-0 bottom-0 h-[5px] rounded-b-[3px] opacity-90"
                    style={{ background: stripGrad }}
                  />
                  <span
                    className="absolute -bottom-[3px] -top-[3px] w-[1.5px] bg-white/75"
                    style={{ left: `${pct50}%` }}
                  />
                  <span
                    className="absolute bottom-[5px] top-[2px] rounded-[3px] border-[1.5px] border-[#e6f3ff] bg-white/28"
                    style={{
                      left: `${loPct.toFixed(2)}%`,
                      width: `${spanW.toFixed(2)}%`,
                    }}
                  />
                  <span
                    className="absolute top-[6px] h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#141f2a] bg-accent shadow-[0_0_0_1.5px_#ffffff]"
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
