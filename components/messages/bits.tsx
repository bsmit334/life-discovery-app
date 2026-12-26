"use client";
// Pieces shared by one-to-one chats and group chats.
import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Message, SharedCard } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";
import When from "../When";

/** Session storage key: who couldn't be added to a group that was just made. */
export const GROUP_NOTE = "lively-group-note";

const ICONS: Partial<Record<SharedCard["kind"], string>> = { plan: "calendar", schedule: "calendar", event: "calendar", cityEvent: "calendar", post: "image", story: "image", profile: "user", guide: "pin", board: "board", swipe: "stack", year: "spark" };

export function Card({ s }: { s: SharedCard }) {
  return (
    <Link href={s.url} className="dm-card">
      {s.image ? <img src={smallPhoto(s.image, 480)} alt="" loading="lazy" /> : <span className="dm-card-ph"><Icon name={ICONS[s.kind] ?? "spark"} size={26} /></span>}
      <span className="dm-card-text"><b>{s.title}</b>{s.subtitle && <span className="muted small">{s.subtitle}</span>}</span>
    </Link>
  );
}

const dayAndTime = (iso: string, timeZone?: string) => {
  const d = new Date(iso);
  const dayOf = (x: Date) => x.toLocaleDateString("en-CA", { timeZone });
  if (dayOf(d) === dayOf(new Date())) return d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone });
  return d.toLocaleString("en-CA", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone });
};
/** When a message was sent, over the messages. */
export const dayLabel = (iso: string) => <When iso={iso} show={dayAndTime} />;

/** Tell the curators about one message. */
export function ReportMessage({ m, name, blocked, onClose, onDone, onBlock }: { m: Message; name: string; blocked: boolean; onClose: () => void; onDone: (msg: string) => void; onBlock: () => void }) {
  const [reason, setReason] = useState("");
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <h2>Report message</h2>
        <p className="muted">Harassment, spam, a scam or something that feels unsafe? A curator will see this one message and your reason, nothing else from your chat. If you're in danger, call 911.</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong? (optional)" maxLength={500} />
        <div className="row">
          <button className="btn dark" onClick={async () => {
            try {
              await call(`/api/messages/m/${m.id}`, { action: "report", reason });
              onClose();
              onDone("Thanks. A curator will review it");
            } catch (e) {
              onDone((e as Error).message);
            }
          }}>Send report</button>
          <button className="btn" onClick={onClose}>Cancel</button>
          {!blocked && <button className="btn danger" onClick={() => { onClose(); onBlock(); }}>Block {name}</button>}
        </div>
      </div>
    </div>
  );
}

/** Two overlapping faces for a group. */
export function Faces({ people, size }: { people: { username: string; name: string; avatarUrl?: string }[]; size: number }) {
  if (people.length < 2) return people[0] ? <Avatar p={people[0]} size={size} /> : <span className="avatar" style={{ width: size, height: size }}><Icon name="people" size={Math.round(size * 0.5)} /></span>;
  const s = Math.round(size * 0.7);
  return (
    <span className="gc-faces" style={{ width: size, height: size }}>
      <Avatar p={people[0]} size={s} />
      <Avatar p={people[1]} size={s} />
    </span>
  );
}
