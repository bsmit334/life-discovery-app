"use client";
// The parts of the story pages that need the browser: a story opened from a link, the maker on its own page, and the archive.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Story, StoryRing } from "@/lib/stories";
import Icon from "../Icon";
import StoryMaker, { type MakerStart } from "./StoryMaker";
import StoryViewer from "./StoryViewer";

/** Back to where they came from, or somewhere sensible if they opened the link directly. */
function useLeave(home: string) {
  const router = useRouter();
  return () => { if (document.referrer.startsWith(location.origin) || history.length > 2) router.back(); else router.replace(home); };
}

/** Stories draw over the whole page, which only exists once we're in the browser. */
function useInBrowser() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  return on;
}

export function OneStory({ ring, start }: { ring: StoryRing; start: number }) {
  const leave = useLeave(`/u/${ring.user.username}`);
  return useInBrowser() && <StoryViewer rings={[ring]} start={{ ring: 0, story: start }} onClose={leave} />;
}

export function MakerPage({ uploads, start }: { uploads: boolean; start?: MakerStart }) {
  const router = useRouter();
  const leave = useLeave("/home");
  return useInBrowser() && <StoryMaker uploads={uploads} start={start} onClose={leave} onDone={() => { router.replace("/home"); router.refresh(); }} />;
}

export function Archive({ ring }: { ring: StoryRing | null }) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  if (!ring) return <div className="center" style={{ padding: "48px 16px" }}><Icon name="archive" size={34} /><h2>No past stories yet</h2><p className="muted">Photo stories land here after 24 hours. Only you can see them.</p></div>;
  const day = (s: Story) => new Date(s.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return (
    <>
      <div className="st-archive">
        {ring.stories.map((s, i) => <button key={s.id} onClick={() => setOpen(i)} aria-label={`Story from ${day(s)}`}><img src={s.mediaUrl} alt="" loading="lazy" /><span>{day(s)}</span></button>)}
      </div>
      {open !== null && <StoryViewer archive rings={[ring]} start={{ ring: 0, story: open }} onChanged={() => router.refresh()} onClose={() => setOpen(null)} />}
    </>
  );
}
