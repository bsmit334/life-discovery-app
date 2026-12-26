"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/client";
import type { Failed, GroupMember, GroupMessage, GroupThread } from "@/lib/groupChats";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { recheckLive } from "../live";
import { dayLabel, Faces, GROUP_NOTE, ReportMessage } from "./bits";
import { cursorOf, merge, MessageMenu, PinnedBar, useChatKit, useStick } from "./ChatKit";
import Composer from "./Composer";
import MessageBody from "./MessageBody";
import PeoplePicker, { type Person } from "./PeoplePicker";

const POLL_MS = 4000;
const HOUR = 60 * 60 * 1000;
const MINUTES_5 = 5 * 60 * 1000;

/** A group chat. New messages show up within a few seconds while the page is open. */
export default function GroupChat({ initial, me }: { initial: GroupThread; me: string }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [sheet, setSheet] = useState<"details" | "add" | "name" | "leave" | null>(null);
  const [msgMenu, setMsgMenu] = useState<GroupMessage | null>(null);
  const [reporting, setReporting] = useState<GroupMessage | null>(null);
  const [picked, setPicked] = useState<Person[]>([]);
  const [title, setTitle] = useState(initial.title);
  const [toast, setToast] = useState("");
  const body = useStick(t.messages);
  const api = `/api/messages/g/${t.id}`;
  const flash = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), m.length > 50 ? 5000 : 2000); }, []);

  // Anyone who couldn't be added when the group was made (left by the "New message" box).
  useEffect(() => {
    const note = sessionStorage.getItem(GROUP_NOTE);
    if (!note) return;
    sessionStorage.removeItem(GROUP_NOTE);
    flash(note);
  }, [flash]);

  const last = cursorOf(t.messages);
  const refresh = useCallback(async (full = false) => {
    const res = await fetch(`${api}${!full && last ? `?after=${encodeURIComponent(last)}` : ""}`).catch(() => null);
    if (res?.status === 404) return router.push("/messages"); // taken out of the group, or it's gone
    const r = res?.ok ? ((await res.json().catch(() => null)) as GroupThread | null) : null;
    if (r) setT((cur) => ({ ...r, messages: full || !last ? r.messages : merge(cur.messages, r.messages) }));
  }, [api, last, router]);

  useEffect(() => { void recheckLive(); }, []);
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === "visible") refresh(); };
    const id = setInterval(onShow, POLL_MS);
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [refresh]);

  /** Run something, then show the group as it is now. Returns what it answered, or null if it failed. */
  async function act<T>(data: Record<string, unknown>, url = api): Promise<T | null> {
    try {
      const r = await call<T>(url, data);
      await refresh(true);
      return r;
    } catch (e) {
      flash((e as Error).message);
      return null;
    }
  }
  async function goBackAfter(action: "leave" | "decline") {
    try {
      await call(api, { action });
      router.push("/messages");
    } catch (e) {
      flash((e as Error).message);
    }
  }
  const setBlocked = async (p: { username: string }, on: boolean) => {
    if (await act({ action: on ? "block" : "unblock" }, `/api/messages/t/${encodeURIComponent(p.username)}`)) flash(on ? `Blocked ${p.username}` : `Unblocked ${p.username}`);
  };
  async function add() {
    const r = await act<{ added: number; invited: number; failed: Failed[] }>({ action: "add", usernames: picked.map((p) => p.username) });
    if (!r) return;
    setPicked([]);
    setSheet("details");
    if (r.failed.length) flash(r.failed.map((f) => f.error).join(" "));
    else if (r.invited) flash(r.invited === 1 ? "Request sent. They'll join if they accept" : "Requests sent. They'll join if they accept");
  }

  const others = t.members.filter((m) => m.id !== me && !m.pending);
  const nightUrl = `/plan/new?invite=${others.filter((m) => !m.blocked).map((m) => encodeURIComponent(m.username)).join(",")}`;
  const kit = useChatKit({ api, refresh, flash, to: { group: t.id }, nightUrl });
  const blocked = t.members.filter((m) => m.blocked);
  const lastMine = [...t.messages].reverse().find((m) => m.mine && !m.event);
  // Shown right under your latest message, wherever that is in the chat.
  const seen = t.seenBy.length === others.length && others.length > 1 ? "everyone" : t.seenBy.length > 3 ? `${t.seenBy.slice(0, 2).join(", ")} and ${t.seenBy.length - 2} more` : t.seenBy.join(", ");
  const size = others.length + (t.isRequest ? 0 : 1);

  const memberRow = (m: GroupMember) => (
    <div key={m.id} className="dm-person">
      <Link href={`/u/${m.username}`} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
        <Avatar p={m} size={40} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b className="ellipsis">{m.id === me ? "You" : m.name}</b>
          <span className="muted small ellipsis">{[m.username, m.isOwner && !t.plan ? "runs the group" : "", m.pending ? "hasn't joined yet" : "", m.blocked ? "blocked" : ""].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
      {m.blocked && <button className="btn sm" onClick={() => setBlocked(m, false)}>Unblock</button>}
      {t.isOwner && !t.plan && m.id !== me && <button className="btn sm" onClick={() => act({ action: "remove", username: m.username })}>Remove</button>}
    </div>
  );

  return (
    <div className="dm-chat">
      <header className="dm-head">
        <Link href="/messages" className="icon-btn" aria-label="Back to messages"><Icon name="back" size={22} /></Link>
        <button className="gc-title" onClick={() => setSheet("details")} aria-label={`${t.name}, group details`}>
          <Faces people={others} size={38} />
          <span style={{ minWidth: 0 }}><h1 className="ellipsis">{t.name}</h1><span className="muted small ellipsis">{size} {size === 1 ? "person" : "people"}{t.muted ? " · muted" : ""}</span></span>
        </button>
        <button className="icon-btn" onClick={() => setSheet("details")} aria-label="Group details"><Icon name="dots" size={22} /></button>
      </header>
      {t.plan && <Link href={`/plan/${t.plan.id}`} className="gc-plan"><Icon name="calendar" size={18} /><span className="ellipsis" style={{ flex: 1 }}>{t.plan.title}</span><span className="muted small">See the plan</span></Link>}

      <PinnedBar pinned={t.pinned} onUnpin={(id) => kit.act({ action: "pin", on: false }, `/api/messages/m/${id}`)} />

      <div className="dm-body" ref={body}>
        {blocked.length > 0 && (
          <p className="notice small">{blocked.length === 1 ? `${blocked[0].name}, who you blocked, is` : `${blocked.length} people you blocked are`} in this group. You don't see each other's messages.</p>
        )}
        {t.isRequest ? (
          <div className="dm-intro center">
            <Faces people={others} size={88} />
            <h2 style={{ margin: "10px 0 2px" }}>{t.name}</h2>
            <div className="muted small">{size} {size === 1 ? "person" : "people"}</div>
            <div className="gc-members" style={{ width: "100%", maxWidth: 360, margin: "16px 0 0", maxHeight: "none" }}>{others.map(memberRow)}</div>
          </div>
        ) : t.messages.map((m, i) => {
          if (m.event) return <div key={m.id} className="gc-event">{m.event}</div>;
          const prev = t.messages[i - 1];
          const next = t.messages[i + 1];
          const sinceLast = prev ? new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() : Infinity;
          const starts = !prev || !!prev.event || prev.senderId !== m.senderId || sinceLast > MINUTES_5;
          const ends = !next || !!next.event || next.senderId !== m.senderId || new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() > MINUTES_5;
          return (
            <div key={m.id}>
              {sinceLast > HOUR && <div className="dm-stamp">{dayLabel(m.createdAt)}</div>}
              {!m.mine && starts && <div className="gc-from">{m.sender.name}</div>}
              <div id={`m-${m.id}`} className={`dm-msg ${m.mine ? "mine" : "theirs"}`}>
                {!m.mine && <span className="gc-face">{ends && <Link href={`/u/${m.sender.username}`} aria-label={m.sender.name} style={{ display: "flex" }}><Avatar p={m.sender} size={28} /></Link>}</span>}
                <MessageBody m={m} plans={t.plans} extras={t.extras} a={kit.actions} />
                {!m.deleted && <button className="dm-more" onClick={() => setMsgMenu(m)} aria-label="Message options"><Icon name="dots" size={16} /></button>}
              </div>
              {seen && m.id === lastMine?.id && !m.deleted && <div className="dm-seen gc-seen">Seen by {seen}</div>}
              {!seen && m.mine && !m.event && !m.deleted && m.id === t.messages[t.messages.length - 1].id && <div className="dm-seen gc-seen">Sent</div>}
            </div>
          );
        })}
      </div>

      {t.isRequest ? (
        <div className="dm-request">
          <p className="small" style={{ margin: 0 }}>{t.addedBy ? <><b>{t.addedBy.name}</b> asked</> : "Someone asked"} you to join this group. You'll see the messages if you join.</p>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            {t.addedBy && <button className="btn sm danger" onClick={async () => { await setBlocked(t.addedBy!, true); await goBackAfter("decline"); }}>Block</button>}
            <button className="btn sm" onClick={() => goBackAfter("decline")}>No thanks</button>
            <button className="btn sm primary" style={{ flex: 1 }} onClick={() => act({ action: "join" })}>Join group</button>
          </div>
        </div>
      ) : (
        <Composer<GroupMessage> api={api} extras={t.extras} replying={kit.replying} editing={kit.editing} onQuiet={kit.quiet} onEdited={refresh} onPlan={(seed) => kit.setPlan({ seed })}
          onSent={(m) => setT((cur) => ({ ...cur, messages: merge(cur.messages, [m]), seenBy: [] }))} />
      )}


      {sheet === "details" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}><h2 className="ellipsis" style={{ margin: 0 }}>{t.name}</h2><button className="icon-btn" onClick={() => setSheet(null)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            {!t.isRequest && (
              <div className="row">
                {!t.plan && <button className="btn sm" onClick={() => setSheet("add")}>Add people</button>}
                <button className="btn sm" onClick={() => { setSheet(null); kit.setPlan({ seed: {} }); }}>Make a plan</button>
                {!t.plan && <Link className="btn sm" href={nightUrl}>Plan a night out</Link>}
                {!t.plan && <Link className="btn sm" href={`/swipe?group=${t.id}`}>Swipe together</Link>}
                <button className="btn sm" onClick={() => { setTitle(t.title); setSheet("name"); }}>{t.title ? "Change name" : "Name the group"}</button>
                <button className="btn sm" onClick={() => act({ action: t.muted ? "unmute" : "mute" })}>{t.muted ? "Unmute" : "Mute"}</button>
              </div>
            )}
            <div className="gc-members">{t.members.map(memberRow)}</div>
            {t.plan && <p className="muted small" style={{ margin: 0 }}>This chat follows the plan. <Link href={`/plan/${t.plan.id}`} className="linkish">Invite people from the plan</Link> and they'll join here too.</p>}
            {!t.isRequest && <button className="btn danger block" onClick={() => setSheet("leave")}>Leave group</button>}
          </div>
        </div>
      )}
      {sheet === "add" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2 style={{ margin: 0 }}>Add people</h2><button className="icon-btn" onClick={() => setSheet("details")} aria-label="Close"><Icon name="x" size={18} /></button></div>
            <PeoplePicker multi picked={picked} onPick={setPicked} exclude={t.members.map((m) => m.username)} />
            <p className="muted small" style={{ margin: 0 }}>They'll see messages from now on, not earlier ones. People who don't follow you get a request first.</p>
            <button className="btn primary block" disabled={!picked.length} onClick={add}>Add</button>
          </div>
        </div>
      )}
      {sheet === "name" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <form className="modal stack" onClick={(e) => e.stopPropagation()} onSubmit={async (e) => { e.preventDefault(); if (await act({ action: "rename", title })) setSheet(null); }}>
            <h2 style={{ margin: 0 }}>Group name</h2>
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Saturday crew" maxLength={60} aria-label="Group name" />
            <div className="row"><button className="btn primary">Save</button><button type="button" className="btn" onClick={() => setSheet("details")}>Cancel</button></div>
          </form>
        </div>
      )}
      {sheet === "leave" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: 0 }}>Leave this group?</h2>
            <p className="muted" style={{ margin: 0 }}>You'll stop getting its messages and won't see the chat any more. The group will see that you left.{t.plan ? " You stay in the plan." : ""}</p>
            <div className="row"><button className="btn danger" onClick={() => goBackAfter("leave")}>Leave</button><button className="btn" onClick={() => setSheet("details")}>Cancel</button></div>
          </div>
        </div>
      )}
      {msgMenu && (
        <MessageMenu m={msgMenu} name={msgMenu.sender.name} extras={t.extras} canWrite kit={kit} flash={flash} onClose={() => setMsgMenu(null)}
          onUnsend={() => act({ action: "unsend" }, `/api/messages/m/${msgMenu.id}`)} onReport={() => setReporting(msgMenu)}>
          {!msgMenu.mine && <Link href={`/messages/${msgMenu.sender.username}`}>Message {msgMenu.sender.name}</Link>}
          {!msgMenu.mine && <button className="bad" onClick={() => { setBlocked(msgMenu.sender, true); setMsgMenu(null); }}>Block {msgMenu.sender.username}</button>}
        </MessageMenu>
      )}
      {reporting && <ReportMessage m={reporting} name={reporting.sender.username} blocked={false} onClose={() => setReporting(null)} onDone={flash} onBlock={() => setBlocked(reporting.sender, true)} />}
      {kit.sheets}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
