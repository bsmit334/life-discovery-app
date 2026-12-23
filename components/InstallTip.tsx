"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// "Add Lively to your Home Screen": a small card for phone visitors who are still in the browser.
// iPhone Safari has no install button a site can trigger, so we show the three taps instead.
// Android Chrome gives us an install prompt, so there it is one button.

const KEY = "lively-install-tip";
// Not on Home: it opens with a video there, and nothing may cover YouTube's player.
const SHOW_ON = ["/", "/discover", "/events", "/guide"];

type Platform = "ios" | "ios-inapp" | "android" | null;

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function isStandalone() {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;
}

function detect(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|LinkedInApp|Twitter|GSA\//.test(ua) ? "ios-inapp" : "ios";
  if (/Android/.test(ua)) return "android";
  return null;
}

/** The iOS share icon (a box with an arrow going up), drawn so the steps match what people see. */
function ShareGlyph() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 20" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "-3px", margin: "0 2px" }}>
      <path d="M8 1v12M4 5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 8H2.5A1.5 1.5 0 0 0 1 9.5v8A1.5 1.5 0 0 0 2.5 19h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 13.5 8H11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function IosSteps() {
  return (
    <ol className="install-steps">
      <li>Tap the Share button <ShareGlyph /> in Safari's toolbar.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
      <li>Tap <b>Add</b>. Lively opens full screen, like any other app.</li>
    </ol>
  );
}

function useInstall() {
  const [platform, setPlatform] = useState<Platform>(null);
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    setPlatform(detect());
    setInstalled(isStandalone());
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setPrompt(null);
  };
  return { platform, installed, prompt, install };
}

/** Floating tip, shown once a few seconds into a visit, until the person adds the app or closes it. */
export default function InstallTip() {
  const path = usePathname();
  const { platform, installed, prompt, install } = useInstall();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try { dismissed = !!localStorage.getItem(KEY); } catch {}
    if (dismissed) return;
    const t = setTimeout(() => setReady(true), 4000);
    return () => clearTimeout(t);
  }, []);
  const close = () => {
    setReady(false);
    try { localStorage.setItem(KEY, String(Date.now())); } catch {}
  };
  if (!ready || installed || !SHOW_ON.includes(path)) return null;
  if (platform === "android" && !prompt) return null;
  if (!platform) return null;

  return (
    <div className={`install-tip ${path === "/" ? "no-nav" : ""}`} role="dialog" aria-label="Add Lively to your Home Screen">
      <img src="/apple-icon.png" alt="" className="install-icon" />
      <div className="install-body">
        <b>Add Lively to your Home Screen</b>
        {platform === "android" ? (
          <p>Open it in one tap, full screen, like a normal app.</p>
        ) : platform === "ios-inapp" ? (
          <p>Open this page in Safari first (use the menu and choose Open in Safari), then tap Share and Add to Home Screen.</p>
        ) : open ? (
          <IosSteps />
        ) : (
          <p>Open it in one tap, full screen, like a normal app.</p>
        )}
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          {platform === "android" && <button className="btn primary sm" onClick={() => install().then(close)}>Install</button>}
          {platform === "ios" && !open && <button className="btn primary sm" onClick={() => setOpen(true)}>Show me how</button>}
          <button className="btn sm" onClick={close}>{open ? "Got it" : "Not now"}</button>
        </div>
      </div>
      <button className="install-x" onClick={close} aria-label="Close">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m5.6 4.2 6.4 6.4 6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z" /></svg>
      </button>
    </div>
  );
}

/** Settings panel: always-available steps, or a note that they're already using the app. */
export function GetAppPanel() {
  const { platform, installed, prompt, install } = useInstall();
  return (
    <div className="panel stack">
      <h2>Lively on your phone</h2>
      {installed ? (
        <p className="muted" style={{ margin: 0 }}>You're using the Lively app from your Home Screen. You're all set.</p>
      ) : platform === "android" && prompt ? (
        <>
          <p className="muted" style={{ margin: 0 }}>Add Lively to your Home Screen to open it in one tap, full screen.</p>
          <button className="btn dark" onClick={install}>Install Lively</button>
        </>
      ) : (
        <>
          <p className="muted" style={{ margin: 0 }}>On iPhone, open Lively in Safari, then:</p>
          <IosSteps />
          <p className="muted small" style={{ margin: 0 }}>On Android, open the Chrome menu and tap Add to Home screen or Install app. You'll log in once inside the app; after that it keeps you signed in.</p>
        </>
      )}
    </div>
  );
}
