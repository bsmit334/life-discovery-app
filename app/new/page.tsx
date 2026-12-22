import { currentCityId } from "@/lib/city";
import Link from "next/link";
import Nav from "@/components/Nav";
import NewPost from "@/components/NewPost";
import { requirePageUser } from "@/lib/session";
import { allPublished } from "@/lib/services";
import { ensureUsername } from "@/lib/social";
import { skillById } from "@/lib/skills";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  const skill = skillById((await searchParams).skill ?? "");
  const u = await requirePageUser({ next: skill ? `/new?skill=${skill.id}` : "/new" });
  const ideas = (await allPublished(await currentCityId())).map((a) => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <p className="muted small" style={{ margin: "0 0 10px" }}>Want to add something else? <Link href="/stories/new" className="linkish">Share a story</Link>, <Link href="/add" className="linkish">Add a place, activity or skill</Link> or <Link href="/events/new" className="linkish">post an event</Link>.</p>
        <NewPost ideas={ideas} username={await ensureUsername(u.id)} name={u.name} enabled={storageMode() !== "off"} skill={skill && { id: skill.id, name: skill.name }} />
      </div>
    </main>
  );
}
