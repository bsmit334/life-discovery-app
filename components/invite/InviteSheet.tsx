"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { addDays, cityToday } from "@/lib/dates";
import { shareLink } from "@/lib/share";
import type { GroupPlan } from "@/lib/friends";
import type { InviteResult, Who } from "@/lib/planInvites";
import Icon from "../Icon";
import WhoPicker, { NOBODY, whoCount, whoLabel } from "./WhoPicker";

/** What /api/plans needs to know about what you're inviting people to. */
export type PlanSource = { activityId?: string; pageItemId?: string; title?: string; planDate?: string; timeText?: string; note?: string };

const day = (d: string, n: number) => (n === 0 ? "Tonight" : n === 1 ? "Tomorrow" : new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", n < 7 ? { weekday: "long" } : { weekday: "short", month: "short", day: "numeric" }));
const list = (n: string[]) => (n.length < 2 ? n.join("") : n.length > 4 ? `${n.slice(0, 3).join(", ")} and ${n.length - 3} more` : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

/**
 * Invite people to something, start to finish, without leaving the page: when (or decide later), who, done.
 * With a plan it adds more people to it. Without one it makes the plan as it invites.
 */
export default function InviteSheet({ title, source, plan, askWhen = true, stay, exclude, onPlan, onClose }: {
  title: string; source?: PlanSource; plan?: { id: string }; askWhen?: boolean; /** Already on the plan's own page. */ stay?: boolean; exclude?: string[]; onPlan?: (p: GroupPlan) => void; onClose: () => void;
}) {
  const router = useRouter();
  const today = cityToday();
  const [when, setWhen] = useState({ planDate: "", timeText: "" });
  const [note, setNote] = useState<string | null>(null);
  const [who, setWho] = useState<Who>(NOBODY);
  const [id, setId] = useState(plan?.id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Partial<InviteResult> | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const soon = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const far = when.planDate && !soon.includes(when.planDate);
  const setting = !plan && !id;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const draft = () => ({ ...source, ...(askWhen ? { planDate: when.planDate || undefined, timeText: when.timeText || undefined } : {}), note: [source?.note, note?.trim()].filter(Boolean).join(" ") });
  const linkFor = async (planId: string) => {
    if (link) return link;
    const made = new URL((await call<{ url: string }>("/api/share", { kind: "plan", id: planId })).url, window.location.origin).toString();
    setLink(made);
    return made;
  };
  const invite = () => run(async () => {
    let r: InviteResult;
    if (id) r = await call<InviteResult>(`/api/plans/${id}`, { action: "invite", ...who });
    else {
      const p = await call<GroupPlan & { result: InviteResult }>("/api/plans", { ...draft(), who });
      setId(p.id);
      r = p.result;
    }
    onPlan?.(r.plan);
    setWho(NOBODY);
    setDone(r);
    // Ready before they tap, because an iPhone only opens its share sheet straight from a tap.
    await linkFor(r.plan.id).catch(() => {});
  });
  const text = async (url: string) => {
    const r = await shareLink(url, title, `${title}: are you in?`);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 2500); }
  };
  const byLink = () => run(async () => {
    let planId = id;
    if (!planId) {
      const p = await call<GroupPlan>("/api/plans", draft());
      planId = p.id;
      setId(p.id);
      onPlan?.(p);
    }
    const url = await linkFor(planId);
    setDone((x) => x ?? {});
    await text(url);
  });

  const told = done && [
    done.invited?.length ? `${list(done.invited)} ${done.invited.length === 1 ? "is" : "are"} invited.` : "",
    done.groups?.length ? `The plan is in ${list(done.groups)}.` : "",
    done.messaged?.length ? `${list(done.messaged)} ${done.messaged.length === 1 ? "has" : "have"} it as a message.` : "",
  ].filter(Boolean);

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal inv-sheet" role="dialog" aria-modal="true" aria-label="Invite friends" onClick={(e) => e.stopPropagation()}>
        <div className="inv-head">
          <div style={{ minWidth: 0 }}><h2>{done ? (told?.length ? "Invites sent" : "Your link is ready") : id ? "Invite more people" : "Invite friends"}</h2><span className="muted small ellipsis">{title}</span></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        {done ? (
          <>
            <div className="inv-done" role="status">
              {told?.length ? told.map((t) => <p key={t}><Icon name="check" size={18} /> <span>{t}</span></p>) : done.plan ? <p><span>Everyone you picked already has this one.</span></p> : null}
              {done.failed?.map((f) => <p key={f} className="error">{f}</p>)}
              <p className="muted small"><span>{told?.length ? "We'll tell you when they answer. For anyone else, text them the link." : "Send it to anyone, in any app."} They answer with just a first name, no account.</span></p>
            </div>
            {link ? <button type="button" className="btn primary block" onClick={() => text(link)}><Icon name="share" size={18} /> {copied ? "Link copied" : "Text the link"}</button>
              : <button type="button" className="btn primary block" disabled={busy} onClick={byLink}><Icon name="share" size={18} /> {busy ? "One moment..." : "Text the link"}</button>}
            <div className="inv-two">
              <button type="button" className="btn" onClick={() => setDone(null)}>Invite more</button>
              {stay ? <button type="button" className="btn" onClick={onClose}>Done</button> : <button type="button" className="btn" onClick={() => router.push(`/plan/${id}`)}>See the plan</button>}
            </div>
          </>
        ) : (
          <>
            {setting && askWhen && (
              <div className="inv-when">
                <div className="inv-days" role="group" aria-label="When">
                  {soon.map((d, n) => <button key={d} type="button" className={`pill ${when.planDate === d ? "on" : ""}`} aria-pressed={when.planDate === d} onClick={() => setWhen({ ...when, planDate: when.planDate === d ? "" : d })}>{day(d, n)}</button>)}
                  <label className={`pill night-date ${far ? "on" : ""}`}>
                    <Icon name="calendar" size={16} /> {far ? day(when.planDate, 9) : "Later"}
                    <input type="date" min={today} value={far ? when.planDate : ""} aria-label="Pick a later day" onChange={(e) => setWhen({ ...when, planDate: e.target.value })} />
                  </label>
                </div>
                {when.planDate
                  ? <input value={when.timeText} maxLength={60} placeholder="What time? e.g. 8 pm (optional)" aria-label="What time (optional)" onChange={(e) => setWhen({ ...when, timeText: e.target.value })} />
                  : <span className="muted small">No day yet? Skip it and decide together.</span>}
              </div>
            )}
            <WhoPicker value={who} onChange={setWho} planId={id} exclude={exclude} />
            {setting && (note === null
              ? <button type="button" className="linkish small inv-note" onClick={() => setNote("")}>Add a note</button>
              : <input autoFocus value={note} maxLength={300} placeholder="e.g. Meet at the front door" aria-label="Note" onChange={(e) => setNote(e.target.value)} />)}
            {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
            <div className="inv-go">
              <button type="button" className="btn primary block" disabled={busy || !whoCount(who)} onClick={invite}>{busy ? "Sending..." : whoCount(who) ? `Invite ${whoLabel(who)}` : "Pick who to invite"}</button>
              <button type="button" className="btn block" disabled={busy} onClick={byLink}><Icon name="share" size={16} /> Text a link instead</button>
            </div>
          </>
        )}
        {done && err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
    </div>
  );
}
