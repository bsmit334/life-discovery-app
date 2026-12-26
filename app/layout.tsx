import "./globals.css";
import "./search.css";
import "./stories.css";
import "./own.css";
import "./music.css";
import "./profile-design.css";
import "./board-customize.css";
import "./board-layouts.css";
import "./accounts.css";
import "./trips.css";
import "./more.css";
import "./journal.css";
import "./books.css";
import "./board-sharing.css";
import "./photo-notes.css";
import "./devices.css";
import type { Metadata, Viewport } from "next";
import PhotoGuard from "@/components/PhotoGuard";
import PwaSetup from "@/components/PwaSetup";
import PageChrome from "@/components/PageChrome";
import SaveSheet from "@/components/SaveSheet";
import LiveBanner from "@/components/LiveBanner";
import InstallTip from "@/components/InstallTip";
import { APP_VERSION } from "@/lib/version";
import { siteUrl } from "@/lib/siteUrl";

// iPhone launch screens, one per screen size (portrait). iOS only shows a splash when one matches the
// phone exactly, so each entry pairs the CSS size and pixel ratio with its image in public/splash.
const SPLASH: [w: number, h: number, ratio: number][] = [
  [440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2], [320, 568, 2],
];

export const metadata: Metadata = {
  title: "Lively · Discover what makes you excited to live",
  description: "Find hobbies, places, events and goals worth trying in London and Toronto, Ontario.",
  applicationName: "Lively",
  appleWebApp: {
    capable: true,
    title: "Lively",
    statusBarStyle: "default",
    startupImage: SPLASH.map(([w, h, r]) => ({
      url: `/splash/splash-${w * r}x${h * r}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
  // Next writes the newer mobile-web-app-capable tag; older iPhones still look for the Apple one.
  other: { "apple-mobile-web-app-capable": "yes" },
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: "Lively", type: "website", images: [{ url: "/brand/lively-logo.png" }] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#164a3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-version={APP_VERSION}>
      <body>
        <PageChrome />
        {children}
        <PhotoGuard />
        <SaveSheet />
        <LiveBanner />
        <InstallTip />
        <PwaSetup />
      </body>
    </html>
  );
}
