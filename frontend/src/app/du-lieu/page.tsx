import type { Metadata } from "next";
import { getHistory, getScores } from "@/lib/api";
import { accuracyLine, fullDate } from "@/lib/forecast";
import { SiteHeader } from "@/components/SiteHeader";
import { ScoreComparison } from "@/components/ScoreComparison";
import { DataHistoryChart } from "@/components/DataHistoryChart";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Dữ liệu và độ chính xác — PM2.5 Hà Nội",
  description: "Sai số thực tế và thử nghiệm quá khứ của dự báo PM2.5 Hà Nội, đối chiếu theo ngày và tải dữ liệu CSV.",
};

export default async function DuLieuPage() {
  const [scores, history] = await Promise.all([getScores(), getHistory(90)]);

  const startDate = history[0]?.date ?? "";
  const endDate = history.at(-1)?.date ?? "";
  const exportQuery =
    startDate && endDate ? `&from=${startDate}&to=${endDate}` : "";

  return (
    <>
      <SiteHeader activePath="/du-lieu" />
      <main id="noi-dung" className="mx-auto flex max-w-[90rem] flex-col gap-5 px-3 pb-6 pt-6 md:gap-6 md:px-6 md:pt-8 xl:px-8">
        {/* 1. Mở đầu trực tiếp trên nền sáng */}
        <header className="max-w-[52rem]">
          <h1 className="m-0 text-[clamp(1.625rem,1.2rem+1.8vw,2.375rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
            Dự báo đúng tới đâu?
          </h1>
          <p className="tnum mt-2 mb-0 text-base text-ink-2">
            {accuracyLine(scores.live)}
          </p>
        </header>

        {/* 2 & 3. Bảng MAE (thử quá khứ & chạy thật tách riêng) + Những ngày PM2.5 trên 50 */}
        <ScoreComparison scores={scores} />

        {/* 4. Biểu đồ đối chiếu theo mốc ngày và khoảng thời gian */}
        <DataHistoryChart history={history} />

        {/* 5. Tải dữ liệu CSV */}
        <section
          aria-labelledby="download-title"
          className="border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
        >
          <h2 id="download-title" className="m-0 text-lg font-bold text-ink">
            Tải dữ liệu
          </h2>
          <p className="tnum mt-1.5 mb-0 text-base text-ink-2">
            Tệp CSV cho 90 ngày gần nhất
            {startDate && endDate ? ` (${fullDate(startDate)} đến ${fullDate(endDate)})` : ""}, đơn vị µg/m³, thời gian
            tính theo giờ Hà Nội (UTC+7).
          </p>

          <div className="mt-3.5 flex flex-wrap gap-3">
            <a
              href={`/api/export.csv?kind=measurements${exportQuery}`}
              download
              className="inline-flex min-h-11 items-center rounded-control border border-line-strong bg-panel px-4 text-[0.9375rem] font-semibold text-ink no-underline hover:border-accent hover:bg-accent-soft hover:text-ink"
            >
              Tải số đo thật (CSV)
            </a>
            <a
              href={`/api/export.csv?kind=forecasts${exportQuery}`}
              download
              className="inline-flex min-h-11 items-center rounded-control border border-line-strong bg-panel px-4 text-[0.9375rem] font-semibold text-ink no-underline hover:border-accent hover:bg-accent-soft hover:text-ink"
            >
              Tải dự báo đã phát hành (CSV)
            </a>
          </div>

          <p className="mt-2.5 mb-0 text-sm text-ink-3">
            Nếu lần đầu báo lỗi, chờ khoảng 1 phút rồi tải lại.
          </p>
        </section>

        {/* 6. Số đo bị loại */}
        <section
          aria-labelledby="excluded-title"
          className="border border-line bg-panel px-3.5 pb-4 pt-3.5 md:px-6 md:py-5 xl:px-7 xl:py-6"
        >
          <h2 id="excluded-title" className="m-0 text-lg font-bold text-ink">
            Số đo bị loại
          </h2>
          {scores.excluded.length === 0 ? (
            <p className="mt-1.5 mb-0 text-base text-ink-2">
              Chưa có giờ nào bị loại trong thời gian chạy thật.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="excluded-table-caption"
              className="mt-2.5 overflow-x-auto"
            >
              <table className="tnum w-full border-collapse text-[0.9375rem]">
                <caption id="excluded-table-caption" className="sr-only">
                  Danh sách số giờ đo PM2.5 bị loại và lý do
                </caption>
                <thead>
                  <tr className="border-b border-line-strong text-left text-ink">
                    <th scope="col" className="py-2 pr-4 font-bold">Lý do</th>
                    <th scope="col" className="py-2 pr-4 font-bold whitespace-nowrap">Cách phát hiện</th>
                    <th scope="col" className="py-2 text-right font-bold whitespace-nowrap">Số giờ</th>
                  </tr>
                </thead>
                <tbody>
                  {scores.excluded.map((item, i) => (
                    <tr key={`${item.reason}-${i}`} className="border-b border-line text-ink-2">
                      <td className="py-2 pr-4">{item.reason}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {item.source === "auto" ? "Tự động" : "Quản trị"}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">{item.hours} giờ</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <SiteFooter showPhotoCredit={false} />
      </main>
    </>
  );
}
