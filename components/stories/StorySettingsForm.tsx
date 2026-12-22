"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Replies, StorySettings } from "@/lib/stories";
import PeoplePicker, { type Person } from "../messages/PeoplePicker";
import { saveList } from "./StoryMaker";

const REPLIES: [Replies, string, string][] = [["everyone", "Everyone who can see it", "Replies arrive in your messages."], ["friends", "Friends", "People you follow who follow you back."], ["off", "Nobody", "People can still like your story."]];
const LISTS = [
  { id: "close", title: "Close friends", hint: "Share a story with just these people." },
  { id: "hidden", title: "Hide my stories from", hint: "They won't see any of your stories or story highlights." },
  { id: "muted", title: "Muted", hint: "Their stories don't show up in your row." },
] as const;

/** Who can reply, your private lists, and the archive. */
export default function StorySettingsForm({ initial }: { initial: StorySettings }) {
  const [s, setS] = useState(initial);
  const [edit, setEdit] = useState<null | (typeof LISTS)[number]["id"]>(null);
  const [picked, setPicked] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const save = async (p: { replies?: Replies; archive?: boolean }) => {
    const was = s;
    setS({ ...s, ...p });
    try { await call("/api/stories/settings", p, "PATCH"); setMsg("Saved"); } catch (e) { setS(was); setMsg((e as Error).message); }
  };
  return (
    <div className="stack">
      {!s.available && <p className="notice">Story settings switch on after a quick database update.</p>}
      <div className="panel stack">
        <h2>Who can reply</h2>
        <div className="vis-options">{REPLIES.map(([id, label, hint]) => <button key={id} className={`vis-option ${s.replies === id ? "on" : ""}`} aria-pressed={s.replies === id} disabled={!s.available} onClick={() => save({ replies: id })}><b>{label}</b><span className="muted small">{hint}</span></button>)}</div>
      </div>
      {LISTS.map((l) => (
        <div key={l.id} className="panel stack">
          <div className="row between"><h2 style={{ margin: 0 }}>{l.title}</h2>{edit !== l.id && <button className="btn sm" disabled={!s.available} onClick={() => { setEdit(l.id); setPicked(s[l.id]); setMsg(""); }}>Edit</button>}</div>
          <p className="muted small" style={{ margin: 0 }}>{l.hint} They&apos;re never told.</p>
          {edit === l.id ? (
            <>
              <PeoplePicker multi picked={picked} onPick={setPicked} />
              <div className="row"><button className="btn primary" disabled={busy} onClick={async () => {
                setBusy(true);
                try { await saveList(l.id, s[l.id], picked); setS({ ...s, [l.id]: picked as StorySettings["close"] }); setEdit(null); setMsg("Saved"); } catch (e) { setMsg((e as Error).message); }
                setBusy(false);
              }}>Save</button><button className="btn" onClick={() => setEdit(null)}>Cancel</button></div>
            </>
          ) : <p style={{ margin: 0 }}>{s[l.id].length ? s[l.id].map((p) => p.username).join(", ") : <span className="muted">Nobody</span>}</p>}
        </div>
      ))}
      <div className="panel">
        <label className="ce-row ce-switch" style={{ margin: 0 }}>
          <span><b>Keep photo stories in my archive</b><span className="muted small" style={{ display: "block" }}>Only you can see them. Turning this off affects new stories; delete old ones from the archive. Videos aren&apos;t kept, unless you add them to a highlight.</span></span>
          <input type="checkbox" role="switch" checked={s.archive} disabled={!s.available} onChange={(e) => save({ archive: e.target.checked })} />
        </label>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
