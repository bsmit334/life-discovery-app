import { after } from "next/server";
import Link from "next/link";
import Nav from "@/components/Nav";
import GuideCards from "@/components/GuideCards";
import OutLink from "@/components/OutLink";
import { pageViewer } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { allPublished } from "@/lib/services";
import { warmSitePhotos } from "@/lib/sitephoto";
import { unsplash } from "@/lib/photos";
import { BRANDS } from "@/lib/guides/style";
import type { Activity } from "@/lib/types";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "ideas", label: "Ideas" },
  { id: "thrift", label: "Thrift & vintage" },
  { id: "shops", label: "Boutiques & menswear" },
  { id: "brands", label: "Brands to discover" },
] as const;

function ShopGrid({ items }: { items: Activity[] }) {
  return (
    <div className="eat-grid">
      {items.map((a) => (
        <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="eat-card">
          <span className="eat-photo"><span className="bg-photo" style={{ backgroundImage: a.media.site ? `url("${a.media.site.image}"), url("${a.media.url}")` : `url("${a.media.url}")` }} />{a.media.site && <span className="eat-credit">Photo: {a.media.site.label}</span>}<span className="eat-tag">{a.costText}</span></span>
          <span className="eat-body">
            <b className="ellipsis">{a.title}</b>
            <span className="small ellipsis">{a.address}</span>
            <span className="muted small clamp2">{a.summary}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  after(() => warmSitePhotos());
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.tab) ? sp.tab! : "ideas";
  const city = await currentCity();
  const all = await allPublished(city.id);
  const guides = all.filter((a) => a.id.startsWith("gd_style-"));
  const shops = all.filter((a) => a.placeKind === "shop" && a.tags.includes("fashion"));
  // Independent shops first; chains after.
  const byLocal = (a: Activity, b: Activity) => Number(a.tags.includes("chain")) - Number(b.tags.includes("chain"));
  const vintage = shops.filter((a) => a.costText === "Vintage");
  const thrift = shops.filter((a) => a.costText === "Thrift").sort(byLocal);
  const boutiques = shops.filter((a) => a.costText === "Boutique");
  const menswear = shops.filter((a) => a.costText === "Menswear");
  const brandsGuide = "gd_style-canadian-brands";
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/style" />
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.65)),url(${unsplash("1445205170230-053b83016050", 1400, 0.4)})` }}>
        <div>
          <span className="guide-kicker">Style & fashion · {city.full}</span>
          <h1>Find your style</h1>
          <p>Thrift crawls, vintage shops, local boutiques, Canadian brands you haven&apos;t heard of, and challenges that make getting dressed fun again.</p>
        </div>
      </section>
      <div className="tabs">
        {TABS.map((t) => <Link key={t.id} href={`/style?tab=${t.id}`} className={tab === t.id ? "on" : ""}>{t.label}</Link>)}
      </div>
      {tab === "ideas" && (
        <>
          <GuideCards items={guides} meta={(a) => a.timeText} />
          <p className="muted small center" style={{ margin: 20 }}>Save the looks you love to your Life Board as you go. That board becomes your style.</p>
        </>
      )}
      {tab === "thrift" && (
        <>
          <div className="pills">
            {city.id === "london" && <Link href="/activity/gd_style-oev-thrift-crawl" className="pill">Old East Village thrift crawl</Link>}
            <Link href="/activity/gd_style-vintage-101" className="pill">How to spot great vintage</Link>
            <Link href="/map?filter=style" className="pill">On the map</Link>
          </div>
          <h2 className="section-title">Vintage ({vintage.length})</h2>
          <ShopGrid items={vintage} />
          <h2 className="section-title">Thrift and second-hand ({thrift.length})</h2>
          <ShopGrid items={thrift} />
          <p className="muted small center" style={{ margin: 20 }}>{city.id === "london" ? "From OpenStreetMap (© OpenStreetMap contributors), Tourism London and the Old East Village BIA." : "From Overture Maps Foundation open data; independent shops only for boutiques and menswear."} Small shops change hours often, so check before you go.</p>
        </>
      )}
      {tab === "shops" && (
        <>
          <h2 className="section-title">Local boutiques ({boutiques.length})</h2>
          <ShopGrid items={boutiques} />
          <h2 className="section-title">Menswear and tailoring ({menswear.length})</h2>
          <ShopGrid items={menswear} />
          <div className="pills" style={{ marginTop: 12 }}>
            <Link href="/activity/gd_style-first-suit" className="pill">Buy your first suit</Link>
            <Link href="/activity/gd_style-capsule" className="pill">Build a capsule wardrobe</Link>
            <Link href="/map?filter=style" className="pill">On the map</Link>
          </div>
        </>
      )}
      {tab === "brands" && (
        <>
          <h2 className="section-title">Canadian brands worth knowing</h2>
          <div className="brand-grid">
            {BRANDS.map((b) => (
              <OutLink key={b.name} activityId={brandsGuide} href={b.url} className="brand-card">
                <b>{b.name}</b>
                <span className="muted small">{b.city}</span>
                <span className="small">{b.what}</span>
                <span className="small brand-link">{b.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
              </OutLink>
            ))}
          </div>
          <p className="muted small center" style={{ margin: 20 }}>
            Links go to each brand&apos;s own site. Want to save one? <Link prefetch={false} href={`/activity/${brandsGuide}`}>Open the brands guide</Link> and add it to your board.
          </p>
        </>
      )}
    </main>
  );
}
