import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import OutLink from "@/components/OutLink";
import StoryRow from "@/components/StoryRow";
import { currentCity } from "@/lib/city";
import { LEAGUES_CHECKED, LEAGUE_SPORTS, filterLeagues, leaguesIn, sportLabel, type LeaguePick } from "@/lib/leagues";
import { unsplash } from "@/lib/photos";
import { getPublishedActivities } from "@/lib/services";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts
export const metadata: Metadata = { title: "Rec leagues you can join · Lively", description: "Adult rec leagues in Toronto, Mississauga and London: hockey, basketball, volleyball, soccer, softball and more. See who takes people on their own and sign up on the league's site." };

const link = (p: LeaguePick) => {
  const q = new URLSearchParams();
  if (p.sport) q.set("sport", p.sport);
  if (p.area) q.set("area", p.area);
  if (p.solo) q.set("solo", "1");
  const s = q.toString();
  return `/leagues${s ? `?${s}` : ""}`;
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user: u } = await pageViewer();
  const sp = await searchParams;
  const city = await currentCity();
  // The rows decide what's up (an admin can hide one); lib/leagues.ts has the facts.
  const all = leaguesIn(city.id);
  const live = await getPublishedActivities(all.map((l) => l.id));
  const leagues = all.filter((l) => live.has(l.id));
  const areas = [...new Set(leagues.flatMap((l) => l.areas))];
  const pick: LeaguePick = {
    sport: LEAGUE_SPORTS.some((s) => s.id === sp.sport) ? sp.sport : undefined,
    area: areas.includes(sp.area ?? "") ? sp.area : undefined,
    solo: sp.solo === "1",
  };
  const shown = filterLeagues(leagues, pick);
  const count = (p: LeaguePick) => filterLeagues(leagues, { ...pick, ...p }).length;
  const sports = LEAGUE_SPORTS.filter((s) => s.id === pick.sport || count({ sport: s.id }) > 0);
  const narrowed = !!(pick.sport || pick.area || pick.solo);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/gym" />
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.65)),url(${unsplash("1631801751858-9f4f5a2fbdb4", 1400, 0.4)})` }}>
        <div>
          <span className="guide-kicker">Rec leagues · {city.id === "toronto" ? "Toronto, Mississauga and nearby" : city.full}</span>
          <h1>Join a rec league</h1>
          <p>Pick a sport, pick a league, sign up on their site. No team? Most of these will put you on one.</p>
        </div>
      </section>
      <div className="lg-filters">
        <nav className="pills" aria-label="Sport">
          <Link href={link({ ...pick, sport: undefined })} className={`pill ${!pick.sport ? "on" : ""}`} scroll={false}>All sports</Link>
          {sports.map((s) => <Link key={s.id} href={link({ ...pick, sport: s.id })} className={`pill ${pick.sport === s.id ? "on" : ""}`} scroll={false}>{s.label}</Link>)}
        </nav>
        <nav className="pills" aria-label={areas.length > 1 ? "Area and sign-up" : "Sign-up"}>
          <Link href={link({ ...pick, solo: !pick.solo })} className={`pill ${pick.solo ? "on" : ""}`} aria-pressed={pick.solo} role="button" scroll={false}>I don&apos;t have a team</Link>
          {areas.length > 1 && areas.map((a) => <Link key={a} href={link({ ...pick, area: pick.area === a ? undefined : a })} className={`pill ${pick.area === a ? "on" : ""}`} scroll={false}>{a}</Link>)}
        </nav>
      </div>
      <p className="muted small lg-count">{shown.length} {shown.length === 1 ? "league" : "leagues"}{pick.sport ? ` for ${LEAGUE_SPORTS.find((s) => s.id === pick.sport)!.label.toLowerCase()}` : ""}{pick.area ? ` in ${pick.area}` : ""}{narrowed && <> · <Link href="/leagues" className="linkish" scroll={false}>Clear</Link></>}</p>
      {shown.length === 0 && <p className="center muted">Nothing matches all of that yet. Try another area or <Link href="/leagues" className="linkish">see every league</Link>.</p>}
      <div className="lg-grid">
        {shown.map((l) => (
          <article key={l.id} className="lg-card">
            <Link prefetch={false} href={`/activity/${l.id}`} className="lg-photo" tabIndex={-1} aria-hidden="true"><img src={unsplash(l.photo, 640, 0.56)} alt="" loading="lazy" /></Link>
            <div className="lg-body">
              <h2><Link prefetch={false} href={`/activity/${l.id}`}>{l.name}</Link></h2>
              <p className="small lg-sports">{l.sports.slice(0, 5).map(sportLabel).join(", ")}{l.sports.length > 5 ? ` and ${l.sports.length - 5} more` : ""}</p>
              {areas.length > 1 && <p className="muted small lg-areas">{l.areas.join(", ")}</p>}
              <p className="small clamp3">{l.summary}</p>
              <div className="eat-tags">
                {l.solo && <span className="chip mini lg-solo">Join on your own</span>}
                {l.notes?.map((n) => <span key={n} className="chip mini">{n}</span>)}
                {l.ages && <span className="chip mini">{l.ages}</span>}
              </div>
              <div className="lg-actions">
                <OutLink activityId={l.id} src="leagues" className="btn dark sm" href={l.signup}>Sign up ↗︎</OutLink>
                <Link prefetch={false} href={`/activity/${l.id}`} className="btn sm">Save or plan it</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="muted small center" style={{ margin: 20 }}>Checked on each league&apos;s own site, {LEAGUES_CHECKED}. Dates, nights and fees change every season, so the sign-up page has the latest. Photos show the sport, not the league. Know one we missed? <Link href="/contact" className="linkish">Tell us</Link>.</p>
    </main>
  );
}
