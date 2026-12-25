import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dự báo PM2.5 Hà Nội",
  description: "Dự báo bụi mịn PM2.5 ở Hà Nội cho 3 ngày, đặt cạnh số đo thật.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
