"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { Message, SharedCard, Thread } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";

const POLL_MS = 4000;

function Card({ s }: { s: SharedCard }) {
  return (
    <Link href={s.url} className="dm-card">
      {s.image ? <img src={s.image} alt="" loading="lazy" /> : <span className="dm-card-ph"><Icon name={s.kind === "plan" || s.kind === "schedule" || s.kind === "event" ? "calendar" : s.kind === "post" ? "image" : "spark"} size={26} /></span>}
      <span className="dm-card-text"><b>{s.title}</b>{s.subtitle && <span className="muted small">{s.subtitle}</span>}</span>
    </Link>
  );
}

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

/** One chat. New messages show up within a few seconds while the page is open. */
export default function Chat({ initial }: { initial: Thread }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [menu, setMenu] = useState(false);
  const [msgMenu, setMsgMenu] = useState<Message | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  const [reason, setReason] = useState("");
  const [toast, setToast] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const name = t.other.username;
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  const refresh = useCallback(async (full = false) => {
    const last = t.messages[t.messages.length - 1]?.createdAt;
    const r = await fetch(`/api/messages/t/${encodeURIComponent(name)}${!full && last ? `?after=${encodeURIComponent(last)}` : ""}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (!r) return;
    setT((cur) => {
      if (full || !last) return r;
      const seen = new Set(cur.messages.map((m) => m.id));
      const add = (r.messages as Message[]).filter((m) => !seen.has(m.id));
      return { ...r, messages: add.length ? [...cur.messages, ...add] : cur.messages };
    });
  }, [name, t.messages]);

  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    const onShow = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [refresh]);

  const count = t.messages.length;
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [count]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setErr("");
    try {
      const m = await call<Message>(`/api/messages/t/${encodeURIComponent(name)}`, { text: body });
      setText("");
      setT((cur) => ({ ...cur, messages: [...cur.messages, m], isRequest: false }));
      if (t.awaitingReply || !t.conversationId) await refresh(true);
    } catch (e) {
      setErr((e as Error).message);
    }
    setSending(false);
  }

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
      setT((cur) => ({ ...cur, messages: cur.messages.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "", share: undefined } : x)) }));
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

      <div className="dm-body">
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
              <div className={`dm-msg ${m.mine ? "mine" : "theirs"}`}>
                {m.deleted ? (
                  <span className="dm-bubble removed">Message removed</span>
                ) : (
                  <span className="dm-stack">
                    {m.share && <Card s={m.share} />}
                    {m.body && <span className="dm-bubble">{m.body}</span>}
                  </span>
                )}
                {!m.deleted && (
                  <button className="dm-more" onClick={() => setMsgMenu(m)} aria-label="Message options" title={timeAgo(m.createdAt)}><Icon name="dots" size={16} /></button>
                )}
              </div>
            </div>
          );
        })}
        {seen && <div className="dm-seen">Seen</div>}
        {t.awaitingReply && t.messages.length > 0 && (
          <p className="muted small center" style={{ marginTop: 10 }}>
            Request sent. {name} will see your messages in their requests{t.requestsLeft !== undefined ? `. You can send ${t.requestsLeft} more until they accept.` : "."}
          </p>
        )}
        <div ref={endRef} />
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
        <form className="dm-compose" onSubmit={send}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Message..."
            rows={1}
            maxLength={2000}
            aria-label="Message"
          />
          {text.trim() && <button className="dm-send" disabled={sending}>Send</button>}
        </form>
      ) : (
        <div className="dm-request">
          <p className="small muted" style={{ margin: 0 }}>{t.cantReason}</p>
          {t.blockedByMe && <button className="btn sm" onClick={() => action("unblock")}>Unblock</button>}
        </div>
      )}
      {err && <p className="error small" style={{ margin: "4px 12px" }}>{err}</p>}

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
        <div className="modal-back" onClick={() => setMsgMenu(null)}>
          <div className="modal sheet-list" onClick={(e) => e.stopPropagation()}>
            <div className="muted small center" style={{ padding: "4px 0 10px" }}>{dayLabel(msgMenu.createdAt)}</div>
            {msgMenu.body && <button onClick={() => { navigator.clipboard?.writeText(msgMenu.body).catch(() => {}); setMsgMenu(null); flash("Copied"); }}>Copy</button>}
            {msgMenu.mine ? <button className="bad" onClick={() => onMessage(msgMenu, "unsend")}>Unsend</button> : <button className="bad" onClick={() => onMessage(msgMenu, "report")}>Report</button>}
            <button onClick={() => setMsgMenu(null)}>Cancel</button>
          </div>
        </div>
      )}
      {reporting && (
        <div className="modal-back" onClick={() => setReporting(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Report message</h2>
            <p className="muted">Harassment, spam, a scam or something that feels unsafe? A curator will see this one message and your reason, nothing else from your chat. If you're in danger, call 911.</p>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong? (optional)" maxLength={500} />
            <div className="row">
              <button className="btn dark" onClick={async () => {
                try {
                  await call(`/api/messages/m/${reporting.id}`, { action: "report", reason });
                  setReporting(null);
                  setReason("");
                  flash("Thanks. A curator will review it");
                } catch (e) {
                  flash((e as Error).message);
                }
              }}>Send report</button>
              <button className="btn" onClick={() => setReporting(null)}>Cancel</button>
              {!t.blockedByMe && <button className="btn danger" onClick={() => { setReporting(null); action("block"); }}>Block {name}</button>}
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
