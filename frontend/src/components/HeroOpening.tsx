import Image from "next/image";
import skylinePhoto from "@/assets/hanoi-skyline.jpg";
import type { ForecastDay } from "@/lib/api";
import { issuedAt, levelByName } from "@/lib/forecast";

export type HeroOpeningProps = {
  notice: string | null;
  todayDay: ForecastDay | null;
  hasLatest: boolean;
  hasSlots: boolean;
  station: string | null;
  createdAt: string | null;
};

export function HeroOpening({
  notice,
  todayDay,
  hasLatest,
  hasSlots,
  station,
  createdAt,
}: HeroOpeningProps) {
  const showSeparateNotice = Boolean(notice) && hasSlots;

  const levelInfo = todayDay ? levelByName(todayDay.level) : null;
  const showMayExceed =
    todayDay !== null &&
    todayDay.may_exceed_50 &&
    (todayDay.level === "Tốt" || todayDay.level === "Trung bình");

  return (
    <section
      className="relative overflow-hidden bg-hero-fallback"
      aria-label="Tình trạng PM2.5 hôm nay"
    >
      <Image
        src={skylinePhoto}
        alt=""
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className="object-cover object-[62%_38%] md:object-[center_42%]"
      />
      <div aria-hidden="true" className="hero-scrim pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto max-w-[90rem] px-3 pb-5 pt-3 md:px-6 md:pb-[52px] md:pt-7 xl:px-8 xl:pb-[60px] xl:pt-9">
        {showSeparateNotice && (
          <div
            role="status"
            className="mb-3 border-l-4 border-notice-border bg-notice-bg px-3 py-2.5 text-[0.9375rem] leading-[1.45] text-notice-ink"
          >
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-6">
          <div className="max-w-[42rem]">
            {!hasLatest ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,4.6vw,2.5rem)] leading-[1.16] font-bold tracking-[-0.02em] text-ink">
                  Chưa có dự báo
                </h1>
                <p className="mt-2 text-base text-[#eef5fb]">
                  Hệ thống chưa phát hành dự báo đầu tiên. Lần phát hành tiếp theo dự kiến lúc 06:17.
                </p>
              </>
            ) : !hasSlots ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,4.2vw,2.25rem)] leading-[1.2] font-bold tracking-[-0.02em] text-ink">
                  {notice}
                </h1>
                {station && createdAt && (
                  <p className="tnum mt-2 text-sm text-[#dde8f3]">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            ) : todayDay && levelInfo ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,4.6vw,2.5rem)] leading-[1.16] font-bold tracking-[-0.02em] text-ink">
                  Không khí hôm nay {todayDay.level.toLowerCase()}
                </h1>

                <div className="tnum mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[clamp(2.75rem,11vw,4.5rem)] leading-[0.98] font-bold tracking-[-0.03em] text-ink">
                    {Math.round(todayDay.pm25)}
                  </span>
                  <span className="text-[1.0625rem] font-semibold text-[#eef5fb]">µg/m³</span>
                  <span className="inline-flex items-center gap-2 text-[1.1875rem] font-bold text-ink">
                    <span
                      aria-hidden="true"
                      className="inline-block h-3.5 w-3.5 shrink-0 rounded-mark border border-white/55"
                      style={{ backgroundColor: levelInfo.color }}
                    />
                    {todayDay.level}
                  </span>
                  <span className="text-base font-semibold text-[#e4eef7]">
                    AQI {todayDay.aqi}
                  </span>
                </div>

                <p className="tnum mt-1.5 text-base text-[#f1f6fb]">
                  Có thể từ {Math.round(todayDay.lo80)} đến {Math.round(todayDay.hi80)} µg/m³
                  {showMayExceed ? ", có thể lên mức Kém." : "."}
                </p>

                <p className="mt-1 text-base text-[#eef5fb]">{levelInfo.health}</p>

                {station && createdAt && (
                  <p className="tnum mt-2 text-sm text-[#dde8f3]">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            ) : (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,4.6vw,2.5rem)] leading-[1.16] font-bold tracking-[-0.02em] text-ink">
                  Chưa có dự báo cho hôm nay
                </h1>
                {station && createdAt && (
                  <p className="tnum mt-2 text-sm text-[#dde8f3]">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            )}
          </div>

          <p className="m-0 hidden text-sm text-[#d6e3ef] md:block md:justify-self-end md:rounded-[3px] md:bg-[#0e161f]/70 md:px-2.5 md:py-1 md:text-right">
            Ảnh tư liệu
          </p>
        </div>
      </div>
    </section>
  );
}
