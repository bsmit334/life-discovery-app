import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Lively · Discover what makes you excited to live",
  description: "Find hobbies, places, events and goals worth trying in London, Ontario.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#164a3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
