"use client";
import { useEffect } from "react";

/** Something broke while loading a page: say so plainly and offer a way forward. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    // An app left open while a new version went live asks for files that are gone. Loading the page again fixes it;
    // once a minute at most, so a real fault still shows this message.
    if (!/ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i.test(`${error.name} ${error.message}`)) return;
    try {
      const at = Number(sessionStorage.getItem("lively-reloaded") ?? 0);
      if (Date.now() - at < 60_000) return;
      sessionStorage.setItem("lively-reloaded", String(Date.now()));
      location.reload();
    } catch { /* storage blocked: the button below still works */ }
  }, [error]);
  return (
    <main className="lost">
      <a href="/" aria-label="Lively home"><img src="/brand/lively-logo.png" alt="Lively" className="lost-logo" /></a>
      <h1>That didn&apos;t load</h1>
      <p className="muted">Something went wrong on our side. Nothing you saved is lost. Try again in a moment.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="btn primary" onClick={() => reset()}>Try again</button>
        <a href="/home" className="btn">Go to Home</a>
      </div>
    </main>
  );
}
