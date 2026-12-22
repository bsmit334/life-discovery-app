"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { StoryRing } from "@/lib/stories";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";
import Icon from "./Icon";
import StoryViewer, { firstUnseen } from "./stories/StoryViewer";

const StoryMaker = dynamic(() => import("./stories/StoryMaker"), { ssr: false });

/** Stories from people you follow, as rings at the top of Home and Following. Yours is always first. */
export default function StoriesBar({ initial, me, uploads, children }: { initial: StoryRing[]; me: Profile; uploads: boolean; /** More circles for the same row, after the stories. */ children?: React.ReactNode }) {
  const [rings, setRings] = useState(initial);
  // The list is fixed while you watch, so nothing moves under your thumb.
  const [open, setOpen] = useState<{ rings: StoryRing[]; ring: number; story: number } | null>(null);
  const [making, setMaking] = useState(false);
  const mine = rings.find((r) => r.isMe);
  const others = rings.filter((r) => !r.isMe);

  async function refresh() {
    const r = await fetch("/api/stories").then((x) => x.json()).catch(() => null);
    if (r?.rings) setRings(r.rings);
  }
  const watch = (list: StoryRing[], ring: number) => setOpen({ rings: list, ring, story: firstUnseen(list[ring]) });

  return (
    <>
      <nav className={`out-now ${children ? "with-sections" : ""}`} aria-label={children ? "Stories and sections" : "Stories"}>
        <div className="story">
          <button className="story-ring-btn" onClick={() => (mine ? watch([mine], 0) : setMaking(true))} aria-label={mine ? "Watch your story" : "Add to your story"}>
            <span className={`story-ring ${mine ? "live" : "add"}`}><Avatar p={me} size={60} /></span>
          </button>
          <button className="story-plus" onClick={() => setMaking(true)} aria-label="Add photos to your story"><Icon name="plus" size={14} /></button>
          <span className="story-label">Your story</span>
        </div>
        {others.map((r, i) => (
          <button key={r.user.id} className="story" aria-label={`${r.user.username}'s story${r.seen ? ", seen" : ""}`} onClick={() => watch(others, i)}>
            <span className={`story-ring live ${r.seen ? "seen" : ""} ${r.stories.some((s) => s.audience === "close" && !s.seen) ? "close" : ""}`}><Avatar p={r.user} size={60} /></span>
            <span className="story-label">{r.user.username}</span>
          </button>
        ))}
        {others.length === 0 && !children && (
          <div className="out-now-hint muted small">
            Out somewhere or trying something new? Share it for 24 hours. <Link href="/people" className="linkish">Find friends</Link>
          </div>
        )}
        {children}
      </nav>
      {open && <StoryViewer rings={open.rings} start={open} onChanged={refresh} onClose={() => { setOpen(null); refresh(); }} />}
      {making && <StoryMaker uploads={uploads} onClose={() => { setMaking(false); refresh(); }} onDone={() => { setMaking(false); refresh(); }} />}
    </>
  );
}
