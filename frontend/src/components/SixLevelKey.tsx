import { LEVELS } from "@/lib/forecast";

const PM_RANGES = [
  "0–25 µg/m³",
  "25–50 µg/m³",
  "50–80 µg/m³",
  "80–150 µg/m³",
  "150–250 µg/m³",
  "Trên 250 µg/m³",
];

const AQI_RANGES = ["0–50", "51–100", "101–150", "151–200", "201–300", "Trên 300"];

export function SixLevelKey() {
  return (
    <details className="group border-y border-white/14 py-0.5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span>Ý nghĩa sáu mức</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-[18px] w-[18px] shrink-0 text-link transition-transform duration-150 group-open:rotate-180"
        >
          <polyline points="5 8 10 13 15 8" />
        </svg>
      </summary>

      <div className="bg-panel px-3.5 py-3.5 md:px-6 md:py-4">
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 md:gap-x-6 xl:grid-cols-3">
          {LEVELS.map((lv, i) => (
            <li
              key={lv.name}
              className="grid grid-cols-[16px_1fr] items-start gap-2.5 border-b border-white/14 pb-2.5 last:border-b-0 last:pb-0 md:border-b-0 md:pb-0"
            >
              <span
                aria-hidden="true"
                className="mt-1 inline-block h-3.5 w-3.5 rounded-mark border border-white/55"
                style={{ backgroundColor: lv.color }}
              />
              <div>
                <div className="text-[0.9375rem] text-ink">
                  <strong>{lv.name}</strong>
                  <span className="tnum ml-1.5 text-sm text-ink-3">
                    {PM_RANGES[i]} · AQI {AQI_RANGES[i]}
                  </span>
                </div>
                <p className="mt-0.5 text-[0.9375rem] text-ink-2">{lv.health}</p>
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-3 border-t border-white/14 pt-2.5 text-sm text-ink-3">
          Người nhạy cảm: người già, trẻ em, người mắc bệnh hô hấp hoặc tim mạch.
        </p>
      </div>
    </details>
  );
}
