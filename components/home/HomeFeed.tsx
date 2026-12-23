"use client";
import "./home-feed.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeMedia } from "@/lib/homeMix";
import type { PostView } from "@/lib/types";
import { OfficialCard, PostedCard } from "./MediaCard";

const PostMenu = dynamic(() => import("../PostMenu"), { ssr: false });
const SendTo = dynamic(() => import("../messages/SendTo"), { ssr: false });

/**
 * Home as one feed: a video or photo first, then things to do, taking turns. It ends.
 * Only the video in the middle of the screen plays, without sound, and never for people who asked their
 * device for less motion or less data.
 */
export default function HomeFeed({ media, blocks, swipe, lead, top, end, meId }: {
  media: HomeMedia[]; /** Shelves and cards between the videos. */ blocks: React.ReactNode[];
  /** The swipe card (components/swipe). While it shows something it opens the page and the first video follows the stories. Its card carries data-media, so only one thing plays at a time. */ swipe?: React.ReactNode;
  /** A big photo to open with, for a day with no videos or posts at all. */ lead: React.ReactNode;
  /** Right under the first video: stories and sections. */ top: React.ReactNode; end: React.ReactNode; meId: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [muted, setMuted] = useState(true);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<PostView | null>(null);
  const [sending, setSending] = useState<PostView | null>(null);
  const [toast, setToast] = useState("");
  const flash = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), m.startsWith("Copy this link") ? 8000 : 2000);
  }, []);

  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setAuto(!saver && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Which one is showing: the most visible, once at least 60% of it is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const share = new Map<string, number>();
    const io = new IntersectionObserver((es) => {
      for (const e of es) share.set((e.target as HTMLElement).dataset.media!, e.intersectionRatio);
      const best = [...share].filter(([, r]) => r >= 0.6).sort((a, b) => b[1] - a[1])[0];
      setActive(best?.[0] ?? null);
    }, { threshold: [0, 0.6, 0.8, 1] });
    el.querySelectorAll("[data-media]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [media, gone]);

  const shown = media.filter((m) => !gone.has(m.key));
  const at = shown.findIndex((m) => m.key === active);
  const card = (m: HomeMedia, i: number) => m.kind === "official"
    ? <OfficialCard key={m.key} v={m.video} active={active === m.key} auto={auto} first={i === 0} />
    : <PostedCard key={m.key} item={m.item} active={active === m.key} near={i === 0 || Math.abs(i - Math.max(0, at)) <= 1} auto={auto} first={i === 0} muted={muted} onMute={() => setMuted((x) => !x)} onMenu={setMenu} onSend={setSending} flash={flash} mine={m.item.post.author.id === meId} />;

  const rows: React.ReactNode[] = [];
  for (let i = 1; i < Math.max(shown.length, blocks.length + 1); i++) {
    if (blocks[i - 1]) rows.push(<div className="hf-block" key={`b${i}`}>{blocks[i - 1]}</div>);
    if (shown[i]) rows.push(card(shown[i], i));
  }
  return (
    <div className="hf" ref={root}>
      <div className="hf-swipe">{swipe}</div>
      <div className="hf-first">{shown[0] ? card(shown[0], 0) : lead}</div>
      <div className="hf-block hf-top">{top}</div>
      {rows}
      {end}
      {sending && <SendTo share={{ kind: "post", id: sending.id }} link={`/p/${sending.id}`} onClose={() => setSending(null)} onDone={(m) => { setSending(null); flash(m); }} />}
      {menu && <PostMenu post={menu} mine={menu.author.id === meId} onClose={() => setMenu(null)} onDone={(m, removed) => { flash(m); if (removed) setGone((g) => new Set(g).add(menu.id)); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
