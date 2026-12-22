import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import GuideEditor from "@/components/GuideEditor";
import { requirePageUser } from "@/lib/session";
import { getOwnProfile } from "@/lib/social";
import { storageMode } from "@/lib/storage";
import { getPublishedActivities } from "@/lib/services";
import { stopPhoto } from "@/lib/creatorGuides";

export const dynamic = "force-dynamic";

/** New guide. ?from=<activity id> starts it with that place. */
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const u = await requirePageUser({ next: "/studio/guides/new" });
  if ((await getOwnProfile(u.id)).accountType !== "creator") redirect("/studio");
  const from = (await searchParams).from;
  const start = from ? (await getPublishedActivities([from])).get(from) : undefined;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <Link href="/studio" className="muted small">Back to Creator studio</Link>
        <h1 style={{ margin: 0 }}>New guide</h1>
        <p className="muted" style={{ margin: 0 }}>A list or a day plan of real places, in your words. Followers save the whole thing to their Life Board, and you can turn it into Stories and carousels.</p>
        <GuideEditor uploads={storageMode() !== "off"} initial={{
          title: "", intro: "", kind: "list", sponsored: false, status: "draft",
          stops: start ? [{ activityId: start.id, title: start.title, photo: stopPhoto(start).photo, address: start.address, note: "", time: "" }] : [],
        }} />
      </div>
    </main>
  );
}
