"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { StackRow } from "@/lib/swipeKinds";
import Icon from "../Icon";
import SendTo from "../messages/SendTo";

/** Turns the cards in front of you into a stack and asks who to send it to. */
export function useSendStack(cards: string[], group: string | undefined, say: (m: string) => void) {
  const router = useRouter();
  const [stack, setStack] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    try { setStack(await call("/api/swipe/stacks", { cards })); } catch (e) { say((e as Error).message); }
    setBusy(false);
  }
  const sheet = stack && (
    <SendTo share={{ kind: "swipe", id: stack.id }} link={stack.url} group={group}
      onDone={(m) => { say(m); router.push(`/swipe/${stack.id}`); }}
      // Closed without sending: the stack page still has the link to share, so nothing is lost.
      onClose={() => { setStack(null); router.push(`/swipe/${stack.id}`); }} />
  );
  return { start, busy, sheet };
}

const status = (r: StackRow) =>
  r.ended ? (r.matches ? `${r.matches} ${r.matches === 1 ? "match" : "matches"}` : "Closed")
    : !r.done ? "Your turn to swipe" : r.matches ? `${r.matches} ${r.matches === 1 ? "match" : "matches"}` : r.people > 1 ? (r.finished ? "No matches yet" : "Waiting for them to swipe") : "Send them the link";

export function StackRows({ stacks }: { stacks: StackRow[] }) {
  return (
    <div className="sw-list">
      {stacks.map((r) => (
        <Link key={r.id} href={`/swipe/${r.id}`} className="sw-row">
          {r.photo && <img src={r.photo} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <span><b className="ellipsis">{r.title}</b><span className="muted small">{status(r)}</span></span>
          <Icon name="right" size={18} />
        </Link>
      ))}
    </div>
  );
}

export default function FriendsSheet({ stacks, onStart, busy, onClose }: { stacks: StackRow[]; onStart: () => void; busy: boolean; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Swipe with friends</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        <p className="muted" style={{ margin: "4px 0 0" }}>Send these cards to a friend or a group chat. When two or more of you say yes to the same thing, you all see it and can pick a night. Nobody sees what you skipped.</p>
        <button className="btn primary block" disabled={busy} onClick={onStart}>{busy ? "Getting it ready..." : "Send these cards"}</button>
        {stacks.length > 0 && <><h3 style={{ margin: "18px 0 0" }}>Your stacks</h3><StackRows stacks={stacks} /></>}
      </div>
    </div>
  );
}
