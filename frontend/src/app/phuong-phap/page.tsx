import type { Metadata } from "next";
import Link from "next/link";
import type { HorizonKey } from "@/lib/api";
import { getScores } from "@/lib/api";
import { decimal, fullDate } from "@/lib/forecast";
import { SiteHeader } from "@/components/SiteHeader";
import { DataCutoffFigure } from "@/components/DataCutoffFigure";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Phương pháp dự báo — PM2.5 Hà Nội",
  description: "Nguồn dữ liệu, mô hình Ridge, cách tránh nhìn trước tương lai, cách chấm điểm và các hạn chế của trang dự báo PM2.5 Hà Nội.",
};

const HORIZONS: { key: HorizonKey; label: string }[] = [
  { key: "1", label: "Hôm nay" },
  { key: "2", label: "Ngày mai" },
  { key: "3", label: "Ngày kia" },
  { key: "4", label: "3 ngày nữa" },
];

export default async function PhuongPhapPage() {
  const scores = await getScores();
  const bt = scores.backtest;
  const btToday = bt.horizons["1"];

  const btDays = btToday.days;
  const btTotalOver50 =
    btToday.models.ridge.over50_hit + btToday.models.ridge.over50_missed;
  const btRidgeHit = btToday.models.ridge.over50_hit;
  const btRidgeMissed = btToday.models.ridge.over50_missed;
  const btPersistHit = btToday.models.persistence.over50_hit;

  return (
    <>
      <SiteHeader activePath="/phuong-phap" />
      <main id="noi-dung" className="mx-auto flex max-w-[90rem] flex-col gap-8 px-3 pb-6 pt-6 md:px-6 md:pt-8 xl:px-8">
        <header className="max-w-[68ch]">
          <h1 className="m-0 text-[clamp(1.625rem,1.2rem+1.8vw,2.375rem)] leading-[1.18] font-bold tracking-[-0.02em] text-ink">
            Cách dự báo và giới hạn
          </h1>
          <p className="mt-2.5 mb-0 text-base leading-relaxed text-ink-2">
            Trang này hiển thị số đo thật hôm nay và dự báo bụi mịn PM2.5 trung bình cả ngày tại một
            trạm đo ở Hà Nội cho hôm nay và 3 ngày tới, rồi đặt kết quả cạnh số đo thật để ai cũng
            kiểm chứng được.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,68ch)_minmax(360px,468px)] xl:gap-12">
          <article className="flex max-w-[68ch] flex-col gap-7 text-base leading-[1.7] text-ink-2">
            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">Trang dự báo gì</h2>
              <p className="m-0">
                Con số chính là nồng độ PM2.5 trung bình cả ngày (đơn vị µg/m³) cho hôm nay và 3
                ngày tới (ngày mai, ngày kia và ngày thứ ba kể từ mai) tại một trạm đo duy nhất. Một
                trạm không đại diện cho cả thành phố Hà Nội: nơi khác có thể sạch hơn hoặc bụi hơn
                tùy gió và nguồn thải gần đó.
              </p>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">Dữ liệu đầu vào</h2>
              <p className="m-0">
                Số đo PM2.5 theo giờ lấy từ OpenAQ tại trạm Công viên Nhân Chính – Khuất Duy Tiến.
                Dự báo thời tiết lấy từ Open-Meteo. CAMS là mô hình khí quyển của châu Âu, không
                phải số đo thật, chỉ xuất hiện ở trang dữ liệu để đối chiếu. Những ngày trạm ghi nhận
                dưới 18 giờ đo hợp lệ sẽ không tính trung bình ngày.
              </p>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">Mô hình</h2>
              <p className="m-0">
                Trang dùng Ridge — một dạng hồi quy tuyến tính — học trên log của PM2.5, tách riêng
                một mô hình cho mỗi mốc ngày. Đầu vào gồm số đo hôm qua, hôm kia, trung bình 7 ngày,
                buổi tối hôm qua và sáng sớm ngày phát hành; nhiệt độ, độ ẩm, gió, mưa, áp suất được
                dự báo cho ngày cần đoán; và thời điểm trong năm. Mô hình được huấn luyện lại mỗi
                sáng trên dữ liệu mới nhất.
              </p>
              <p className="mt-3 mb-0">
                Đã thử mô hình phức tạp hơn là gradient boosting, nhưng cách đó bỏ sót gần hết ngày
                trên 50 µg/m³ từ tháng 3 đến tháng 9 và không chính xác hơn ở ngày mai, ngày kia.
              </p>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">
                Khoảng &ldquo;có thể từ … đến …&rdquo;
              </h2>
              <p className="tnum m-0">
                Mỗi ngày dự báo đi kèm một khoảng giá trị. Khoảng này lấy từ sai số khi thử trên dữ
                liệu quá khứ ({btDays} ngày, từ {fullDate(bt.from)} đến {fullDate(bt.to)}), rộng vừa
                đủ để chứa 8 trên 10 lần. Khi chạy thật có đạt như vậy không thì phải chờ đủ ngày mới
                biết.
              </p>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">
                Không nhìn trước tương lai
              </h2>
              <p className="m-0">
                Dự báo phát hành sáng nay chỉ dùng số đo tới 4 giờ sáng ngày phát hành và bản dự báo
                thời tiết đã có tại đúng thời điểm đó. Khi thử trên dữ liệu quá khứ cũng giữ nguyên
                nguyên tắc này: mỗi tháng mô hình chỉ học lại bằng dữ liệu trước tháng đó, không dùng
                thời tiết đo thật của ngày tương lai.
              </p>
              <div className="mt-4 xl:hidden">
                <DataCutoffFigure />
              </div>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">
                Cách chấm điểm và kiểm tra độc lập
              </h2>
              <p className="tnum m-0">
                Sau khi hết ngày, dự báo được so trực tiếp với số đo thật và với cách đoán đơn giản
                nhất là &ldquo;giống hôm qua&rdquo;. Những bản phát hành muộn sau 12 giờ trưa không
                được tính vào điểm. Dưới đây là sai số trung bình (MAE, đơn vị µg/m³) trong khoảng {btDays}{" "}
                ngày thử trên dữ liệu quá khứ (từ {fullDate(bt.from)} đến {fullDate(bt.to)}). Chi
                tiết chạy thật xem ở{" "}
                <Link href="/du-lieu" className="font-semibold underline">
                  trang dữ liệu
                </Link>
                .
              </p>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby="method-mae-caption"
                className="mt-3.5 overflow-x-auto border border-line bg-panel px-3 py-2.5 md:px-4"
              >
                <table className="tnum w-full border-collapse text-sm md:text-[0.9375rem]">
                  <caption id="method-mae-caption" className="sr-only">
                    Sai số trung bình MAE trên dữ liệu quá khứ theo bốn mốc dự báo, đơn vị µg/m³
                  </caption>
                  <thead>
                    <tr className="border-b border-line-strong text-left align-bottom text-ink">
                      <th scope="col" className="py-2 pr-2 font-bold md:pr-4">Mốc dự báo</th>
                      <th scope="col" className="py-2 pr-2 text-right font-bold md:pr-4">Mô hình của trang</th>
                      <th scope="col" className="py-2 text-right font-bold">Đoán giống hôm qua</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HORIZONS.map(({ key, label }) => {
                      const h = bt.horizons[key];
                      return (
                        <tr key={key} className="border-b border-line last:border-b-0 text-ink-2">
                          <td className="py-2 pr-2 font-semibold text-ink whitespace-nowrap md:pr-4">{label}</td>
                          <td className="py-2 pr-2 text-right font-semibold text-ink whitespace-nowrap md:pr-4">
                            {decimal(h.models.ridge.mae)} µg/m³
                          </td>
                          <td className="py-2 text-right whitespace-nowrap">
                            {decimal(h.models.persistence.mae)} µg/m³
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="mt-3.5 mb-0">
                Để không thể sửa lại dự báo sau khi đã biết kết quả, mỗi sáng bản dự báo được chép
                tự động vào nhánh <span className="font-semibold text-ink">forecast-log</span> trên
                GitHub kèm lịch sử thay đổi để bất kỳ ai cũng đối chiếu được:{" "}
                <a
                  href="https://github.com/I34cH/hanoi-pm25/tree/forecast-log"
                  className="break-words underline"
                >
                  github.com/I34cH/hanoi-pm25/tree/forecast-log
                </a>
                .
              </p>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">Hạn chế</h2>
              <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
                <li className="tnum">
                  <strong className="text-ink">Bỏ sót nhiều ngày ô nhiễm:</strong> trong {btDays}{" "}
                  ngày thử trên dữ liệu quá khứ ở mốc hôm nay, có {btTotalOver50} ngày PM2.5 vượt 50
                  µg/m³; mô hình bắt được {btRidgeHit} ngày và bỏ sót {btRidgeMissed} ngày (trong
                  khi đoán giống hôm qua bắt được {btPersistHit} ngày).
                </li>
                <li>
                  Chỉ dựa vào một trạm đo duy nhất nên không phản ánh khác biệt giữa các quận.
                </li>
                <li>
                  Khi dự báo thời tiết sai (nhất là hướng gió và mưa), dự báo bụi mịn cũng sai
                  theo.
                </li>
                <li>
                  AQI hiển thị trên trang tính riêng theo PM2.5 theo Quyết định 1459/QĐ-TCMT. Đây là
                  dự báo tham khảo phi thương mại, không phải cảnh báo sức khỏe chính thức.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="m-0 mb-2 text-lg font-bold text-ink">Nguồn dữ liệu</h2>
              <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
                <li>
                  Số đo PM2.5 theo giờ:{" "}
                  <a href="https://openaq.org" className="underline">
                    openaq.org
                  </a>
                </li>
                <li>
                  Dự báo thời tiết:{" "}
                  <a href="https://open-meteo.com" className="underline">
                    open-meteo.com
                  </a>
                </li>
                <li>
                  Mô hình khí quyển đối chiếu (CAMS):{" "}
                  <a href="https://atmosphere.copernicus.eu" className="underline">
                    atmosphere.copernicus.eu
                  </a>
                </li>
              </ul>
            </section>
          </article>

          <aside className="hidden xl:sticky xl:top-6 xl:block">
            <DataCutoffFigure />
          </aside>
        </div>

        <SiteFooter showPhotoCredit={false} />
      </main>
    </>
  );
}
