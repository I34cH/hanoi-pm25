import Link from "next/link";

export type SiteFooterProps = {
  accuracyText?: string;
  showPhotoCredit?: boolean;
};

export function SiteFooter({
  accuracyText,
  showPhotoCredit = true,
}: SiteFooterProps) {
  return (
    <footer className="flex flex-col gap-3.5 pb-16 md:pb-16">
      {accuracyText && (
        <p className="m-0 text-base text-ink-2">
          {accuracyText}{" "}
          <Link href="/du-lieu" className="font-semibold underline">
            Xem trang dữ liệu
          </Link>
        </p>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-4 text-sm leading-relaxed text-ink-3 md:flex-row md:items-baseline md:justify-between md:gap-8">
        <p className="m-0">
          Nguồn: OpenAQ, Open-Meteo, CAMS. AQI tính riêng theo PM2.5 (Quyết định 1459/QĐ-TCMT).
          Dự báo tham khảo, không phải cảnh báo chính thức.
        </p>
        {showPhotoCredit && (
          <p className="m-0">
            Ảnh tư liệu: &ldquo;Panorama-hanoi&rdquo; (Hồ Tây, Hà Nội) của Alex 69200 vx, giấy
            phép CC BY-SA 4.0,{" "}
            <a
              href="https://commons.wikimedia.org/wiki/File:Panorama-hanoi.jpg"
              className="underline"
            >
              Wikimedia Commons
            </a>
            .
          </p>
        )}
      </div>
    </footer>
  );
}
