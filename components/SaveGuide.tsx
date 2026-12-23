"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import SendTo from "./messages/SendTo";
import { shareLink, shareMessage } from "@/lib/share";

/** Save a whole guide to your Life Board (guests sign up first, then come back), and share it. */
export default function SaveGuide({ id, title, guest, count }: { id: string; title: string; guest: boolean; count: number }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [board, setBoard] = useState<string | undefined>();
  const [msg, setMsg] = useState("");
  async function save() {
    setState("busy");
    setMsg("");
    try {
      const r = await call<{ saved: number; boardId?: string }>(`/api/guides/${id}/save`);
      setBoard(r.boardId);
      setState("done");
    } catch (e) {
      setMsg((e as Error).message);
      setState("idle");
    }
  }
  const [sending, setSending] = useState(false);
  async function share() {
    if (!guest) return setSending(true);
    const url = `${window.location.origin}/g/${id}`;
    const r = await shareLink(url, title, `${title} on Lively`);
    setMsg(shareMessage(r, url));
  }
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        {guest ? (
          <Link href={`/signup?next=${encodeURIComponent(`/g/${id}`)}`} className="btn primary">Save all {count} to my Life Board</Link>
        ) : state === "done" ? (
          <Link href={board ? `/board?b=${board}` : "/board"} className="btn primary">Saved. Open my Life Board</Link>
        ) : (
          <button className="btn primary" disabled={state === "busy"} onClick={save}>{state === "busy" ? "Saving…" : `Save all ${count} to my Life Board`}</button>
        )}
        <button className="btn" onClick={share}>Share</button>
      </div>
      {sending && <SendTo share={{ kind: "guide", id }} link={`/g/${id}`} text={`${title} on Lively`} onClose={() => setSending(false)} onDone={setMsg} />}
      {msg && <p className="muted small" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
