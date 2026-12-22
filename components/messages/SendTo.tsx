"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import type { GroupRow } from "@/lib/groupChats";
import type { ShareKind } from "@/lib/messages";
import Icon from "../Icon";
import { Faces } from "./bits";
import PeoplePicker, { type Person } from "./PeoplePicker";

/** "Send to": share an idea, post or plan to people or group chats, with an optional note. */
export default function SendTo({ share, link, story, onClose, onDone }: { share: { kind: ShareKind; id: string }; link?: string; /** Offer "Add to your story" for this post. */ story?: string; onClose: () => void; onDone: (msg: string) => void }) {
  const [picked, setPicked] = useState<Person[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [pickedGroups, setPickedGroups] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/messages").then((r) => (r.ok ? r.json() : null)).then((j) => setGroups(((j?.groups ?? []) as GroupRow[]).filter((g) => !g.isRequest).slice(0, 12))).catch(() => {});
  }, []);
  async function send(newGroup = false) {
    setBusy(true);
    setErr("");
    try {
      const r = await call<{ sent: string[]; groups: number; failed: { username: string; error: string }[] }>("/api/messages/share", { usernames: picked.map((p) => p.username), groupIds: pickedGroups, newGroup, share, note });
      const n = r.sent.length + (r.groups ?? 0);
      if (r.failed.length && !n) setErr(r.failed[0].error);
      else {
        const to = newGroup ? "Sent to your new group" : n === 1 ? `Sent to ${r.sent[0] ?? groups.find((g) => pickedGroups.includes(g.id))?.name ?? "your group"}` : `Sent to ${n} chats`;
        onDone(r.failed.length ? `${to}. ${r.failed[0].error}` : to);
        onClose();
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  const chats = picked.length + pickedGroups.length;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2 style={{ margin: 0 }}>Send to</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {groups.length > 0 && (
          <div className="gc-strip" aria-label="Your group chats">
            {groups.map((g) => {
              const on = pickedGroups.includes(g.id);
              return (
                <button key={g.id} type="button" aria-pressed={on} onClick={() => setPickedGroups(on ? pickedGroups.filter((x) => x !== g.id) : [...pickedGroups, g.id])}>
                  <span className="gc-pick"><Faces people={g.faces} size={52} />{on && <span className="dm-check on"><Icon name="check" size={14} /></span>}</span>
                  <span className="ellipsis small">{g.name}</span>
                </button>
              );
            })}
          </div>
        )}
        <PeoplePicker multi picked={picked} onPick={setPicked} />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a message..." maxLength={500} aria-label="Message" />
        {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
        <button className="btn primary block" disabled={!chats || busy} onClick={() => send()}>{busy ? "Sending..." : chats > 1 ? "Send separately" : "Send"}</button>
        {picked.length > 1 && !pickedGroups.length && <button className="btn block" disabled={busy} onClick={() => send(true)}>Send in a new group chat</button>}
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
