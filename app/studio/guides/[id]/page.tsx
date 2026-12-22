import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import GuideEditor from "@/components/GuideEditor";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";
import { getGuide } from "@/lib/creatorGuides";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const id = (await params).id;
  const u = await requirePageUser({ next: `/studio/guides/${id}` });
  const g = await getGuide(id, u.id);
  if (!g || g.author.id !== u.id) notFound();
  const saved = (await searchParams).saved;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <Link href="/studio" className="muted small">Back to Creator studio</Link>
        <h1 style={{ margin: 0 }}>Edit guide</h1>
        {saved && <p className="notice">{saved === "published" ? "Published. Your guide is live: share it, or make posts from it." : "Saved as a draft."}</p>}
        <GuideEditor uploads={storageMode() !== "off"} initial={{
          id: g.id, title: g.title, intro: g.intro, kind: g.kind, sponsored: g.sponsored, status: g.status,
          stops: g.stops.map((s) => ({ activityId: s.activityId, title: s.title, photo: s.photoCredit === "creator" ? undefined : s.photo, ownPhoto: s.photoCredit === "creator" ? s.photo : undefined, address: s.address, note: s.note, time: s.time, photoPath: s.photoPath })),
        }} />
      </div>
    </main>
  );
}
