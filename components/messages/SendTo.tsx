"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import Icon from "../Icon";
import PeoplePicker, { type Person } from "./PeoplePicker";

/** "Send to": share an idea, post or plan to people in a message, with an optional note. */
export default function SendTo({ share, link, story, onClose, onDone }: { share: { kind: "activity" | "post" | "plan" | "story"; id: string }; link?: string; /** Offer "Add to your story" for this post. */ story?: string; onClose: () => void; onDone: (msg: string) => void }) {
  const [picked, setPicked] = useState<Person[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function send() {
    setBusy(true);
    setErr("");
    try {
      const r = await call<{ sent: string[]; failed: { username: string; error: string }[] }>("/api/messages/share", { usernames: picked.map((p) => p.username), share, note });
      if (r.failed.length && !r.sent.length) setErr(r.failed[0].error);
      else {
        onDone(r.failed.length ? `Sent to ${r.sent.length}. ${r.failed[0].error}` : r.sent.length === 1 ? `Sent to ${r.sent[0]}` : `Sent to ${r.sent.length} people`);
        onClose();
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2 style={{ margin: 0 }}>Send to</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        <PeoplePicker multi picked={picked} onPick={setPicked} />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a message..." maxLength={500} aria-label="Message" />
        {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
        <button className="btn primary block" disabled={!picked.length || busy} onClick={send}>{busy ? "Sending..." : picked.length > 1 ? "Send separately" : "Send"}</button>
        {story && <a className="btn block" href={`/stories/new?post=${story}`}>Add to your story</a>}
        {link && (
          <button className="btn block" onClick={async () => {
            await navigator.clipboard?.writeText(new URL(link, location.href).href).catch(() => {});
            onDone("Link copied");
            onClose();
          }}>Copy link</button>
        )}
      </div>
    </div>
  );
}
