import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import SaveGuide from "@/components/SaveGuide";
import CreatorBookLinks from "@/components/CreatorBookLinks";
import { pageViewer } from "@/lib/session";
import { cityLabel, getGuide } from "@/lib/creatorGuides";
import { getEarningIds, recordPageVisit } from "@/lib/creators";
import { mapsSearch } from "@/lib/eateries";
import { CATEGORY_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await getGuide((await params).id, null);
  if (!g) return { title: "Lively", robots: { index: false } };
  const title = `${g.title} · by @${g.author.username} · Lively`;
  const description = g.intro.slice(0, 180) || `${g.stops.length} spots picked by ${g.author.name}${g.city !== "any" ? ` in ${cityLabel(g.city)}` : ""}.`;
  return {
    title, description,
    alternates: { canonical: `/g/${g.id}` },
    openGraph: { title, description, type: "article", url: `/g/${g.id}`, images: [{ url: `/api/og/g/${g.id}`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** A creator's guide: public, so it can be shared from Instagram or TikTok, and saved in one tap. */
export default async function Page({ params }: Props) {
  const id = (await params).id;
  const { user: u } = await pageViewer();
  const g = await getGuide(id, u?.id ?? null);
  if (!g) notFound();
  const mine = u?.id === g.author.id;
  if (g.status === "published") await recordPageVisit("guide", g.id, g.author.id, u?.id ?? null);
  const ids = await getEarningIds(g.author.id);
  const cover = g.stops.find((s) => s.photo)?.photo;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <article className="narrow stack guide-page" style={{ maxWidth: 760 }}>
        {mine && (
          <div className="notice row between">
            <span>{g.status === "published" ? "Your guide is live." : g.status === "hidden" ? "This guide was taken down." : "Draft: only you can see this."}</span>
            <span className="row">
              <Link href={`/studio/guides/${g.id}`} className="btn sm">Edit</Link>
              <Link href={`/studio/guides/${g.id}/kit`} className="btn sm dark">Make posts</Link>
            </span>
          </div>
        )}
        <header className="guide-cover" style={cover ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.7)),url(${cover})` } : undefined}>
          <span className="guide-kicker">{g.kind === "day" ? "Day plan" : "Guide"}{g.city !== "any" ? ` · ${cityLabel(g.city)}` : ""} · {g.stops.length} spot{g.stops.length === 1 ? "" : "s"}</span>
          <h1>{g.title}</h1>
        </header>
        <Link href={`/u/${g.author.username}`} className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
          <Avatar p={g.author} size={40} />
          <span><b>{g.author.name}</b><span className="muted small" style={{ display: "block" }}>@{g.author.username} · Creator</span></span>
        </Link>
        {g.sponsored && <span className="paid-tag">Paid partnership</span>}
        {g.intro && <p style={{ whiteSpace: "pre-line", margin: 0 }}>{g.intro}</p>}
        <SaveGuide id={g.id} title={g.title} guest={!u} count={g.stops.length} />

        <ol className="guide-stops">
          {g.stops.map((s, i) => (
            <li key={s.activityId} className="guide-stop">
              <div className="guide-stop-num">{i + 1}</div>
              <div className="guide-stop-body">
                {s.photo && (
                  <Link href={`/activity/${s.activityId}`} className="guide-stop-photo">
                    <img src={s.photo} alt="" loading="lazy" />
                  </Link>
                )}
                {s.photo && s.photoCredit && s.photoCredit !== "creator" && <span className="muted small">Photo: {s.photoCredit}</span>}
                <div className="row between" style={{ alignItems: "baseline" }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}><Link href={`/activity/${s.activityId}`}>{s.title}</Link></h2>
                  {s.time && <span className="chip">{s.time}</span>}
                </div>
                <span className="muted small">{[CATEGORY_LABELS[s.category as keyof typeof CATEGORY_LABELS], s.costText, s.address].filter(Boolean).join(" · ")}</span>
                {s.note ? <p style={{ margin: "4px 0", whiteSpace: "pre-line" }}>{s.note}</p> : <p className="muted" style={{ margin: "4px 0" }}>{s.summary}</p>}
                <div className="row">
                  <Link href={`/activity/${s.activityId}`} className="quick-chip">Details</Link>
                  {s.address && <a href={mapsSearch({ name: s.title, address: s.address })} target="_blank" rel="noopener noreferrer" className="quick-chip">Directions</a>}
                  {s.website && <a href={s.website} target="_blank" rel="noopener noreferrer nofollow" className="quick-chip">Website</a>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        {g.city !== "any" && <CreatorBookLinks username={g.author.username} ids={ids} query={cityLabel(g.city)} src="guide" />}
        <div className="panel row between">
          <span>More from <b>@{g.author.username}</b></span>
          <Link href={`/u/${g.author.username}`} className="btn sm">See their page</Link>
        </div>
      </article>
    </main>
  );
}
