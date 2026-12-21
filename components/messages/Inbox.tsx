"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { timeAgo } from "@/lib/client";
import type { InboxRow } from "@/lib/messages";
import Avatar from "../Avatar";
import Icon from "../Icon";
import PeoplePicker, { type Person } from "./PeoplePicker";

/** Messages: your chats, and requests from people you don't follow. Checks for new ones every 15 seconds. */
export default function Inbox({ initial, tab }: { initial: { chats: InboxRow[]; requests: InboxRow[] }; tab: "chats" | "requests" }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [composing, setComposing] = useState(false);
  const [picked, setPicked] = useState<Person[]>([]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/messages").then((r) => (r.ok ? r.json() : null)).then((j) => j?.available && setData(j)).catch(() => {});
    };
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);

  const list = tab === "requests" ? data.requests : data.chats;
  return (
    <div className="dm-inbox">
      <div className="row between" style={{ margin: "8px 0 12px", flexWrap: "nowrap" }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Messages</h1>
        <button className="icon-btn" onClick={() => setComposing(true)} aria-label="New message" title="New message"><Icon name="create" size={24} /></button>
      </div>
      <div className="tabs">
        <Link href="/messages" replace className={tab === "chats" ? "on" : ""}>Chats</Link>
        <Link href="/messages?tab=requests" replace className={tab === "requests" ? "on" : ""}>Requests{data.requests.length ? ` (${data.requests.length})` : ""}</Link>
      </div>
      {tab === "requests" && <p className="muted small">Messages from people you don't follow. They won't know you've seen them until you accept. <Link href="/settings#messages" className="linkish">Request settings</Link></p>}

      {list.length === 0 ? (
        <div className="center" style={{ padding: "48px 16px" }}>
          <div className="empty-ring"><Icon name="chat" size={34} /></div>
          <h2>{tab === "requests" ? "No message requests" : "Your messages"}</h2>
          {tab === "chats" && <>
            <p className="muted">Message a friend about a plan, or send them an idea you found.</p>
            <button className="btn primary" onClick={() => setComposing(true)}>Send message</button>
          </>}
        </div>
      ) : (
        <div className="dm-list">
          {list.map((c) => (
            <Link key={c.id} href={`/messages/${c.other.username}`} className={`dm-row ${c.unread ? "unread" : ""}`}>
              <Avatar p={c.other} size={56} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ellipsis dm-name">{c.other.name || c.other.username}</span>
                <span className="dm-preview">
                  <span className="ellipsis">{c.lastFromMe ? `You: ${c.preview}` : c.preview}</span>
                  <span className="dm-time">· {timeAgo(c.lastAt)}</span>
                </span>
                {c.awaitingReply && <span className="muted small">Request sent</span>}
              </span>
              {c.unread && <span className="dm-dot" aria-label="New" />}
            </Link>
          ))}
        </div>
      )}

      {composing && (
        <div className="modal-back" onClick={() => setComposing(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2 style={{ margin: 0 }}>New message</h2><button className="icon-btn" onClick={() => setComposing(false)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            <PeoplePicker picked={picked} onPick={setPicked} />
            <button className="btn primary block" disabled={!picked.length} onClick={() => router.push(`/messages/${picked[0].username}`)}>Chat</button>
          </div>
        </div>
      )}
    </div>
  );
}
