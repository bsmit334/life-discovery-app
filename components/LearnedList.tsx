"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Learned } from "@/lib/taste";
import Icon from "./Icon";

const amount = (l: Learned) => (l.more ? (l.strong ? "a lot more" : "a bit more") : l.strong ? "a lot less" : "a bit less");

/** What Lively has picked up from what someone does, for them to see and take back. Only they ever see it. */
export default function LearnedList({ initial }: { initial: Learned[] }) {
  const [list, setList] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function forget(l: Learned) {
    setBusy(true);
    setMsg("");
    try {
      setList(await call<Learned[]>("/api/preferences/forget", { key: l.key }));
      setMsg(`Forgot ${l.label}.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="panel stack" id="learned">
      <h2>What Lively has learned</h2>
      <p className="muted" style={{ margin: 0 }}>From what you open, save, plan, try, like and skip. It decides what you see first, and it fades over a few months. Only you can see it. Remove anything that isn&apos;t you.</p>
      {list.length ? (
        <ul className="learned" style={{ marginTop: 12 }}>
          {list.map((l) => <li key={l.key}>{l.label} <span>{amount(l)}</span><button type="button" disabled={busy} aria-label={`Forget ${l.label}`} onClick={() => forget(l)}><Icon name="x" size={16} /></button></li>)}
        </ul>
      ) : <p className="muted small" style={{ margin: 0 }}>Nothing yet. Save a few things you like and it starts here.</p>}
      <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>
    </div>
  );
}
