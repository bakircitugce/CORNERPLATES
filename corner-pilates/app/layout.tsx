import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CORNER Pilates",
  description: "Ders rezervasyonu, yoklama ve gelişim takibi",
  appleWebApp: { capable: true, title: "CORNER", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#FF5A5F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
