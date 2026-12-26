import Image from "next/image";
import skylinePhoto from "@/assets/hanoi-skyline.jpg";
import type { ForecastDay, MeasuredToday } from "@/lib/api";
import { issuedAt, levelByName } from "@/lib/forecast";

export type HeroOpeningProps = {
  notice: string | null;
  measured: MeasuredToday | null;
  todayDay: ForecastDay | null;
  hasLatest: boolean;
  hasSlots: boolean;
  station: string | null;
  createdAt: string | null;
};

export function HeroOpening({
  notice,
  measured,
  todayDay,
  hasLatest,
  hasSlots,
  station,
  createdAt,
}: HeroOpeningProps) {
  const showSeparateNotice = Boolean(notice) && hasSlots;

  const activeLevel = measured ? measured.level : todayDay ? todayDay.level : null;
  const levelInfo = activeLevel ? levelByName(activeLevel) : null;
  const showForecastMayExceed =
    todayDay !== null &&
    todayDay.may_exceed_50 &&
    (todayDay.level === "Tốt" || todayDay.level === "Trung bình");

  return (
    <section
      className="border-b border-line bg-panel"
      aria-label="Tình trạng PM2.5 hôm nay"
    >
      {/* Mobile daytime skyline strip: keeps photo visible without obscuring text or pushing tomorrow below the fold */}
      <div className="relative h-[80px] w-full overflow-hidden border-b border-line bg-hero-fallback sm:h-[112px] md:hidden">
        <Image
          src={skylinePhoto}
          alt=""
          fill
          preload
          fetchPriority="high"
          sizes="100vw"
          className="object-cover object-[50%_38%]"
        />
      </div>

      <div className="mx-auto max-w-[90rem] px-3 py-3.5 md:px-6 md:py-6 xl:px-8 xl:py-8">
        {showSeparateNotice && (
          <div
            role="status"
            className="mb-3.5 border-l-4 border-notice-border bg-notice-bg px-3.5 py-2.5 text-[0.9375rem] leading-[1.45] text-notice-ink"
          >
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.95fr)] md:gap-7 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-10">
          <div className="flex max-w-[42rem] flex-col justify-center">
            {!hasLatest ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,1rem+1.6vw,2.125rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
                  Chưa có dự báo
                </h1>
                <p className="mt-2 mb-0 text-base text-ink-2">
                  Hệ thống chưa phát hành dự báo đầu tiên. Lần phát hành tiếp theo dự kiến lúc 06:17.
                </p>
              </>
            ) : !hasSlots ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,1rem+1.5vw,2rem)] leading-[1.2] font-bold tracking-[-0.02em] text-ink">
                  {notice}
                </h1>
                {station && createdAt && (
                  <p className="tnum mt-2.5 mb-0 text-sm text-ink-3">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            ) : measured && levelInfo ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,1rem+1.6vw,2.125rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
                  Không khí hôm nay {measured.level.toLowerCase()}
                </h1>

                <div className="tnum mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[clamp(2.75rem,1.8rem+3.4vw,4.25rem)] leading-[0.98] font-bold tracking-[-0.03em] text-ink">
                    {Math.round(measured.measured)}
                  </span>
                  <span className="text-[1.0625rem] font-semibold text-ink-2">µg/m³</span>
                  <span className="inline-flex items-center gap-2 text-[1.1875rem] font-bold text-ink">
                    <span
                      aria-hidden="true"
                      className="aqi-swatch inline-block h-3.5 w-3.5 shrink-0 rounded-mark border border-swatch-edge"
                      style={{ backgroundColor: levelInfo.color }}
                    />
                    {measured.level}
                  </span>
                  <span className="text-base font-semibold text-ink-2">
                    AQI {measured.aqi}
                  </span>
                </div>

                <p className="tnum mt-1.5 mb-0 text-[0.9375rem] text-ink-2">
                  <strong className="font-semibold text-ink">Đo được</strong> ·{" "}
                  {measured.until >= 24 ? "cả ngày" : `trung bình tới ${measured.until} giờ`}
                </p>

                {todayDay && (
                  <p className="tnum mt-1.5 mb-0 border-l-2 border-accent pl-2.5 text-[0.9375rem] text-ink-2">
                    Dự kiến cả ngày{" "}
                    <strong className="font-semibold text-ink">
                      {Math.round(todayDay.pm25)} µg/m³
                    </strong>{" "}
                    ({Math.round(todayDay.lo80)} đến {Math.round(todayDay.hi80)})
                    {showForecastMayExceed ? ", có thể lên mức Kém." : "."}
                  </p>
                )}

                <p className="mt-2 mb-0 text-base text-ink-2">{levelInfo.health}</p>

                {station && createdAt && (
                  <p className="tnum mt-2 mb-0 text-sm text-ink-3">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            ) : todayDay && levelInfo ? (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,1rem+1.6vw,2.125rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
                  Không khí hôm nay {todayDay.level.toLowerCase()}
                </h1>

                <div className="tnum mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[clamp(2.75rem,1.8rem+3.4vw,4.25rem)] leading-[0.98] font-bold tracking-[-0.03em] text-ink">
                    {Math.round(todayDay.pm25)}
                  </span>
                  <span className="text-[1.0625rem] font-semibold text-ink-2">µg/m³</span>
                  <span className="inline-flex items-center gap-2 text-[1.1875rem] font-bold text-ink">
                    <span
                      aria-hidden="true"
                      className="aqi-swatch inline-block h-3.5 w-3.5 shrink-0 rounded-mark border border-swatch-edge"
                      style={{ backgroundColor: levelInfo.color }}
                    />
                    {todayDay.level}
                  </span>
                  <span className="text-base font-semibold text-ink-2">
                    AQI {todayDay.aqi}
                  </span>
                </div>

                <p className="mt-1.5 mb-0 text-[0.9375rem] font-semibold text-ink">
                  Dự báo, chưa có số đo hôm nay
                </p>

                <p className="tnum mt-1 mb-0 text-[0.9375rem] text-ink-2">
                  Có thể từ {Math.round(todayDay.lo80)} đến {Math.round(todayDay.hi80)} µg/m³
                  {showForecastMayExceed ? ", có thể lên mức Kém." : "."}
                </p>

                <p className="mt-2 mb-0 text-base text-ink-2">{levelInfo.health}</p>

                {station && createdAt && (
                  <p className="tnum mt-2 mb-0 text-sm text-ink-3">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            ) : (
              <>
                <h1 className="m-0 text-[clamp(1.375rem,1rem+1.6vw,2.125rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
                  Chưa có dự báo cho hôm nay
                </h1>
                {station && createdAt && (
                  <p className="tnum mt-2.5 mb-0 text-sm text-ink-3">
                    {station} · Phát hành lúc {issuedAt(createdAt)}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Desktop & tablet daytime Hanoi skyline frame beside the reading */}
          <div className="relative hidden min-h-[248px] overflow-hidden border border-line bg-hero-fallback md:block xl:min-h-[290px]">
            <Image
              src={skylinePhoto}
              alt=""
              fill
              preload
              fetchPriority="high"
              sizes="(min-width: 1280px) 46vw, (min-width: 768px) 44vw, 100vw"
              className="object-cover object-[54%_42%]"
            />
            <p className="m-0 absolute bottom-2.5 right-2.5 bg-photo-tag/80 px-2.5 py-1 text-sm text-photo-ink">
              Hồ Tây, Hà Nội · Ảnh tư liệu
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
