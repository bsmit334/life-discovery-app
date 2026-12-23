import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { eventPhoto } from "@/lib/eventPhoto";
import { allPublished } from "@/lib/services";
import Nav from "@/components/Nav";
import { currentUser } from "@/lib/session";
import { campusPage, getCommunity } from "@/lib/growth";
import { communityBySlug } from "@/lib/communities";
import { CITIES } from "@/lib/cities";
import { listEvents } from "@/lib/cityEvents";
import { partnerEvents } from "@/lib/eventPromo";
import { dateLabel } from "@/components/events/format";
import CommunityJoin from "@/components/CommunityJoin";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = communityBySlug((await params).slug);
  if (!c) return { title: "Lively" };
  const title = `Lively for ${c.people}`;
  const description = `New things to try around ${CITIES[c.city].name}: events, food, classes, trails and nights out. Go solo, with friends or with your group.`;
  const image = `/api/og/c/${c.slug}`;
  return { title, description, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

/**
 * A page for one school or community, to share in club chats, residence groups and posters.
 * Shows what members from there are saving (only once 5+ have joined, so nobody stands out).
 */
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const u = await currentUser();
  const page = await campusPage(slug, u?.id ?? null, (await headers()).get("user-agent"));
  if (!page) notFound();
  const c = page.community;
  const city = CITIES[c.city];
  const [partners, soon, mine] = await Promise.all([
    partnerEvents(u?.id ?? "guest", c.city, 3),
    listEvents(u?.id ?? "guest", { city: c.city, limit: 40 }).catch(() => []),
    u ? getCommunity(u.id) : Promise.resolve(null),
  ]);
  const upcoming = [...partners, ...soon.filter((e) => e.kind !== "promotion" && !partners.some((p) => p.id === e.id))].slice(0, 6);
  const places = upcoming.length ? await allPublished(c.city) : [];
  const shown = new Set<string>();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid stack">
        <div className="panel center stack campus-hero">
          <span className="muted small">{c.name}</span>
          <h1 style={{ margin: 0 }}>Lively for {c.people}</h1>
          <p className="muted" style={{ margin: 0 }}>Find something new to do around {city.name} this week, then go on your own, with friends or with your whole group.</p>
          {page.members && <p className="small" style={{ margin: 0 }}><b>{page.members}</b> people from {c.short} are on Lively.</p>}
          <CommunityJoin slug={c.slug} name={c.short} signedIn={!!u} already={mine?.community === c.slug} />
        </div>

        {c.slug.endsWith("-rec") && (
          <div className="panel stack center">
            <b>Looking for a league?</b>
            <p className="muted small" style={{ margin: 0 }}>Hockey, basketball, volleyball, soccer, softball and more, and which ones take you without a team.</p>
            <Link href="/leagues" className="btn dark">See rec leagues in {city.name}</Link>
          </div>
        )}

        {page.popular.length > 0 && (
          <section className="stack">
            <h2 className="section-title">Popular with {c.short}</h2>
            <ul className="plain-list">
              {page.popular.map((p) => <li key={p.id}><Link prefetch={false} href={`/activity/${p.id}`} className="linkish">{p.title}</Link> <span className="muted small">· saved by {p.saves}</span></li>)}
            </ul>
          </section>
        )}

        {upcoming.length > 0 && (
          <section className="stack">
            <h2 className="section-title">Coming up in {city.name}</h2>
            <div className="out-list">
              {upcoming.map((e) => (
                <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="out-card">
                  <div className="out-photo"><img src={eventPhoto(e, places, shown).src} alt="" loading="lazy" referrerPolicy="no-referrer" /></div>
                  <div className="out-body">
                    <b className="ellipsis">{e.title}</b>
                    <span className="muted small ellipsis">{dateLabel(e.startsOn, e.endsOn)}{e.venue ? ` · ${e.venue}` : ""}</span>
                    {e.partner && <span className="promo-tag sm">{e.partnerPaid ? "Sponsored" : "Lively partner"}</span>}
                  </div>
                </Link>
              ))}
            </div>
            <Link href="/events" className="btn">See everything on</Link>
          </section>
        )}
      </div>
    </main>
  );
}
