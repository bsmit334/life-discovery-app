import Link from "next/link";
import type { City } from "@/lib/cities";
import { DOTS_H, DOTS_W, type ExploreStart } from "@/lib/exploreStart";
import type { FoundPerson } from "@/lib/people";
import { unsplash } from "@/lib/photos";
import { findHref, ME } from "@/lib/spotKinds";
import Avatar from "../Avatar";
import type { TopRatedItem } from "../Discover";
import Icon from "../Icon";
import { RatingBadge } from "../Stars";
import { SECTIONS } from "../StoryRow";
import NearBox from "./NearBox";

/**
 * The search page before you type. Home brings things to you; this is for when you have something in mind, so
 * there's no feed here: ways to start, then everything there is to browse. Numbers are real counts.
 */
export default function ExploreHome({ city, start, people, top, guest }: { city: City; start: ExploreStart; people: FoundPerson[]; top: TopRatedItem[]; guest: boolean }) {
  const quick = [
    { href: "/going", icon: "star", label: "Tonight" },
    { href: "/events?when=weekend", icon: "calendar", label: "This weekend" },
    { href: findHref({ free: true }), icon: "ticket", label: "Free places" },
    { href: findHref({}, ME), icon: "pin", label: "Near me" },
    { href: "/plan/new", icon: "people", label: "With friends" },
    { href: guest ? "/guide" : "/swipe", icon: guest ? "spark" : "stack", label: guest ? "Help me pick" : "Swipe ideas" },
  ];
  return (
    <div className="explore">
      <nav className="xstart" aria-label="Quick starts">
        {quick.map((x) => <Link key={x.label} href={x.href} prefetch={false}><Icon name={x.icon} size={22} /><span>{x.label}</span></Link>)}
      </nav>

      <section>
        <h2 className="section-title">Find something near</h2>
        <NearBox />
        <div className="pills near-areas">{start.areas.map((a) => <Link key={a.title} href={a.href} prefetch={false} className="pill">{a.title}</Link>)}</div>
      </section>

      <section>
        <h2 className="section-title">Browse</h2>
        <nav className="browse" aria-label="Sections">
          {SECTIONS.map((s) => <Link key={s.href} href={s.href} prefetch={false} className="ptile"><img src={unsplash(s.photo, 300, 1)} alt="" loading="lazy" /><b>{s.label}</b></Link>)}
        </nav>
      </section>

      <section>
        <h2 className="section-title">Places in {city.name}</h2>
        <div className="kinds">
          {start.kinds.map((k) => <Link key={k.label} href={k.href} prefetch={false} className="ptile wide"><img src={unsplash(k.photo, 480, 0.6)} alt="" loading="lazy" /><b>{k.label}<small>{k.n}</small></b></Link>)}
        </div>
        <Link href="/map" className="dotmap" prefetch={false}>
          <svg viewBox={`0 0 ${DOTS_W} ${DOTS_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d={start.dots} /></svg>
          <span><b>See all {start.total.toLocaleString("en-CA")} on the map</b><Icon name="right" size={18} /></span>
        </Link>
      </section>

      {top.length > 0 && (
        <section>
          <h2 className="section-title">Top rated by members</h2>
          <div className="place-row">
            {top.map((t) => (
              <Link prefetch={false} key={t.id} href={`/activity/${t.id}#ratings`} className="place-chip">
                {t.photo ? <img src={t.photo} alt="" loading="lazy" /> : <span className="chip-fallback" />}
                <span><b className="ellipsis">{t.title}</b><RatingBadge avg={t.avg} count={t.count} size={12} /><span className="muted small ellipsis">{t.sub}</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!guest && (
        <section>
          <div className="row between" style={{ marginBottom: 10 }}><h2 className="section-title">People</h2><Link href="/people" className="btn sm"><Icon name="adduser" size={16} /> Find friends</Link></div>
          {people.length > 0
            ? <div className="who-row">{people.map((p) => <Link key={p.id} href={`/u/${p.username}`} prefetch={false}><Avatar p={p} size={64} /><b className="ellipsis">{p.name}</b><span className="muted small ellipsis">{p.relation === "follows_you" ? "Follows you" : p.invite ? "Invited" : `${p.mutuals} in common`}</span></Link>)}</div>
            : <p className="muted" style={{ margin: 0 }}>Search a name above to find someone you know.</p>}
        </section>
      )}

      <div className="row explore-end">
        <Link href="/discover?all=1" className="btn primary">{guest ? "Browse ideas" : "Ideas picked for you"}</Link>
        <Link href="/add" className="btn"><Icon name="plus" size={16} /> Add a place</Link>
      </div>
    </div>
  );
}
