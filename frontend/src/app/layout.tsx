import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dự báo PM2.5 Hà Nội",
  description: "Số đo thật hôm nay và dự báo bụi mịn PM2.5 ở Hà Nội cho 3 ngày tới.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-page font-sans text-base text-ink antialiased">
        <a
          href="#noi-dung"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-accent-strong focus:px-4 focus:py-2.5 focus:font-bold focus:text-photo-ink focus:no-underline"
        >
          Bỏ qua đến nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
