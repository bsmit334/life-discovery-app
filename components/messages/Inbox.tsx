"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { GroupRow } from "@/lib/groupChats";
import type { InboxRow } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { Faces, GROUP_NOTE } from "./bits";
import PeoplePicker, { type Person } from "./PeoplePicker";

/** Messages: your chats, and requests from people you don't follow. Checks for new ones every 15 seconds. */
export default function Inbox({ initial, tab }: { initial: { chats: InboxRow[]; requests: InboxRow[]; groups: GroupRow[] }; tab: "chats" | "requests" }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [composing, setComposing] = useState(false);
  const [picked, setPicked] = useState<Person[]>([]);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/messages").then((r) => (r.ok ? r.json() : null)).then((j) => j?.available && setData(j)).catch(() => {});
    };
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);

  async function start() {
    if (picked.length === 1) return router.push(`/messages/${picked[0].username}`);
    setBusy(true);
    setErr("");
    try {
      const { chatId, failed } = await call<{ chatId: string; failed: { error: string }[] }>("/api/messages/g", { usernames: picked.map((p) => p.username), title });
      if (failed.length) sessionStorage.setItem(GROUP_NOTE, failed.map((f) => f.error).join(" "));
      router.push(`/messages/g/${chatId}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const waiting = data.requests.length + data.groups.filter((g) => g.isRequest).length;
  const list = [
    ...(tab === "requests" ? data.requests : data.chats).map((c) => ({
      id: c.id, href: `/messages/${c.other.username}`, face: <Avatar p={c.other} size={56} />, name: c.other.name || c.other.username,
      preview: c.lastFromMe ? `You: ${c.preview}` : c.preview, lastAt: c.lastAt, unread: c.unread, sub: c.awaitingReply ? "Request sent" : "", muted: false,
    })),
    ...data.groups.filter((g) => g.isRequest === (tab === "requests")).map((g) => ({
      id: g.id, href: `/messages/g/${g.id}`, face: <Faces people={g.faces} size={56} />, name: g.name, preview: g.preview, lastAt: g.lastAt, unread: g.unread, sub: "", muted: g.muted,
    })),
  ].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return (
    <div className="dm-inbox">
      <div className="row between" style={{ margin: "8px 0 12px", flexWrap: "nowrap" }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Messages</h1>
        <button className="icon-btn" onClick={() => setComposing(true)} aria-label="New message" title="New message"><Icon name="create" size={24} /></button>
      </div>
      <div className="tabs">
        <Link href="/messages" replace className={tab === "chats" ? "on" : ""}>Chats</Link>
        <Link href="/messages?tab=requests" replace className={tab === "requests" ? "on" : ""}>Requests{waiting ? ` (${waiting})` : ""}</Link>
      </div>
      {tab === "requests" && <p className="muted small">Messages and group invites from people you don't follow. They won't know you've seen them until you accept. <Link href="/settings#messages" className="linkish">Request settings</Link></p>}

      {list.length === 0 ? (
        <div className="center" style={{ padding: "48px 16px" }}>
          <div className="empty-ring"><Icon name="chat" size={34} /></div>
          <h2>{tab === "requests" ? "No message requests" : "Your messages"}</h2>
          {tab === "chats" && <>
            <p className="muted">Message a friend, or start a group chat for your next plan.</p>
            <button className="btn primary" onClick={() => setComposing(true)}>Send message</button>
          </>}
        </div>
      ) : (
        <div className="dm-list">
          {list.map((c) => (
            <Link key={c.id} href={c.href} className={`dm-row ${c.unread ? "unread" : ""}`}>
              {c.face}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ellipsis dm-name">{c.name}</span>
                <span className="dm-preview">
                  <span className="ellipsis">{c.preview}</span>
                  <span className="dm-time">· {timeAgo(c.lastAt)}</span>
                </span>
                {c.sub && <span className="muted small">{c.sub}</span>}
              </span>
              {c.muted && <span className="muted" title="Muted" style={{ display: "flex" }}><Icon name="muted" size={16} /></span>}
              {c.unread && <span className="dm-dot" aria-label="New" />}
            </Link>
          ))}
        </div>
      )}

      {composing && (
        <div className="modal-back" onClick={() => setComposing(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2 style={{ margin: 0 }}>New message</h2><button className="icon-btn" onClick={() => setComposing(false)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            <PeoplePicker multi picked={picked} onPick={setPicked} />
            {picked.length > 1 && <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Group name (optional)" maxLength={60} aria-label="Group name" />}
            {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
            <button className="btn primary block" disabled={!picked.length || busy} onClick={start}>{picked.length > 1 ? `Start group chat (${picked.length + 1})` : "Chat"}</button>
            {picked.length < 2 && <p className="muted small center" style={{ margin: 0 }}>Pick two or more people for a group chat.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
