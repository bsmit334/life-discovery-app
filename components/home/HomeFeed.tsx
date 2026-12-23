"use client";
import "./home-feed.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { HomeMedia, HomeMore } from "@/lib/homeMix";
import type { PostView } from "@/lib/types";
import PinGrid from "../PinGrid";
import PullRefresh from "../PullRefresh";
import EventCards from "./EventCards";
import SectionCard from "./SectionCard";
import { OfficialCard, PostedCard } from "./MediaCard";

const PostMenu = dynamic(() => import("../PostMenu"), { ssr: false });
const MoreSheet = dynamic(() => import("../more/MoreSheet"), { ssr: false });
const EditMore = dynamic(() => import("../more/EditMore"), { ssr: false });
const SendTo = dynamic(() => import("../messages/SendTo"), { ssr: false });

/** What loaded as you scrolled, kept while the app is open: coming back from a page puts you where you were. */
let kept: { page: string; more: HomeMore[] } | null = null;

/**
 * Home as one feed: stories, a video or photo, then things to do and more videos, taking turns. It keeps going as you
 * scroll, a piece at a time, until there's nothing in the city you haven't been shown.
 * Only the video in the middle of the screen plays, without sound, and never for people who asked their
 * device for less motion or less data.
 */
export default function HomeFeed({ media, blocks, onPage, city, today, swipe, lead, top, end, meId }: {
  media: HomeMedia[]; /** Shelves and cards between the videos. */ blocks: React.ReactNode[];
  /** Ids of the ideas and events in `blocks`. */ onPage: string[]; /** The city's name. */ city: string; today: string;
  /** The swipe card (components/swipe): one section among the others, a little way down. Its card carries data-media, so only one thing plays at a time. */ swipe?: React.ReactNode;
  /** A big photo to open with, for a day with no videos or posts at all. */ lead: React.ReactNode;
  /** Opens the page: stories and sections. */ top: React.ReactNode; /** Only once everything has been shown. */ end: React.ReactNode; meId: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [muted, setMuted] = useState(true);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<PostView | null>(null);
  const [sending, setSending] = useState<PostView | null>(null);
  const [opened, setOpened] = useState<PostView | null>(null); // "See more"
  const [editing, setEditing] = useState<PostView | null>(null);
  const [teasers, setTeasers] = useState<Record<string, string | undefined>>({}); // changed just now
  const teaser = (p: PostView) => (p.id in teasers ? teasers[p.id] : p.more);
  const [toast, setToast] = useState("");
  const flash = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), m.startsWith("Copy this link") ? 8000 : 2000);
  }, []);

  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setAuto(!saver && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // More of Home, asked for well before the bottom of the page so you don't see it load.
  const page = `${meId} ${city} ${today} ${onPage.join()}`;
  const [more, setMore] = useState<HomeMore[]>(() => (kept?.page === page ? kept.more : []));
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const done = more.at(-1)?.done ?? false;
  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setFailed(false);
    const seen = [...onPage, ...media.map((m) => m.key), ...more.flatMap((m) => [...m.cards.map((c) => c.activity.id), ...m.events.map((e) => e.id), ...(m.section ? [m.section.example.activity.id] : []), ...(m.media ? [m.media.key] : [])])];
    try {
      const next = await call<HomeMore>("/api/home/more", { seen, step: more.length });
      const all = [...more, next];
      kept = { page, more: all };
      setMore(all);
    } catch { setFailed(true); }
    loading.current = false;
  }, [onPage, media, more, page]);
  useEffect(() => {
    const el = bottom.current;
    if (!el || done || failed || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) load(); }, { rootMargin: "1800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [load, done, failed]);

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
  }, [media, gone, more]);

  const shown = media.filter((m) => !gone.has(m.key));
  const later = more.map((m) => (m.media && !gone.has(m.media.key) ? m.media : null));
  const order = [...shown, ...later.filter((m) => m !== null)];
  const at = order.findIndex((m) => m.key === active);
  const card = (m: HomeMedia, i: number) => m.kind === "official"
    ? <OfficialCard key={m.key} v={m.video} active={active === m.key} auto={auto} first={i === 0} />
    : <PostedCard key={m.key} item={m.item} active={active === m.key} near={i === 0 || Math.abs(i - Math.max(0, at)) <= 1} auto={auto} first={i === 0} muted={muted} onMute={() => setMuted((x) => !x)} onMenu={setMenu} more={teaser(m.item.post)} onMore={() => setOpened(m.item.post)} onSend={setSending} flash={flash} mine={m.item.post.author.id === meId} />;

  const rows: React.ReactNode[] = [];
  for (let i = 1; i < Math.max(shown.length, blocks.length + 1); i++) {
    if (blocks[i - 1]) rows.push(<div className="hf-block" key={`b${i}`}>{blocks[i - 1]}</div>);
    if (i === 1 && swipe) rows.push(<div className="hf-block hf-swipe" key="swipe">{swipe}</div>);
    if (shown[i]) rows.push(card(shown[i], i));
  }
  return (
    <div className="hf" ref={root}>
      <PullRefresh top={media[0]?.key} note="Refreshed with new picks" onStart={() => { kept = null; }} />
      <div className="hf-block hf-top">{top}</div>
      {shown[0] ? card(shown[0], 0) : lead}
      {rows}
      {more.map((m, i) => {
        const v = later[i];
        return (
          <Fragment key={`m${i}`}>
            {v && card(v, order.indexOf(v))}
            {m.events.length > 0 && <div className="hf-block"><div className="row between"><h2 className="section-title">Coming up in {city}</h2><Link href="/events" className="btn sm">See all</Link></div><EventCards events={m.events} from={today} /></div>}
            {m.section && <div className="hf-block"><SectionCard pick={m.section} /></div>}
            {m.cards.length > 0 && <div className="hf-block"><PinGrid even recs={m.cards} /></div>}
          </Fragment>
        );
      })}
      {done ? end : (
        <div className="hf-more" ref={bottom}>
          {failed ? <><p className="muted">More didn&apos;t load. Check your connection.</p><button className="btn" onClick={load}>Try again</button></> : <span className="hf-wait" role="status" aria-label="Loading more" />}
        </div>
      )}
      {sending && <SendTo share={{ kind: "post", id: sending.id }} link={`/p/${sending.id}`} onClose={() => setSending(null)} onDone={(m) => { setSending(null); flash(m); }} />}
      {opened && <MoreSheet post={opened} mine={opened.author.id === meId} onClose={() => setOpened(null)} onEdit={() => { setEditing(opened); setOpened(null); }} />}
      {editing && <EditMore postId={editing.id} onClose={() => setEditing(null)} onSaved={(m, t) => { setTeasers((x) => ({ ...x, [editing.id]: t })); setEditing(null); flash(m); }} />}
      {menu && <PostMenu post={{ ...menu, more: teaser(menu) }} onMore={() => { setEditing(menu); setMenu(null); }} mine={menu.author.id === meId} onClose={() => setMenu(null)} onDone={(m, removed) => { flash(m); if (removed) setGone((g) => new Set(g).add(menu.id)); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
