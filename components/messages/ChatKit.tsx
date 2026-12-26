"use client";
// What one-to-one and group chats share around their messages: keeping the list up to date, the menu on a
// message, the pinned line at the top, and the sheets a message can open.
import { copyText } from "@/lib/share";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { EDIT_MINUTES, isReaction, REACTIONS, type ChatFile } from "@/lib/chatKinds";
import type { Message, Pinned } from "@/lib/messages";
import Icon from "../Icon";
import { dayLabel } from "./bits";
import type { Answering } from "./Composer";
import { Reaction, Viewer, type BodyActions } from "./MessageBody";
import SendTo from "./SendTo";
import { PlanSheet, type PlanSeed } from "./sheets";

/** Newer copies win, so a message that was edited, unsent or voted on a moment ago updates too. */
export function merge<M extends Message>(cur: M[], add: M[]): M[] {
  if (!add.length) return cur;
  const byId = new Map(cur.map((m) => [m.id, m]));
  for (const m of add) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
/** The latest thing we know about: ask for anything after this. */
export const cursorOf = (list: Message[]) => list.reduce<string | undefined>((max, m) => [max, m.createdAt, m.changedAt].filter((x): x is string => !!x).sort().at(-1), undefined);

/** Stay at the newest message while you're there, and leave you be when you've scrolled up to read. Your own always shows. */
export function useStick(list: Message[]) {
  const body = useRef<HTMLDivElement>(null);
  const low = useRef(true);
  const last = list.at(-1);
  const seen = useRef<string | undefined>(undefined);
  const down = () => { const b = body.current; if (b) b.scrollTop = b.scrollHeight; };
  useLayoutEffect(() => {
    if (low.current || (last?.mine && last.id !== seen.current)) down();
    seen.current = last?.id;
  });
  useEffect(() => {
    const b = body.current;
    if (!b) return;
    const onScroll = () => { low.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; };
    const size = new ResizeObserver(() => { if (low.current) down(); });
    b.addEventListener("scroll", onScroll, { passive: true });
    size.observe(b);
    return () => { b.removeEventListener("scroll", onScroll); size.disconnect(); };
  }, []);
  return body;
}

const jump = (id: string) => {
  const el = document.getElementById(`m-${id}`);
  if (!el) return false;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("dm-found");
  setTimeout(() => el.classList.remove("dm-found"), 1600);
  return true;
};

export function PinnedBar({ pinned, onUnpin }: { pinned: Pinned[]; onUnpin: (id: string) => void }) {
  const [at, setAt] = useState(0);
  const p = pinned[at % Math.max(1, pinned.length)];
  if (!p) return null;
  return (
    <div className="dm-pin">
      <button type="button" onClick={() => { jump(p.id); setAt((n) => (n + 1) % pinned.length); }}><Icon name="tack" size={16} /><span className="ellipsis"><b>{p.mine ? "You" : p.name}</b> {p.preview}</span>{pinned.length > 1 && <span className="muted small">{(at % pinned.length) + 1} of {pinned.length}</span>}</button>
      <button type="button" className="icon-btn" onClick={() => onUnpin(p.id)} aria-label="Unpin this message"><Icon name="x" size={14} /></button>
    </div>
  );
}

/**
 * Everything a chat needs for replies, edits, plans and photos. `refresh` fetches what changed. `who` is who a
 * plan made here goes to.
 */
export function useChatKit({ api, refresh, flash, to, nightUrl }: { api: string; refresh: () => Promise<void>; flash: (m: string) => void; to: { group?: string; person?: string }; nightUrl?: string }) {
  const [replying, setReplying] = useState<Answering | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [view, setView] = useState<{ files: ChatFile[]; at: number } | null>(null);
  const [plan, setPlan] = useState<{ seed: PlanSeed; poll?: string } | null>(null);
  const [passOn, setPassOn] = useState<Message | null>(null);

  const act = useCallback(async (data: Record<string, unknown>, url: string) => {
    try {
      const r = await call(url, data);
      await refresh();
      return r ?? {};
    } catch (e) {
      flash((e as Error).message);
      return null;
    }
  }, [refresh, flash]);
  const actions: BodyActions = {
    act, plan: (seed, poll) => setPlan({ seed, poll }), open: (files, at) => setView({ files, at }),
    jump: (id) => { if (!jump(id)) flash("That message is further back"); },
  };
  const sheets = (
    <>
      {view && <Viewer files={view.files} at={view.at} onClose={() => setView(null)} />}
      {passOn?.share && <SendTo share={{ kind: passOn.share.kind, id: passOn.share.id }} onClose={() => setPassOn(null)} onDone={flash} />}
      {plan && <PlanSheet seed={plan.seed} to={to} nightUrl={plan.poll ? undefined : nightUrl} onClose={() => setPlan(null)} onDone={async (planId, needsCard) => {
        if (needsCard) await call(api, { share: { kind: "plan", id: planId } });
        // The plan is made and sent either way, so a poll that ended meanwhile isn't a reason to stop.
        if (plan.poll) await call(`/api/messages/m/${plan.poll}`, { action: "planned", planId }).catch(() => {});
        await refresh();
      }} />}
    </>
  );
  return { replying, setReplying, editing, setEditing, setPassOn, setPlan, quiet: () => { setReplying(null); setEditing(null); }, act, actions, sheets };
}
export type ChatKit = ReturnType<typeof useChatKit>;

/** The menu on one message: react, reply, and what you can do with it. `children` are the chat's own extra lines. */
export function MessageMenu({ m, name, extras, canWrite, kit, flash, onUnsend, onReport, onClose, children }: {
  m: Message; name: string; extras: boolean; /** Reacting and replying need a chat you can write in. */ canWrite: boolean; kit: ChatKit; flash: (t: string) => void;
  onUnsend: () => void; onReport: () => void; onClose: () => void; children?: React.ReactNode;
}) {
  const [emoji, setEmoji] = useState("");
  const api = `/api/messages/m/${m.id}`;
  const react = (kind: string) => { onClose(); kit.act({ action: "react", kind }, api); };
  const mine = m.reactions?.find((r) => r.mine)?.kind;
  const go = (fn: () => void) => () => { onClose(); fn(); };
  const editable = extras && canWrite && m.mine && !!m.body && Date.now() - new Date(m.createdAt).getTime() < EDIT_MINUTES * 60_000;
  const what = m.body || m.poll?.question || (m.sticker ? "Sticker" : m.files?.[0]?.kind === "voice" ? "Voice message" : m.files?.length ? (m.files[0].kind === "video" ? "Video" : "Photo") : m.share?.title) || "";
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal sheet-list" onClick={(e) => e.stopPropagation()}>
        <div className="muted small center" style={{ padding: "4px 0 10px" }}>{m.mine ? "" : `${name}, `}{dayLabel(m.createdAt)}</div>
        {extras && canWrite && (
          <div className="rx-pick" role="group" aria-label="React">
            {REACTIONS.map((r) => <button key={r.id} type="button" className={mine === r.id ? "on" : ""} aria-pressed={mine === r.id} aria-label={r.label} onClick={() => react(r.id)}><Reaction kind={r.id} /></button>)}
            <input value={emoji} onChange={(e) => { const v = e.target.value.trim(); setEmoji(v.slice(0, 32)); if (isReaction(v)) react(v); }} placeholder="Any emoji" aria-label="React with any emoji from your keyboard" autoComplete="off" />
          </div>
        )}
        {extras && canWrite && <button onClick={go(() => { kit.setEditing(null); kit.setReplying({ id: m.id, name: m.mine ? "yourself" : name, preview: what.split("\n")[0].slice(0, 90) }); })}>Reply</button>}
        {editable && <button onClick={go(() => { kit.setReplying(null); kit.setEditing(m); })}>Edit</button>}
        {m.body && <button onClick={go(async () => flash((await copyText(m.body)) ? "Copied" : "Your browser didn't allow copying"))}>Copy</button>}
        {m.share && m.share.kind !== "board" && <button onClick={go(() => kit.setPassOn(m))}>Send to someone else</button>}
        {extras && canWrite && <button onClick={go(() => { kit.act({ action: "pin", on: !m.pinned }, api); })}>{m.pinned ? "Unpin" : "Pin to the top"}</button>}
        {children}
        {m.mine ? <button className="bad" onClick={go(onUnsend)}>Unsend</button> : <button className="bad" onClick={go(onReport)}>Report</button>}
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
