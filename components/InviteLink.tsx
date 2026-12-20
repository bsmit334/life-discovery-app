"use client";
import { useEffect, useState } from "react";

/** The private link for a plan or shared board. Anyone with it can see the name and join. */
export default function InviteLink({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}${path}`;
  async function share() {
    if (navigator.share) {
      try {
        return await navigator.share({ title, text: `${title} on Lively. Are you in?`, url });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="stack">
      <div className="invite-link">
        <code>{url}</code>
        <button className="btn primary sm" onClick={share}>{copied ? "Copied" : "Share link"}</button>
      </div>
      <p className="muted small" style={{ margin: "6px 0 0 4px" }}>Anyone with this link who has a Lively account can join. Send it by text or any app.</p>
    </div>
  );
}
