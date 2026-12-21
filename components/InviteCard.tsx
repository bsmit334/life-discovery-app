"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";

/** Your personal invite link with a share button. Sharing it is counted (totals only). */
export default function InviteCard({ code, compact }: { code: string; compact?: boolean }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/join/${code}`;
  async function share() {
    call("/api/share", { kind: "invite" }).catch(() => {});
    const text = "I'm using Lively to find new things to try around the city. Join me:";
    if (navigator.share) {
      try { return await navigator.share({ title: "Join me on Lively", text, url }); } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }
  return (
    <div className={compact ? "stack" : "panel stack"} style={{ gap: 8 }}>
      {!compact && <h2 style={{ margin: 0 }}>Your invite link</h2>}
      <div className="invite-link"><code>{url}</code><button type="button" className="btn primary sm" onClick={share}>{copied ? "Copied" : "Share"}</button></div>
      {!compact && <p className="muted small" style={{ margin: 0 }}>When a friend joins from it, you&apos;ll get a notification so you can follow each other.</p>}
    </div>
  );
}
