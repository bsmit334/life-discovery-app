import { CITIES } from "@/lib/cities";
import { currentCityId } from "@/lib/city";
import { after } from "next/server";
import { warmSitePhotos } from "@/lib/sitephoto";
import Link from "next/link";
import Nav from "@/components/Nav";
import GuideCards from "@/components/GuideCards";
import { SKILLS } from "@/lib/skills";
import { videosForSkills } from "@/lib/skillVideos";
import OwnCards from "@/components/own/OwnCards";
import { myGuides, sharedGuides } from "@/lib/ownGuides";
import { pageViewer } from "@/lib/session";
import { allPublished } from "@/lib/services";
import { unsplash } from "@/lib/photos";
import StoryRow from "@/components/StoryRow";
import ExerciseGuide from "@/components/gym/ExerciseGuide";
import ProgramCards from "@/components/gym/ProgramCards";
import ProgramFinder, { readAnswers } from "@/components/gym/ProgramFinder";
import { PROGRAMS, SOURCES, SPORTS, programById } from "@/lib/programs";
import { outHref, outRel } from "@/lib/affiliate";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "programs", label: "Programs" },
  { id: "mine", label: "My plans" },
  { id: "sports", label: "By sport" },
  { id: "moves", label: "Exercise guide" },
  { id: "classes", label: "Classes" },
  { id: "places", label: "Gyms, pools & rinks" },
  { id: "teams", label: "Teams to watch" },
  { id: "outdoors", label: "Outdoors" },
] as const;

const GROUPS = [
  { title: "New to training", ids: ["beginner-full-body", "two-day", "home-bodyweight", "couch-to-5k"] },
  { title: "Muscle and strength", ids: ["upper-lower", "push-pull-legs", "lower-focus", "strong-barbell", "first-pull-up"] },
  { title: "Fitness and fat loss", ids: ["fit-for-life", "lose-fat-keep-muscle", "cardio-engine", "kettlebell", "dumbbells-home", "loosen-up"] },
  { title: "Train for a finish line", ids: ["faster-5k", "first-10k", "half-marathon", "strength-for-runners", "swim-1500", "cycling-base", "hyrox"] },
];
// The short version of what every program here follows.
const BASICS = [
  { source: "acsm", text: "Train every major muscle at least twice a week. Around 10 sets per muscle a week is a good target for size, and heavier weights build the most strength." },
  { source: "csep", text: "Aim for 150 minutes of moderate to hard activity a week, and sleep 7 to 9 hours." },
  { source: "protein", text: "About 1.6 g of protein per kg of body weight a day is enough for building muscle. More didn't add much." },
  { source: "spike", text: "Don't make one run more than about 10% longer than your longest of the past month." },
  { source: "sprint", text: "Playing your sport isn't enough to get faster. Strength, jumps and sprints twice a week are." },
];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u, id: viewer } = await pageViewer();
  after(() => warmSitePhotos());
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.tab) ? sp.tab! : "programs";
  const [mine, theirs] = tab === "mine" ? await Promise.all([u ? myGuides(u.id, "program") : null, sharedGuides(viewer, "program")]) : [null, []];
  const city = CITIES[await currentCityId()];
  const all = await allPublished(city.id);
  const workouts = all.filter((a) => a.id.startsWith("gd_workout-") && !programById(a.id.slice("gd_workout-".length)));
  const classGuides = all.filter((a) => a.id.startsWith("gd_class-"));
  const studios = all.filter((a) => a.placeKind === "gym" && a.tags.includes("classes") && a.costText !== "Yoga studio");
  const outdoors = all.filter((a) => a.id.startsWith("gd_outdoor-") || ["ldn_boler", "ldn_tvp", "tor_martin-goodman", "tor_lower-don", "tor_rouge-park", "tor_scarborough-bluffs", "tor_tommy-thompson", "tor_high-park"].includes(a.id) || (a.tags.includes("skating") && !a.id.startsWith("tor_osm_")));
  const teams = all.filter((a) => a.id.startsWith("gd_team-") || ["ldn_london-knights", "ldn_london-majors", "tor_leafs", "tor_blue-jays", "tor_tfc", "tor_coliseum"].includes(a.id));
  const gyms = all.filter((a) => a.placeKind === "gym" || a.placeKind === "court" || a.tags.includes("bouldering") || a.tags.includes("climbing"));
  const kinds = ["Gym", "Boxing & Muay Thai", "BJJ & MMA", "Martial arts", "Dance & pole", "Spin & pilates", "Axe & archery", "Yoga studio", "Pool", "Arena & rink", "Rec centre", "Courts", "Climbing"];
  const kindOf = (a: (typeof all)[number]) => (a.placeKind === "gym" ? a.costText : a.placeKind === "court" ? "Courts" : "Climbing");
  const classKinds = ["Boxing & Muay Thai", "BJJ & MMA", "Martial arts", "Dance & pole", "Spin & pilates"].filter((k) => studios.some((a) => a.costText === k));
  const shownStudios = (sp.kind ? studios.filter((a) => a.costText === sp.kind) : studios).slice(0, 300);
  const tabLink = (t: (typeof TABS)[number]) => <Link key={t.id} href={`/gym?tab=${t.id}`} className={tab === t.id ? "on" : ""}>{t.label}</Link>;
  const shownGyms = sp.kind ? gyms.filter((a) => kindOf(a) === sp.kind) : gyms;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/gym" />
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.65)),url(${unsplash("1741478551868-a17b1644228d", 1400, 0.4)})` }}>
        <div>
          <span className="guide-kicker">Gym & sports · {city.full}</span>
          <h1>Get moving</h1>
          <p>Tell us your goal or your sport and get a week by week program. Plus classes to try, places to train, teams to cheer for, and the outdoors.</p>
        </div>
      </section>
      <div className="tabs">
        {TABS.slice(0, 3).map(tabLink)}
        <Link href="/leagues">Rec leagues</Link>
        {TABS.slice(3).map(tabLink)}
      </div>
      {tab === "programs" && (
        <div className="gym-programs">
          <ProgramFinder a={readAnswers(sp)} />
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h2 className="section-title">{g.title}</h2>
              <ProgramCards items={g.ids.map((id) => programById(id)!)} />
            </section>
          ))}
          <h2 className="section-title">Quick workouts for any day</h2>
          <GuideCards items={workouts} meta={(a) => a.timeText} />
          <section className="gym-basics">
            <h2>What the research agrees on</h2>
            <ul className="hs-list">
              {BASICS.map((b) => <li key={b.source}>{b.text} <a className="linkish small" href={SOURCES[b.source].url} target="_blank" rel="noopener noreferrer">{SOURCES[b.source].label} ↗︎</a></li>)}
            </ul>
          </section>
        </div>
      )}
      {tab === "mine" && (
        <>
          <div className="own-bar"><h2>My plans</h2><Link href="/gym/plans/new" className="btn primary sm">Make a plan</Link></div>
          {mine?.guides.length ? <OwnCards items={mine.guides} /> : <div className="own-empty"><p>Write your own plan with your own workouts, sets and days, then tick off each session. Want a head start? Open any <Link href="/gym" className="linkish">Lively program</Link> and tap &ldquo;Make it my own&rdquo;.</p></div>}
          {theirs.length > 0 && <><h2 className="section-title">From members</h2><OwnCards items={theirs} by /></>}
        </>
      )}
      {tab === "sports" && (
        <div className="gym-programs">
          <p className="small muted" style={{ margin: "0 4px" }}>Training to do away from practice, so you&apos;re stronger, faster and harder to injure when you play. Each one says what to keep doing in season.</p>
          <nav className="csearch sport-jump" aria-label="Jump to a sport">{SPORTS.map((s) => <a key={s.id} className="chip" href={`#sport-${s.id}`}>{s.label}</a>)}</nav>
          <div className="sport-rows">
            {SPORTS.map((s) => (
              <section key={s.id} id={`sport-${s.id}`}>
                <h2 className="section-title">{s.label}</h2>
                <ProgramCards items={PROGRAMS.filter((p) => p.sport === s.id)} />
              </section>
            ))}
          </div>
        </div>
      )}
      {tab === "moves" && <ExerciseGuide videos={await videosForSkills(SKILLS.filter((s) => s.area === "gym").map((s) => s.id), viewer)} guest={!u} />}
      {tab === "classes" && (
        <>
          <h2 className="section-title">Try a class: beginner guides</h2>
          <GuideCards items={classGuides} meta={(a) => a.costText} />
          <h2 className="section-title">Class studios in {city.name} ({studios.length})</h2>
          <div className="pills">
            <Link href="/gym?tab=classes" className={`pill ${!sp.kind ? "on" : ""}`}>All</Link>
            {classKinds.map((k) => <Link key={k} href={`/gym?tab=classes&kind=${encodeURIComponent(k)}`} className={`pill ${sp.kind === k ? "on" : ""}`}>{k} ({studios.filter((a) => a.costText === k).length})</Link>)}
          </div>
          <div className="eat-grid">
            {shownStudios.map((a) => (
              <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="eat-card">
                <span className="eat-photo"><span className="bg-photo" style={{ backgroundImage: a.media.site ? `url("${a.media.site.image}"), url("${a.media.url}")` : `url("${a.media.url}")` }} />{a.media.site && <span className="eat-credit">Photo: {a.media.site.label}</span>}<span className="eat-tag">{a.costText}</span></span>
                <span className="eat-body">
                  <b className="ellipsis">{a.title}</b>
                  <span className="small ellipsis">{a.address}</span>
                  {a.website && <span className="muted small ellipsis">{a.website.replace(/^https?:\/\/(www\.)?/, "")}</span>}
                </span>
              </Link>
            ))}
          </div>
          <p className="muted small center" style={{ margin: 20 }}>Studios listed from their own websites and public directories. Schedules change, so check each studio&apos;s site before you go.</p>
        </>
      )}
      {tab === "outdoors" && <GuideCards items={outdoors} meta={(a) => a.costText} />}
      {tab === "teams" && <GuideCards items={teams} meta={(a) => a.timeText} />}
      {tab === "places" && (
        <>
          <div className="pills">
            <Link href="/gym?tab=places" className={`pill ${!sp.kind ? "on" : ""}`}>All ({gyms.length})</Link>
            {[...kinds, ...[...new Set(gyms.map(kindOf))].filter((k) => !kinds.includes(k)).sort()].map((k) => <Link key={k} href={`/gym?tab=places&kind=${encodeURIComponent(k)}`} className={`pill ${sp.kind === k ? "on" : ""}`}>{k}</Link>)}
            <Link href="/map?filter=active" className="pill">On the map</Link>
          </div>
          <div className="eat-grid">
            {shownGyms.slice(0, 300).map((a) => (
              <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="eat-card">
                <span className="eat-photo"><span className="bg-photo" style={{ backgroundImage: a.media.site ? `url("${a.media.site.image}"), url("${a.media.url}")` : `url("${a.media.url}")` }} />{a.media.site && <span className="eat-credit">Photo: {a.media.site.label}</span>}<span className="eat-tag">{kindOf(a)}</span></span>
                <span className="eat-body">
                  <b className="ellipsis">{a.title}</b>
                  <span className="small ellipsis">{a.address}</span>
                  {a.website && <span className="muted small ellipsis">{a.website.replace(/^https?:\/\/(www\.)?/, "")}</span>}
                </span>
              </Link>
            ))}
          </div>
          {shownGyms.length > 300 && <p className="muted small center" style={{ margin: 12 }}>Showing 300 of {shownGyms.length}. Pick a type above or use the map to see the rest.</p>}
          <p className="muted small center" style={{ margin: 20 }}>{city.id === "toronto" ? "Locations from Overture Maps open data." : "Locations from OpenStreetMap (© OpenStreetMap contributors)."} City pools and arenas: see <a href={outHref(city.cityHall.url, { src: "gym" })} target="_blank" rel={outRel(city.cityHall.url)}>{city.cityHall.label}</a> for swim and skate times.</p>
        </>
      )}
    </main>
  );
}
