import { currentCityId } from "@/lib/city";
import Link from "next/link";
import Nav from "@/components/Nav";
import NewPost from "@/components/NewPost";
import { requirePageUser } from "@/lib/session";
import { allPublished, getActivity } from "@/lib/services";
import { getOwnProfile } from "@/lib/social";
import { skillById } from "@/lib/skills";
import { storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ skill?: string; /** From a business's dashboard: already tagged to its listing. */ place?: string }> }) {
  const q = await searchParams;
  const skill = skillById(q.skill ?? "");
  const place = q.place ? await getActivity(q.place) : null;
  const u = await requirePageUser({ next: skill ? `/new?skill=${skill.id}` : place ? `/new?place=${encodeURIComponent(place.id)}` : "/new" });
  const ideas = [...(await allPublished(await currentCityId())).filter((a) => a.id !== place?.id), ...(place ? [place] : [])].map((a) => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <p className="muted small" style={{ margin: "0 0 10px" }}>Want to add something else? <Link href="/stories/new" className="linkish">Share a story</Link>, <Link href="/add" className="linkish">Add a place, activity or skill</Link> or <Link href="/events/new" className="linkish">post an event</Link>.</p>
        <NewPost ideas={ideas} me={await getOwnProfile(u.id)} place={place?.id} enabled={storageMode() !== "off"} skill={skill && { id: skill.id, name: skill.name }} />
      </div>
    </main>
  );
}
