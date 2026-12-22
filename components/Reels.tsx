"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { PostView } from "@/lib/types";
import Avatar from "./Avatar";
import Comments from "./Comments";
import Icon from "./Icon";
import PostMedia, { SlideMedia, TrimmedVideo } from "./PostMedia";
import PostMenu from "./PostMenu";
import { sendEvent } from "./track";
import { slidesOf } from "@/lib/postMedia";
import { shareLink, shareMessage } from "@/lib/share";

/** Full-screen vertical feed: swipe/scroll one post at a time; videos autoplay muted. */
export default function Reels({ posts, meId }: { posts: PostView[]; meId: string }) {
  const [items, setItems] = useState(posts);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState<PostView | null>(null);
  const [talk, setTalk] = useState<PostView | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const seenFeatured = useRef(new Set<string>());
  // Featured (paid) reels: count one impression per visit, for the business's totals.
  useEffect(() => {
    const f = items[active]?.featured;
    if (f && !seenFeatured.current.has(f.placementId)) {
      seenFeatured.current.add(f.placementId);
      sendEvent({ type: "featured_impression", placementId: f.placementId, surface: "reels" });
    }
  }, [active, items]);
  const featuredClick = (p: PostView) => p.featured && sendEvent({ type: "featured_click", placementId: p.featured.placementId, surface: "reels" });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-i]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [items.length]);

  useEffect(() => {
    root.current?.querySelectorAll("video").forEach((v) => {
      const i = Number(v.closest<HTMLElement>("[data-i]")?.dataset.i);
      if (i === active) v.play().catch(() => {});
      else v.pause();
    });
  }, [active, items.length]);

  // Count a view once a post has been on screen for 2 seconds (totals only, for the creator).
  const viewed = useRef(new Set<string>());
  useEffect(() => {
    const p = items[active];
    if (!p || p.author.id === meId || viewed.current.has(p.id)) return;
    const t = setTimeout(() => {
      viewed.current.add(p.id);
      fetch(`/api/posts/${p.id}/view`, { method: "POST" }).catch(() => {});
    }, 2000);
    return () => clearTimeout(t);
  }, [active, items, meId]);

  useEffect(() => {
    // Arrow keys on desktop.
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea, .modal")) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const next = Math.max(0, Math.min(items.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
      root.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, items.length]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), m.startsWith("Copy this link") ? 8000 : 1800);
  };
  const patch = (id: string, p: Partial<PostView>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function like(p: PostView, value = !p.liked) {
    patch(p.id, { liked: value, likes: p.likes + (value === p.liked ? 0 : value ? 1 : -1) });
    try {
      const r = await call<{ liked: boolean; likes: number }>(`/api/posts/${p.id}/like`, { like: value });
      patch(p.id, r);
    } catch (e) {
      flash((e as Error).message);
    }
  }
  async function save(p: PostView) {
    try {
      await call(`/api/posts/${p.id}/save`);
      flash("Saved to your Life Board");
    } catch (e) {
      flash((e as Error).message);
    }
  }
  async function share(p: PostView) {
    const url = `${location.origin}/p/${p.id}`;
    const msg = shareMessage(await shareLink(url, `@${p.author.username}`), url);
    if (msg) flash(msg);
  }

  return (
    <>
      <h1 className="sr-only">Reels</h1>
      <div className="reels" ref={root}>
        {items.length === 0 && (
          <div className="reel" style={{ alignItems: "center", color: "#fff", textAlign: "center", padding: 24 }}>
            <div><h2>No reels yet</h2><p>Be the first to post something.</p><Link className="btn white" href="/new">New post</Link></div>
          </div>
        )}
        {items.map((p, i) => (
          <section className="reel" data-i={i} key={p.id}>
            <div className="reel-frame">
              <Media p={p} active={i === active} near={Math.abs(i - active) <= 2} muted={muted} onTap={() => setMuted((m) => !m)} onDoubleTap={() => !p.liked && like(p, true)} />
              <div className="reel-top">
                <b>Reels</b>
                <Link href="/new" className="reel-icon" aria-label="New post"><Icon name="camera" size={26} /></Link>
              </div>
              {p.mediaKind === "video" && (
                <button className="reel-mute" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"}><Icon name={muted ? "muted" : "sound"} size={18} /></button>
              )}
              <div className="reel-rail">
                <button onClick={() => like(p)} aria-label={p.liked ? "Unlike" : "Like"} className={p.liked ? "liked" : ""}>
                  <Icon name={p.liked ? "heart" : "heartline"} size={30} /><span>{p.likes || ""}</span>
                </button>
                <button onClick={() => setTalk(p)} aria-label="Comments"><Icon name="chat" size={28} /><span>Comment</span></button>
                <button onClick={() => save(p)} aria-label="Save to Life Board"><Icon name="bookmark" size={28} /><span>Save</span></button>
                <button onClick={() => share(p)} aria-label="Share"><Icon name="share" size={28} /><span>Share</span></button>
                <button onClick={() => setMenu(p)} aria-label="More"><Icon name="dots" size={26} /></button>
              </div>
              <div className="reel-info">
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <Link href={`/u/${p.author.username}`} className="row" style={{ flexWrap: "nowrap", gap: 10 }} onClick={() => featuredClick(p)}>
                    <Avatar p={p.author} size={34} ring />
                    <b>{p.author.username}</b>
                  </Link>
                  {p.author.id !== meId && <FollowChip username={p.author.username} />}
                </div>
                {p.featured ? <span className="paid-tag">{p.featured.label}</span> : p.sponsored && <span className="paid-tag">Paid partnership</span>}
                <Caption text={p.caption} />
                {p.activityId && p.activityTitle && (
                  <Link href={`/activity/${p.activityId}`} className="reel-idea" onClick={() => featuredClick(p)}>Try it: {p.activityTitle} ›</Link>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
      {talk && (
        <div className="modal-back" onClick={() => setTalk(null)}>
          <div className="modal comments-sheet" role="dialog" aria-label="Comments" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>Comments</h2><button className="icon-btn" aria-label="Close" onClick={() => setTalk(null)}><Icon name="x" size={18} /></button></div>
            <Comments key={talk.id} postId={talk.id} meId={meId} sheet />
          </div>
        </div>
      )}
      {menu && (
        <PostMenu
          post={menu}
          mine={menu.author.id === meId}
          onClose={() => setMenu(null)}
          onDone={(m, removed, patch) => {
            flash(m);
            if (patch?.pinned !== undefined) setItems((xs) => xs.map((x) => (x.id === menu.id ? { ...x, pinned: patch.pinned } : x)));
            if (removed) setItems((xs) => xs.filter((x) => x.id !== menu.id));
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function Media({ p, active, near, muted, onTap, onDoubleTap }: { p: PostView; active: boolean; near: boolean; muted: boolean; onTap: () => void; onDoubleTap: () => void }) {
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tap = () => {
    const t = Date.now();
    if (t - last.current < 300) {
      clearTimeout(timer.current);
      onDoubleTap();
      setBurst((b) => b + 1);
    } else if (p.mediaKind === "video") timer.current = setTimeout(onTap, 300);
    last.current = t;
  };
  return (
    <div className="reel-media" onClick={tap}>
      {p.mediaKind === "video" ? (
        near ? <TrimmedVideo s={slidesOf(p)[0]} muted={muted} loop playsInline preload={active ? "auto" : "metadata"} /> : null
      ) : slidesOf(p).length > 1 ? (
        <PostMedia post={{ ...p, aspect: undefined }} fit="cover" imgProps={{ loading: near ? "eager" : "lazy" }} />
      ) : (
        <SlideMedia s={slidesOf(p)[0]} imgProps={{ className: active ? "kb" : "", loading: near ? "eager" : "lazy" }} />
      )}
      {burst > 0 && <span key={burst} className="burst"><Icon name="heart" size={96} /></span>}
    </div>
  );
}

function Caption({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <p className={`reel-caption ${open ? "open" : ""}`} onClick={() => setOpen((o) => !o)}>
      {text}
    </p>
  );
}

function FollowChip({ username }: { username: string }) {
  const [state, setState] = useState<"idle" | "following">("idle");
  if (state === "following") return <span className="follow-chip done">Following</span>;
  return (
    <button
      className="follow-chip"
      onClick={async () => {
        setState("following");
        await call(`/api/users/${username}/follow`, { follow: true }).catch(() => setState("idle"));
      }}
    >
      Follow
    </button>
  );
}
