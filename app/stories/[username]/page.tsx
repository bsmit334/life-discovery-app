import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import { OneStory } from "@/components/stories/StoryPages";
import { requirePageUser } from "@/lib/session";
import { movedTo } from "@/lib/social";
import { storyRingOf } from "@/lib/stories";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Story · Lively", robots: { index: false } };

/** One person's stories, opened from a message, a notification or a link. ?s= starts at a certain one. */
export default async function Page({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ s?: string }> }) {
  const username = decodeURIComponent((await params).username);
  const { s } = await searchParams;
  const u = await requirePageUser({ next: `/stories/${encodeURIComponent(username)}` });
  const ring = await storyRingOf(u.id, username);
  const at = ring ? (s ? ring.stories.findIndex((x) => x.id === s) : Math.max(0, ring.stories.findIndex((x) => !x.seen))) : -1;
  if (ring && at >= 0) return <main style={{ minHeight: "100dvh", background: "#000" }}><OneStory ring={ring} start={at} /></main>;
  const now = await movedTo(username, u.id);
  if (now) redirect(`/stories/${now}${s ? `?s=${encodeURIComponent(s)}` : ""}`);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow center stack" style={{ paddingTop: 48 }}>
        <h1 style={{ fontSize: 22 }}>This story isn&apos;t available</h1>
        <p className="muted">Stories disappear after 24 hours, and some are only for certain people.</p>
        <Link href={`/u/${encodeURIComponent(username)}`} className="btn primary">See @{username}</Link>
      </div>
    </main>
  );
}
