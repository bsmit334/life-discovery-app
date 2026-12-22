import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import PostKit from "@/components/PostKit";
import { requirePageUser } from "@/lib/session";
import { getGuide } from "@/lib/creatorGuides";
import { caption, frameCount } from "@/lib/guideKit";
import { siteUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

/** Turn a guide into Stories, a carousel and a caption. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const u = await requirePageUser({ next: `/studio/guides/${id}/kit` });
  const g = await getGuide(id, u.id);
  if (!g || g.author.id !== u.id) notFound();
  const url = `${siteUrl()}/g/${g.id}`;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack" style={{ maxWidth: 900 }}>
        <Link href={`/studio/guides/${g.id}`} className="muted small">Back to the guide</Link>
        <h1 style={{ margin: 0 }}>Make posts: {g.title}</h1>
        <p className="muted" style={{ margin: 0 }}>Ready-made pictures from your guide: a cover, one per stop, and an end frame with your link and a QR code. Your own photos are used where you added them.</p>
        {g.stops.length === 0
          ? <p className="notice">Add some stops to the guide first.</p>
          : <PostKit id={g.id} frames={frameCount(g)} url={url} published={g.status === "published"}
              caption={caption({ ...g, city: g.city === "london" || g.city === "toronto" ? g.city : "any", author: g.author }, url)} />}
      </div>
    </main>
  );
}
