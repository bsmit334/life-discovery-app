import Link from "next/link";
import Nav from "@/components/Nav";
import { Archive } from "@/components/stories/StoryPages";
import { requirePageUser } from "@/lib/session";
import { getOwnProfile } from "@/lib/social";
import { storyArchive } from "@/lib/stories";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ next: "/stories/archive" });
  const [stories, me] = await Promise.all([storyArchive(u.id), getOwnProfile(u.id)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <div className="row between"><h1 style={{ fontSize: 24, margin: 0 }}>Story archive</h1><Link href="/stories/settings" className="btn sm">Story settings</Link></div>
        <p className="muted small">Only you can see these. Open one to add it to a highlight on your profile.</p>
        <Archive ring={stories.length ? { user: me, stories, seen: true, isMe: true } : null} />
      </div>
    </main>
  );
}
