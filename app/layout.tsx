// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Noto_Sans_JP } from "next/font/google";
import "./kui.css";
import "./globals.css";
import "./kaisetsu.css";

const noto = Noto_Sans_JP({ subsets: ["latin"], weight: ["500", "700", "800"], display: "swap", variable: "--jp" });

export const metadata: Metadata = { title: "DouConMonLis｜道コン問リス" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={noto.variable}>
      <body>{children}</body>
    </html>
  );
}
