"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, timeAgo } from "@/lib/client";
import { announceSaved } from "@/components/SaveSheet";
import type { PostView } from "@/lib/types";
import Avatar from "./Avatar";
import Icon from "./Icon";
import { say } from "./live";
import PostMedia from "./PostMedia";
import PostMenu from "./PostMenu";
import MoreSheet from "./more/MoreSheet";
import EditMore from "./more/EditMore";
import SendTo from "./messages/SendTo";

/** Single post page, laid out like an Instagram post. */
export default function PostCard({ initial, meId, isFollowing, guest, extra, children }: {
  initial: PostView; meId: string; isFollowing: boolean;
  /** Not signed in: like, save, follow and the menu ask them to sign up first. */ guest?: boolean;
  /** Shown under the caption (booking links on a creator's post). */ extra?: React.ReactNode;
  /** Tags, reactions and comments, under the actions. */ children?: React.ReactNode;
}) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [following, setFollowing] = useState(isFollowing);
  const [menu, setMenu] = useState(false);
  const [sending, setSending] = useState(false);
  const [more, setMore] = useState<"open" | "edit" | null>(null);
  const [toast, setToast] = useState("");
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), m.startsWith("Copy this link") ? 8000 : 1800);
  };
  const mine = p.author.id === meId;
  const join = () => router.push(`/signup?next=${encodeURIComponent(`/p/${p.id}`)}`);

  async function like() {
    if (guest) return join();
    const value = !p.liked;
    setP({ ...p, liked: value, likes: p.likes + (value ? 1 : -1) });
    const r = await call<{ liked: boolean; likes: number }>(`/api/posts/${p.id}/like`, { like: value }).catch(() => null);
    if (r) setP((x) => ({ ...x, ...r }));
  }

  return (
    <div className="post-page">
      <div className="post-media">
        <PostMedia post={p} video={{ controls: true, playsInline: true, loop: true, autoPlay: true, muted: true }} imgProps={{ onDoubleClick: () => !p.liked && like() }} />
      </div>
      <div className="post-side">
        <div className="post-head">
          <Link href={`/u/${p.author.username}`} className="row" style={{ flexWrap: "nowrap", gap: 10, flex: 1 }}>
            <Avatar p={p.author} size={36} />
            <b>{p.author.username}</b>
          </Link>
          {!mine && (
            <button className={`btn sm ${following ? "" : "primary"}`} onClick={async () => {
              if (guest) return join();
              setFollowing(!following);
              const r = await call<{ notice?: string }>(`/api/users/${p.author.username}/follow`, { follow: !following }).catch(() => setFollowing(following));
              if (r?.notice) say(r.notice);
            }}>{following ? "Following" : "Follow"}</button>
          )}
          <button className="icon-btn" onClick={() => (guest ? join() : setMenu(true))} aria-label="More"><Icon name="dots" size={22} /></button>
        </div>
        <div className="post-body">
          {p.archived && <p className="notice">Archived: only you can see this post.</p>}
          {p.status === "hidden" && <p className="notice">Only you can see this post. A curator hid it, or is about to check it.</p>}
          {p.sponsored && <span className="paid-tag">Paid partnership</span>}
          {p.caption && <p><Link href={`/u/${p.author.username}`}><b>{p.author.username}</b></Link> {p.caption}</p>}
          {p.activityId && p.activityTitle && <Link href={`/activity/${p.activityId}`} className="idea-chip">Try it: {p.activityTitle} ›</Link>}
          {p.more && <button className="post-more" onClick={() => setMore("open")}><Icon name="note" size={20} /><span><b>See more</b><span className="ellipsis">{p.more}</span></span><Icon name="right" size={16} /></button>}
          {extra}
        </div>
        <div className="post-actions">
          <div className="row">
            <button className={`icon-btn ${p.liked ? "liked" : ""}`} onClick={like} aria-label="Like" aria-pressed={!!p.liked}><Icon name={p.liked ? "heart" : "heartline"} size={26} /></button>
            <button className="icon-btn" aria-label="Send to a friend" onClick={() => (guest ? join() : setSending(true))}><Icon name="share" size={24} /></button>
            {!guest && <Link className="icon-btn" href={`/reels?start=${p.id}`} aria-label="Watch in Reels"><Icon name="reels" size={24} /></Link>}
            <button className="icon-btn" style={{ marginLeft: "auto" }} aria-label="Save to Life Board" onClick={async () => {
              if (guest) return join();
              await call(`/api/posts/${p.id}/save`).then(() => announceSaved({ postId: p.id }), (e) => flash(e.message));
            }}><Icon name="bookmark" size={24} /></button>
          </div>
          <b className="small">{p.likes} like{p.likes === 1 ? "" : "s"}</b>
          <div className="muted small">{timeAgo(p.createdAt)}</div>
        </div>
        {children}
      </div>
      {sending && <SendTo share={{ kind: "post", id: p.id }} link={`/p/${p.id}`} story={(mine || p.author.accountType !== "person") && !p.archived ? p.id : undefined} onClose={() => setSending(false)} onDone={flash} />}
      {more === "open" && <MoreSheet post={p} mine={mine} onClose={() => setMore(null)} onEdit={() => setMore("edit")} />}
      {more === "edit" && <EditMore postId={p.id} onClose={() => setMore(null)} onSaved={(m, teaser) => { setMore(null); setP((x) => ({ ...x, more: teaser })); flash(m); }} />}
      {menu && (
        <PostMenu post={p} mine={mine} onMore={() => { setMenu(false); setMore("edit"); }} onClose={() => setMenu(false)} onDone={(m, removed, patch) => {
          flash(m);
          if (patch) setP((x) => ({ ...x, ...patch }));
          else if (removed) router.push(`/u/${p.author.username}`);
        }} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
