"use client";
import { saysWhere } from "@/lib/watchKinds";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import Avatar from "./Avatar";
import Icon from "./Icon";
import SendTo from "./messages/SendTo";
import Img from "./Img";
import FriendPicker from "./FriendPicker";
import HomePanel from "./HomePanel";
import InvitePanel from "./invite/InvitePanel";
import NightStops from "./night/NightStops";
import type { GroupPlan, RsvpStatus } from "@/lib/friends";
import type { Media } from "@/lib/types";
import type { PlanGuest } from "@/lib/planGuests";
import type { PlanHome } from "@/lib/planHome";
import { startTime, type Motif, type PosterLook } from "@/lib/poster";

const LABEL: Record<RsvpStatus, string> = { in: "In", maybe: "Maybe", out: "Can't make it", invited: "Invited" };
const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

export default function PlanView({ initial, me, code, activity, invite, home = null, onBoard = false }: { home?: PlanHome | null; onBoard?: boolean; initial: GroupPlan; invite: { token?: string; look?: PosterLook; guests: PlanGuest[]; photo?: string; motif: Motif }; me: string; code?: string; activity: { id: string; title: string; media: Media; costText: string; address?: string } | null }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [guests, setGuests] = useState(invite.guests);
  const [err, setErr] = useState("");
  const [inviting, setInviting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const [draft, setDraft] = useState({ title: p.title, planDate: p.planDate ?? "", timeText: p.timeText, note: p.note });
  const isOwner = p.members.some((m) => m.isOwner && m.username === me);
  const night = p.night.stops.length > 0;
  const going = p.members.filter((m) => m.status === "in").length + guests.filter((g) => g.status === "in").length;

  async function run(fn: () => Promise<GroupPlan | void>) {
    setErr("");
    try {
      const out = await fn();
      if (out) setP(out);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  // A watch party with no spots to vote on is at the host's own place.
  const watching = invite.motif === "screen" || invite.motif === "film";
  const atHome = invite.motif === "screen" && !night && !activity && !p.pageItem && !saysWhere(p.note);
  const host = p.members.find((m) => m.isOwner);
  const [boarded, setBoarded] = useState(onBoard);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2500); };
  const toBoard = () => run(async () => {
    const spot = p.night.stops.map((s) => s.options.find((o) => o.id === s.leadId && s.picked)?.title).find(Boolean);
    await call("/api/board/blocks", { section: watching ? "watch parties" : "nightlife", kind: "booking", data: {
      type: "event", title: p.title, start: p.planDate, time: startTime(p.timeText) ?? "", place: spot ?? (atHome ? `${isOwner ? "My" : `${host?.name}'s`} place` : p.pageItem?.venue ?? activity?.title ?? ""), link: `${window.location.origin}/plan/${p.id}`, note: p.note,
    } });
    setBoarded(true);
    say("Added to your Life Board");
  });
  const respond = (status: RsvpStatus) => run(() => call<GroupPlan>(`/api/plans/${p.id}`, { action: "respond", status, code }));

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="panel stack">
        {activity && !night && (
          <Link href={`/activity/${activity.id}`} className="list-row" style={{ padding: 0 }}>
            <div style={{ width: 64, height: 64, borderRadius: 14, overflow: "hidden", flexShrink: 0 }}><Img media={activity.media} className="fill" /></div>
            <span style={{ minWidth: 0 }}><span className="muted small">{activity.costText}</span><b className="ellipsis">{activity.title}</b>{activity.address && <span className="muted small ellipsis">{activity.address}</span>}</span>
          </Link>
        )}
        {p.pageItem && (
          <Link href={p.pageItem.url} className="plan-from">
            <Icon name="calendar" size={20} />
            <span style={{ minWidth: 0 }}><span className="muted small">From {p.pageItem.from}</span><b className="ellipsis">{p.pageItem.title}</b><span className="muted small">{[p.pageItem.when, p.pageItem.venue].filter(Boolean).join(" · ")}</span></span>
          </Link>
        )}
        {p.pageItem?.cancelled && <p className="error" style={{ margin: 0 }}>{p.pageItem.from} cancelled this. Your plan is still here if you want to do something else.</p>}
        {p.pageItem?.moved && !p.pageItem.cancelled && <p className="notice" style={{ margin: 0 }}>{p.pageItem.from} now has this on {p.pageItem.when}. {isOwner ? "Change the day below to match." : "Whoever made the plan can change the day."}</p>}
        <div>
          <div className="plan-date">{p.planDate ? fmt(p.planDate) : p.night.nights.length ? "Vote on the night" : "Day to be decided"}{p.timeText ? ` · ${p.timeText}` : ""}</div>
          <h1 style={{ margin: "4px 0 0" }}>{p.title}</h1>
          {p.note && <p style={{ margin: "6px 0 0" }}>{p.note}</p>}
          <p className="muted small" style={{ margin: "6px 0 0" }}>{going} going</p>
        </div>

        {!isOwner && (
          <div>
            <label>{p.myStatus ? "Your answer" : "Are you in?"}</label>
            <div className="rsvp">
              {(["in", "maybe", "out"] as const).map((s) => (
                <button key={s} className={`pill ${p.myStatus === s ? "on" : ""}`} onClick={() => respond(s)}>{s === "in" ? "I'm in" : LABEL[s]}</button>
              ))}
            </div>
          </div>
        )}
        {p.myStatus && p.planDate && (boarded
          ? <Link href={`/board?s=${encodeURIComponent(watching ? "watch parties" : "nightlife")}`} className="btn sm"><Icon name="check" size={16} /> On your Life Board</Link>
          : <button className="btn sm" onClick={toBoard}><Icon name="board" size={16} /> Put it on my Life Board</button>)}
        {err && <p className="error">{err}</p>}
      </div>

      {home && p.myStatus && (atHome || home.added || (isOwner && !night && !activity && !p.pageItem)) && (
        <HomePanel planId={p.id} initial={home} hosting={atHome} hostName={host?.name ?? "the host"} status={p.myStatus} people={p.members.length} />
      )}

      <NightStops p={p} setP={setP} isOwner={isOwner} />

      {p.myStatus && (
        <div className="panel">
          <h2>Who's in</h2>
          <div className="who">
            {p.members.map((m) => (
              <div key={m.username} className="row" style={{ flexWrap: "nowrap", gap: 4 }}>
                <Link href={`/u/${m.username}`} className="who-row" style={{ flex: 1, minWidth: 0 }}>
                  <Avatar p={m} size={40} />
                  <span style={{ flex: 1, minWidth: 0 }}><b className="ellipsis">{m.name}</b><span className="muted small">@{m.username}{m.isOwner ? " · made the plan" : ""}</span></span>
                  <span className={`status-tag ${m.status}`}>{LABEL[m.status]}</span>
                </Link>
                {m.username !== me
                  ? <Link href={`/messages/${m.username}`} className="icon-btn" aria-label={`Message ${m.name}`} title="Message"><Icon name="chat" size={22} /></Link>
                  : <span style={{ width: 40, flexShrink: 0 }} />}
              </div>
            ))}
            <div className="row" style={{ marginTop: 8 }}>
              {p.myStatus !== "out" && p.members.length > 1 && <button className="btn primary sm" onClick={() => run(async () => { const c = await call<{ url: string }>("/api/messages/plan", { planId: p.id }); router.push(c.url); })}><Icon name="chat" size={16} /> Group chat</button>}
              <button className="btn sm" onClick={() => setSending(true)}>Send this plan in a message</button>
            </div>
            <p className="muted small" style={{ margin: "10px 0 0" }}>Meeting someone for the first time? Pick a public place and tell a friend. <Link href="/guidelines" className="linkish">Safety tips</Link></p>
          </div>
        </div>
      )}

      {p.inviteCode && (
        <InvitePanel planId={p.id} token={invite.token} look={invite.look} guests={guests} setGuests={setGuests} isOwner={isOwner}
          plan={{ title: p.title, planDate: p.planDate, timeText: p.timeText || p.night.stops[0]?.timeText || "", motif: invite.motif, photo: invite.photo }} />
      )}

      {p.inviteCode && (
        <div className="panel stack">
          <h2>Invite friends on Lively</h2>
          {inviting ? (
            <>
              <FriendPicker value={picked} onChange={setPicked} exclude={p.members.map((m) => m.username)} />
              <div className="row">
                <button className="btn primary" disabled={!picked.length} onClick={() => run(async () => { const out = await call<GroupPlan>(`/api/plans/${p.id}`, { action: "invite", usernames: picked }); setPicked([]); setInviting(false); return out; })}>Invite</button>
                <button className="btn" onClick={() => setInviting(false)}>Cancel</button>
              </div>
            </>
          ) : (
            <button className="btn" onClick={() => setInviting(true)}>Pick friends</button>
          )}
        </div>
      )}

      {isOwner && (
        <div className="panel stack">
          {editing ? (
            <>
              <h2>Change the plan</h2>
              <div><label htmlFor="ep">Name</label><input id="ep" value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></div>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <div style={{ flex: 1 }}><label htmlFor="ed">Day</label><input id="ed" type="date" value={draft.planDate} onChange={(e) => setDraft({ ...draft, planDate: e.target.value })} /></div>
                <div style={{ flex: 1 }}><label htmlFor="et">Time</label><input id="et" value={draft.timeText} onChange={(e) => setDraft({ ...draft, timeText: e.target.value })} /></div>
              </div>
              <div><label htmlFor="en">Note</label><input id="en" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></div>
              <div className="row">
                <button className="btn primary" onClick={() => run(async () => { const out = await call<GroupPlan>(`/api/plans/${p.id}`, draft, "PATCH"); setEditing(false); return out; })}>Save</button>
                <button className="btn" onClick={() => setEditing(false)}>Cancel</button>
              </div>
              <p className="muted small" style={{ margin: 0 }}>If you change the day, everyone who's in, maybe or invited gets a heads-up.</p>
            </>
          ) : (
            <div className="row">
              <button className="btn" onClick={() => { setDraft({ title: p.title, planDate: p.planDate ?? "", timeText: p.timeText, note: p.note }); setEditing(true); }}>Change name, day or details</button>
              <button className="btn" onClick={() => run(async () => { if (!window.confirm("Delete this plan for everyone?")) return; await call(`/api/plans/${p.id}`, undefined, "DELETE"); router.push("/friends"); })}>Delete plan</button>
            </div>
          )}
        </div>
      )}
      {sending && <SendTo share={{ kind: "plan", id: p.id }} onClose={() => setSending(false)} onDone={say} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
