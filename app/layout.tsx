import "./globals.css";
import type { Metadata, Viewport } from "next";

// Absolute links for link previews (og:image). Vercel sets VERCEL_PROJECT_PRODUCTION_URL.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Lively · Discover what makes you excited to live",
  description: "Find hobbies, places, events and goals worth trying in London, Ontario.",
  openGraph: { siteName: "Lively", type: "website", images: [{ url: "/brand/icon-512.png", width: 512, height: 512 }] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#164a3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
