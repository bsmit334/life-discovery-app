"use client";
// What's inside one message, the same in one-to-one and group chats.
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import { leading, reactionLabel, VIDEO_DAYS, type ChatFile, type PlanState, type Poll } from "@/lib/chatKinds";
import type { Message, SharedCard } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { Card } from "./bits";
import { DayPick, Finder, Sheet, StickerArt, type PlanSeed } from "./sheets";
import { VoiceNote } from "./Voice";

/** What a message can ask its chat to do. */
export interface BodyActions {
  /** Do something to a message, then show how it is now. */
  act: (data: Record<string, unknown>, url: string) => Promise<unknown>;
  plan: (seed: PlanSeed, pollId?: string) => void;
  open: (files: ChatFile[], at: number) => void;
  jump: (id: string) => void;
}

const url = (f: ChatFile, small = false) => `/api/messages/files/${f.id}${small && f.small ? "?small=1" : ""}`;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Pictures({ files, onOpen }: { files: ChatFile[]; onOpen: BodyActions["open"] }) {
  const one = files.length === 1;
  const shown = files.slice(0, 4);
  return (
    <span className={`cf-pics ${one ? "one" : `n${shown.length}`}`}>
      {shown.map((f, i) => (
        <button key={f.id} type="button" disabled={f.gone} onClick={() => onOpen(files.filter((x) => !x.gone), files.filter((x) => !x.gone).indexOf(f))} aria-label={f.gone ? "This video is no longer available" : f.kind === "video" ? "Play video" : "Open photo"}
          style={one ? { aspectRatio: `${Math.min(1.9, Math.max(0.6, (f.w || 4) / (f.h || 3)))}` } : undefined}>
          {f.gone ? <span className="cf-gone">Videos are kept for {VIDEO_DAYS} days</span>
            : f.kind === "photo" || f.small ? <img src={url(f, true)} alt={f.kind === "photo" ? "Photo" : ""} loading="lazy" />
            : <span className="cf-gone"><Icon name="play" size={24} /></span>}
          {f.kind === "video" && !f.gone && <span className="cf-play"><Icon name="play" size={14} />{f.seconds ? mmss(f.seconds) : ""}</span>}
          {i === 3 && files.length > 4 && <span className="cf-rest">+{files.length - 4}</span>}
        </button>
      ))}
    </span>
  );
}

function PollCard({ m, p, a }: { m: Message; p: Poll; a: BodyActions }) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [who, setWho] = useState(false);
  const [busy, setBusy] = useState(false);
  const api = `/api/messages/m/${m.id}`;
  const ended = !!p.closed || !!p.planId;
  const top = leading(p);
  const most = Math.max(1, ...p.options.map((o) => o.votes));
  const run = async (data: Record<string, unknown>) => { setBusy(true); const ok = await a.act(data, api); setBusy(false); return ok !== null; };
  const add = async (option: unknown) => { if (await run({ action: "add-option", option })) { setAdding(false); setText(""); } };
  return (
    <span className="pl">
      <b className="pl-q">{p.question}</b>
      <span className="muted small">{ended ? "Poll ended" : p.multi ? "Pick as many as you like" : "Pick one"}</span>
      {p.options.map((o) => (
        <span key={o.id} className={`pl-row ${o.mine ? "on" : ""}`}>
          <button type="button" disabled={ended || busy} aria-pressed={o.mine} aria-label={`${o.text}, ${o.votes} ${o.votes === 1 ? "vote" : "votes"}`} onClick={() => run({ action: "vote", option: o.id, on: !o.mine })}>
            <i style={{ width: `${o.votes ? Math.max(4, (o.votes / most) * 100) : 0}%` }} />
            <span className={`dm-check ${o.mine ? "on" : ""}`}>{o.mine && <Icon name="check" size={13} />}</span>
            <span className="pl-text">{o.text}</span>
            <span className="pl-faces">{o.voters.slice(0, 3).map((v) => <Avatar key={v.id} p={v} size={20} />)}</span>
            <b className="small">{o.votes || ""}</b>
          </button>
          {o.ref && <Link href={o.ref.url} className="pl-link" aria-label={`Look at ${o.text}`}><Icon name="right" size={16} /></Link>}
        </span>
      ))}
      {adding && p.kind === "text" && (
        <form className="pl-add" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add({ text }); }}>
          <input autoFocus value={text} maxLength={100} onChange={(e) => setText(e.target.value)} placeholder="Another choice" aria-label="Another choice" /><button className="dm-send" disabled={busy || !text.trim()}>Add</button>
        </form>
      )}
      {adding && p.kind !== "text" && <Sheet title={p.kind === "day" ? "Add a day" : "Add a place"} onClose={() => setAdding(false)}>{p.kind === "day" ? <DayPick picked={[]} onToggle={(date) => add({ date })} /> : <Finder onPick={(f) => add({ ref: { kind: f.kind, id: f.id } })} typed={(t) => add({ text: t })} />}</Sheet>}
      <span className="pl-foot">
        {!ended && !adding && <button type="button" className="linkish small" onClick={() => setAdding(true)}>{p.kind === "day" ? "Add a day" : p.kind === "place" ? "Add a place" : "Add a choice"}</button>}
        {p.people > 0 && <button type="button" className="linkish small" onClick={() => setWho(true)}>See votes</button>}
        {!ended && m.mine && p.people > 0 && <button type="button" className="linkish small" onClick={() => run({ action: "end-poll" })}>End poll</button>}
      </span>
      {p.planId ? <Link href={`/plan/${p.planId}`} className="btn sm block">See the plan</Link>
        : top && <button type="button" className="btn sm primary block" onClick={() => a.plan(p.kind === "day" ? { date: top.date } : p.kind === "place" ? { title: top.text, place: top.text, activityId: top.ref?.kind === "activity" ? top.ref.id : undefined, note: top.ref?.kind === "cityEvent" ? `${top.text}. Details: ${location.origin}${top.ref.url}` : top.ref ? undefined : `At ${top.text}.` } : { title: top.text }, m.id)}>Make it a plan: {top.text}</button>}
      {who && (
        <Sheet title={p.question} onClose={() => setWho(false)}>
          {p.options.filter((o) => o.votes).map((o) => <div key={o.id}><b className="small">{o.text}</b>{o.voters.map((v) => <Link key={v.id} href={`/u/${v.username}`} className="dm-person"><Avatar p={v} size={32} /><span className="ellipsis">{v.name}</span></Link>)}</div>)}
        </Sheet>
      )}
    </span>
  );
}

const ANSWERS = [["in", "I'm in"], ["maybe", "Maybe"], ["out", "Can't"]] as const;
/** A plan as it stands now, with an answer right under it. */
function PlanCard({ s, plan, act }: { s: SharedCard; plan: PlanState; act: BodyActions["act"] }) {
  const [busy, setBusy] = useState(false);
  const code = new URLSearchParams(s.url.split("?")[1]).get("code") ?? undefined;
  const answer = async (status: string) => { setBusy(true); await act({ action: "respond", status, code }, `/api/plans/${plan.id}`); setBusy(false); };
  const count = [plan.in && `${plan.in} in`, plan.maybe && `${plan.maybe} maybe`].filter(Boolean).join(" · ");
  return (
    <span className="dm-card dmp">
      <Link href={plan.myStatus ? `/plan/${plan.id}` : s.url} className="dmp-top"><Icon name="calendar" size={22} /><span><b>{plan.title}</b><span className="muted small">{plan.when || "Day to be decided"}{count && ` · ${count}`}</span></span></Link>
      {plan.isOwner ? <span className="dmp-own muted small">Your plan. Answers show up here.</span>
        : <span className="dmp-ans" role="group" aria-label="Your answer">{ANSWERS.map(([k, l]) => <button key={k} type="button" disabled={busy} aria-pressed={plan.myStatus === k} className={plan.myStatus === k ? "on" : ""} onClick={() => answer(k)}>{l}</button>)}</span>}
    </span>
  );
}

/** Places and events can become a plan with one tap. */
function planSeed(s: SharedCard): PlanSeed | null {
  if (s.kind === "activity") return { title: s.title, activityId: s.id };
  if (s.kind === "event") return { title: s.title, pageItemId: s.id };
  if (s.kind === "cityEvent") return { title: s.title, date: s.date, note: `Details: ${location.origin}${s.url}` };
  return null;
}

export default function MessageBody({ m, plans, extras, a }: { m: Message; plans: Record<string, PlanState>; extras: boolean; a: BodyActions }) {
  const [who, setWho] = useState(false);
  if (m.deleted) return <span className="dm-bubble removed">Message removed</span>;
  const pics = m.files?.filter((f) => f.kind !== "voice") ?? [];
  const voice = m.files?.find((f) => f.kind === "voice");
  const plan = m.share?.kind === "plan" ? plans[m.share.id] : undefined;
  const canPlan = !!m.share && ["activity", "event", "cityEvent"].includes(m.share.kind);
  const love = () => { if (extras && !m.reactions?.some((r) => r.kind === "love" && r.mine)) a.act({ action: "react", kind: "love" }, `/api/messages/m/${m.id}`); };
  return (
    <span className="dm-stack" onDoubleClick={love}>
      {m.replyTo && (
        <button type="button" className="dm-quote" disabled={m.replyTo.hidden} onClick={() => a.jump(m.replyTo!.id)}>
          {m.replyTo.hidden ? "Replied to a message you can't see" : <><b>{m.replyTo.mine ? "You" : m.replyTo.name}</b><span>{m.replyTo.preview}</span></>}
        </button>
      )}
      {m.share && (plan ? <PlanCard s={m.share} plan={plan} act={a.act} /> : <Card s={m.share} />)}
      {canPlan && <button type="button" className="btn sm" onClick={() => a.plan(planSeed(m.share!)!)}>Plan it together</button>}
      {pics.length > 0 && <Pictures files={pics} onOpen={a.open} />}
      {voice && <VoiceNote f={voice} />}
      {m.sticker && <StickerArt id={m.sticker} />}
      {m.poll && <PollCard m={m} p={m.poll} a={a} />}
      {m.body && <span className="dm-bubble">{m.body}</span>}
      {m.edited && <span className="dm-edited">Edited</span>}
      {m.reactions && (
        <span className="rx-row">
          {m.reactions.map((r) => <button key={r.kind} type="button" className={r.mine ? "on" : ""} onClick={() => setWho(true)} aria-label={`${reactionLabel(r.kind)}: ${r.people.join(", ")}`}><Reaction kind={r.kind} />{r.people.length > 1 && <b>{r.people.length}</b>}</button>)}
        </span>
      )}
      {who && m.reactions && (
        <Sheet title="Reactions" onClose={() => setWho(false)}>
          {m.reactions.map((r) => <div key={r.kind} className="row" style={{ flexWrap: "nowrap", alignItems: "baseline" }}><span className="rx-row"><span className="rx"><Reaction kind={r.kind} /></span></span><span>{r.people.join(", ")}</span></div>)}
          {m.reactions.some((r) => r.mine) && <button type="button" className="btn block" onClick={() => { setWho(false); a.act({ action: "react", kind: null }, `/api/messages/m/${m.id}`); }}>Take mine off</button>}
        </Sheet>
      )}
    </span>
  );
}

/** A heart for Love, words for the rest of ours, and whatever emoji someone picked themselves. */
export const Reaction = ({ kind }: { kind: string }) => (kind === "love" ? <Icon name="heart" size={14} /> : <>{reactionLabel(kind)}</>);

/** Photos and videos full screen. */
export function Viewer({ files, at, onClose }: { files: ChatFile[]; at: number; onClose: () => void }) {
  const [i, setI] = useState(at);
  const f = files[i];
  if (!f) return null;
  return (
    <div className="cv" role="dialog" aria-modal="true" aria-label={f.kind === "video" ? "Video" : "Photo"} onClick={onClose}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight" && files[i + 1]) setI(i + 1); if (e.key === "ArrowLeft" && i) setI(i - 1); }}>
      <button autoFocus type="button" className="cv-x" onClick={onClose} aria-label="Close"><Icon name="x" size={22} /></button>
      {f.kind === "video" ? <video key={f.id} src={url(f)} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} /> : <img key={f.id} src={url(f)} alt="Photo" onClick={(e) => e.stopPropagation()} />}
      {files.length > 1 && <div className="cv-nav" onClick={(e) => e.stopPropagation()}>
        <button type="button" disabled={!i} onClick={() => setI(i - 1)} aria-label="Previous"><Icon name="left" size={22} /></button><span>{i + 1} of {files.length}</span><button type="button" disabled={!files[i + 1]} onClick={() => setI(i + 1)} aria-label="Next"><Icon name="right" size={22} /></button>
      </div>}
    </div>
  );
}
