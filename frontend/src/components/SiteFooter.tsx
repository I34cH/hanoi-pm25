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
    <footer className="flex flex-col gap-4">
      {accuracyText && (
        <p className="m-0 text-base text-ink-2">
          {accuracyText}{" "}
          <Link href="/du-lieu" className="underline">
            Xem trang dữ liệu
          </Link>
        </p>
      )}

      <div className="flex flex-col gap-2 border-t border-white/14 pt-3.5 text-sm leading-relaxed text-ink-3 md:flex-row md:items-baseline md:justify-between md:gap-6">
        <p className="m-0">
          Nguồn: OpenAQ, Open-Meteo, CAMS. AQI tính riêng theo PM2.5 (Quyết định 1459/QĐ-TCMT).
          Dự báo tham khảo, không phải cảnh báo chính thức.
        </p>
        {showPhotoCredit && (
          <p className="m-0">
            Ảnh tư liệu: &ldquo;Hanoi skyline with Ba Vi Mountain&rdquo; của Quangnlnhe182394, giấy
            phép CC0 (Miền công cộng),{" "}
            <a
              href="https://commons.wikimedia.org/wiki/File:Hanoi_skyline_with_Ba_Vi_Mountain.jpg"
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
