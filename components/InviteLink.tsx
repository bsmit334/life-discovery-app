"use client";
import { useEffect, useState } from "react";
import { shareLink } from "@/lib/share";

/** The private link for a plan or shared board. Anyone with it can see the name and join. */
export default function InviteLink({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}${path}`;
  async function share() {
    // If neither sharing nor copying works, the link is already on screen to copy by hand.
    if ((await shareLink(url, title, `${title} on Lively. Are you in?`)) !== "copied") return;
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
