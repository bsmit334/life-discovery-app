"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { Message, Thread } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { recheckLive } from "../live";
import { dayLabel, ReportMessage } from "./bits";
import { cursorOf, merge, MessageMenu, PinnedBar, useChatKit, useStick } from "./ChatKit";
import Composer from "./Composer";
import MessageBody from "./MessageBody";

const POLL_MS = 4000;

/** One chat. New messages show up within a few seconds while the page is open. */
export default function Chat({ initial }: { initial: Thread }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [menu, setMenu] = useState(false);
  const [msgMenu, setMsgMenu] = useState<Message | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  const [toast, setToast] = useState("");
  const body = useStick(t.messages);
  const name = t.other.username;
  const api = `/api/messages/t/${encodeURIComponent(name)}`;
  const flash = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), m.length > 50 ? 5000 : 2000); }, []);

  const refresh = useCallback(async (full = false) => {
    const last = cursorOf(t.messages);
    const r = await fetch(`${api}${!full && last ? `?after=${encodeURIComponent(last)}` : ""}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (!r) return;
    setT((cur) => (full || !last ? r : { ...r, messages: merge(cur.messages, r.messages as Message[]) }));
  }, [api, t.messages]);
  const kit = useChatKit({ api, refresh, flash, to: { person: name }, nightUrl: `/plan/new?invite=${encodeURIComponent(name)}` });

  useEffect(() => { void recheckLive(); }, []);
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    const onShow = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [refresh]);

  async function action(a: "accept" | "delete" | "block" | "unblock") {
    setMenu(false);
    try {
      await call(`/api/messages/t/${encodeURIComponent(name)}`, { action: a });
      if (a === "delete") return router.push("/messages");
      if (a === "block") flash(`Blocked ${name}`);
      if (a === "unblock") flash(`Unblocked ${name}`);
      await refresh(true);
    } catch (e) {
      flash((e as Error).message);
    }
  }

  async function onMessage(m: Message, a: "unsend" | "report") {
    setMsgMenu(null);
    if (a === "report") return setReporting(m);
    try {
      await call(`/api/messages/m/${m.id}`, { action: "unsend" });
      setT((cur) => ({ ...cur, messages: cur.messages.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "", share: undefined, files: undefined, poll: undefined, sticker: undefined, reactions: undefined, replyTo: undefined, edited: undefined, pinned: undefined } : x)) }));
      await refresh();
    } catch (e) {
      flash((e as Error).message);
    }
  }

  const lastMine = [...t.messages].reverse().find((m) => m.mine);
  const seen = !!lastMine && !!t.seenAt && new Date(t.seenAt) >= new Date(lastMine.createdAt);

  return (
    <div className="dm-chat">
      <header className="dm-head">
        <Link href="/messages" className="icon-btn" aria-label="Back to messages"><Icon name="back" size={22} /></Link>
        <Link href={`/u/${name}`} className="row" style={{ flex: 1, minWidth: 0, flexWrap: "nowrap", gap: 10 }}>
          <Avatar p={t.other} size={36} />
          <span style={{ minWidth: 0 }}><h1 className="ellipsis">{t.other.name || name}</h1><span className="muted small ellipsis">{name}</span></span>
        </Link>
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Chat options"><Icon name="dots" size={22} /></button>
      </header>

      <PinnedBar pinned={t.pinned} onUnpin={(id) => kit.act({ action: "pin", on: false }, `/api/messages/m/${id}`)} />

      <div className="dm-body" ref={body}>
        <div className="dm-intro center">
          <Avatar p={t.other} size={88} />
          <h2 style={{ margin: "10px 0 2px" }}>{t.other.name || name}</h2>
          <div className="muted small">{name} · Lively</div>
          <Link href={`/u/${name}`} className="btn sm" style={{ marginTop: 10 }}>View profile</Link>
        </div>
        {!t.available && <p className="notice">Messages switch on after a quick database update. Nothing is lost in the meantime.</p>}
        {t.messages.map((m, i) => {
          const prev = t.messages[i - 1];
          const gap = !prev || new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 60 * 60 * 1000;
          return (
            <div key={m.id}>
              {gap && <div className="dm-stamp">{dayLabel(m.createdAt)}</div>}
              <div id={`m-${m.id}`} className={`dm-msg ${m.mine ? "mine" : "theirs"}`}>
                <MessageBody m={m} plans={t.plans} extras={t.extras} a={kit.actions} />
                {!m.deleted && (
                  <button className="dm-more" onClick={() => setMsgMenu(m)} aria-label="Message options" title={timeAgo(m.createdAt)}><Icon name="dots" size={16} /></button>
                )}
              </div>
            </div>
          );
        })}
        {lastMine && !lastMine.deleted && !t.awaitingReply && lastMine.id === t.messages[t.messages.length - 1].id && <div className="dm-seen">{seen ? "Seen" : "Sent"}</div>}
        {t.awaitingReply && t.messages.length > 0 && (
          <p className="muted small center" style={{ marginTop: 10 }}>
            Request sent. {name} will see your messages in their requests{t.requestsLeft !== undefined ? `. You can send ${t.requestsLeft} more until they accept.` : "."}
          </p>
        )}
      </div>

      {t.isRequest ? (
        <div className="dm-request">
          <p className="small" style={{ margin: 0 }}><b>{name}</b> wants to send you a message. Accept to reply. They won't know you've seen it until you accept.</p>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <button className="btn sm danger" onClick={() => action("block")}>Block</button>
            <button className="btn sm" onClick={() => action("delete")}>Delete</button>
            <button className="btn sm primary" style={{ flex: 1 }} onClick={() => action("accept")}>Accept</button>
          </div>
        </div>
      ) : t.canSend ? (
        <Composer<Message> api={api} extras={t.extras} replying={kit.replying} editing={kit.editing} onQuiet={kit.quiet} onEdited={refresh} onPlan={(seed) => kit.setPlan({ seed })}
          onSent={(m) => { setT((cur) => ({ ...cur, messages: merge(cur.messages, [m]), isRequest: false })); if (t.awaitingReply || !t.conversationId) refresh(true); }} />
      ) : (
        <div className="dm-request">
          <p className="small muted" style={{ margin: 0 }}>{t.cantReason}</p>
          {t.blockedByMe && <button className="btn sm" onClick={() => action("unblock")}>Unblock</button>}
        </div>
      )}


      {menu && (
        <div className="modal-back" onClick={() => setMenu(false)}>
          <div className="modal sheet-list" onClick={(e) => e.stopPropagation()}>
            <Link href={`/u/${name}`}>View profile</Link>
            {t.blockedByMe ? <button onClick={() => action("unblock")}>Unblock</button> : <button className="bad" onClick={() => action("block")}>Block</button>}
            {t.conversationId && <button className="bad" onClick={() => action("delete")}>Delete chat</button>}
            <button onClick={() => setMenu(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msgMenu && (
        <MessageMenu m={msgMenu} name={t.other.name || name} extras={t.extras} canWrite={t.canSend && t.status === "active"} kit={kit} flash={flash} onClose={() => setMsgMenu(null)}
          onUnsend={() => onMessage(msgMenu, "unsend")} onReport={() => onMessage(msgMenu, "report")} />
      )}
      {reporting && (
        <ReportMessage m={reporting} name={name} blocked={t.blockedByMe} onClose={() => setReporting(null)} onDone={flash} onBlock={() => action("block")} />
      )}
      {kit.sheets}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
