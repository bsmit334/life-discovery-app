"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { copyText } from "@/lib/share";

/**
 * "My first ___": a small celebration after trying something new. Nothing is shared or saved
 * until the person taps Make my card; the picture can then go to any app via the share sheet.
 */
export default function FirstCardMaker({ label: initial, activityId, onClose }: { label: string; activityId?: string; onClose: () => void }) {
  const [label, setLabel] = useState(initial);
  const [showName, setShowName] = useState(false);
  const [card, setCard] = useState<{ id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function make() {
    setBusy(true);
    setMsg("");
    try {
      setCard(await call<{ id: string }>("/api/firsts", { label, activityId, showName }));
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }

  const pageUrl = card ? `${window.location.origin}/f/${card.id}` : "";
  const imageUrl = card ? `/api/firsts/${card.id}/image` : "";

  async function share() {
    const text = `My first ${label}`;
    try {
      const blob = await fetch(imageUrl).then((r) => r.blob());
      const file = new File([blob], "my-first.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: text, text: `${text}. Found it on Lively.` });
      if (navigator.share) return await navigator.share({ title: text, url: pageUrl });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    setMsg((await copyText(pageUrl)) ? "Link copied." : `Copy this link: ${pageUrl}`);
  }

  if (card) {
    return (
      <div className="stack">
        <div className="first-card"><img src={imageUrl} alt={`My first ${label}`} /></div>
        <div className="row">
          <button className="btn primary" onClick={share}>Share</button>
          <a className="btn" href={imageUrl} download="my-first.png">Save picture</a>
          <button className="btn" onClick={onClose}>Done</button>
        </div>
        {msg && <p className="muted small">{msg}</p>}
        <p className="muted small">Anyone with the link can see this card. You can delete it from the card's page.</p>
      </div>
    );
  }

  return (
    <div className="stack">
      <h2 style={{ marginBottom: 0 }}>That was a first. Nice.</h2>
      <p className="muted small">Make a card to remember it, or to show your friends. Edit the words if you like.</p>
      <div className="first-preview">
        <div className="kicker">MY FIRST</div>
        <input value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} aria-label="My first..." />
      </div>
      <label className="row" style={{ fontWeight: 400, flexWrap: "nowrap", margin: 0 }}>
        <input type="checkbox" style={{ width: "auto" }} checked={showName} onChange={(e) => setShowName(e.target.checked)} />
        Show my first name on the card
      </label>
      {msg && <p className="error">{msg}</p>}
      <div className="row">
        <button className="btn primary" disabled={busy || !label.trim()} onClick={make}>Make my card</button>
        <button className="btn" onClick={onClose}>Not now</button>
      </div>
    </div>
  );
}
