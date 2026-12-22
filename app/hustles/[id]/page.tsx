import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import HustlePlan from "@/components/hustles/HustlePlan";
import { pageViewer } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { unsplash } from "@/lib/photos";
import { guideFor } from "@/lib/guides";
import { HUSTLES, RULES, activityId, groupById, hustleById, hustleRoadmap, localFor, planId } from "@/lib/hustles";
import { outHref, outRel } from "@/lib/affiliate";
import ReferralLinks from "@/components/ReferralLinks";
import { HUSTLE_LIFE } from "@/lib/hustles/life";
import StarterKit from "@/components/StarterKit";
import NearbyPlaces from "@/components/NearbyPlaces";
import SkillVideos from "@/components/skills/SkillVideos";
import { skillForActivity } from "@/lib/skills";
import { videosForSkill } from "@/lib/skillVideos";
import { placesFor } from "@/lib/related";
import { allPublished } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const h = hustleById(id);
  const life = h ? HUSTLE_LIFE[h.id] : undefined;
  if (!h) notFound();
  const city = await currentCity();
  const group = groupById(h.group);
  const local = localFor(h, city.id);
  const related = (h.related ?? []).map((r) => guideFor(r)).filter((g) => !!g);
  const more = HUSTLES.filter((x) => x.id !== h.id && x.group === h.group).slice(0, 4);
  const photo = unsplash(h.photo, 1400, 0.36);
  const all = await allPublished(city.id);
  const listing = all.find((a) => a.id === activityId(h));
  const skill = skillForActivity(activityId(h));
  const learn = skill ? await videosForSkill(skill, viewer, 36) : { on: false, videos: [] };
  const places = listing ? placesFor(listing, all, 8, city.name) : null;

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid careers">
        <Link href={`/hustles?g=${h.group}`} className="icon-btn" aria-label="Back to side hustles" style={{ marginBottom: 8 }}><Icon name="back" /></Link>

        <header className="cdetail-hero has-photo" style={{ background: `linear-gradient(90deg, rgba(0,0,0,.72), rgba(0,0,0,.25)), url(${photo}) center / cover` }}>
          <div>
            <span className="cdetail-field">{h.kind === "skill" ? "New skill" : "Side hustle"} · {group.name}</span>
            <h1>{h.title}</h1>
            <p>{h.summary}</p>
          </div>
        </header>

        <div className="hs-facts">
          <div><span className="muted small">Startup cost</span><b>{h.startup}</b></div>
          <div><span className="muted small">Realistic earnings</span><b>{h.earn}</b></div>
          <div><span className="muted small">First dollar</span><b>{h.firstDollar}</b></div>
          <div><span className="muted small">Time</span><b>{h.time}</b></div>
        </div>
        <p className="muted small" style={{ margin: "8px 0 0" }}>Earnings are examples, not a promise. Many people earn less, and some earn nothing.</p>

        {local.length > 0 && (
          <nav className="csearch" aria-label={`In ${city.name}`}>
            <span className="muted small">In {city.name}:</span>
            {local.flatMap((l) => l.spots).filter((s, i, all) => all.findIndex((x) => x.name === s.name) === i).slice(0, 4).map((s) => <a key={s.name} className="chip" href={outHref(s.url, { src: "hustle" })} target="_blank" rel={outRel(s.url)}>{s.name}</a>)}
            <a className="chip" href="#local">All local spots</a>
          </nav>
        )}

        {life && (
          <section className="cblock">
            <h2>A normal week</h2>
            <p>{life.week}</p>
            <div className="hs-fit">
              <div>
                <h3>Good fit if you</h3>
                <ul className="hs-list">{life.fit.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
              <div>
                <h3>Maybe skip it if you</h3>
                <ul className="hs-list">{life.skip.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            </div>
          </section>
        )}

        <section className="cblock try">
          <h2>The honest picture</h2>
          <ul className="hs-list">{h.reality.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>

        <HustlePlan planId={planId(h)} activityId={activityId(h)} phases={hustleRoadmap(h)} />

        {skill && <SkillVideos skill={skill} {...learn} guest={!u} id="learn" />}

        <section className="cblock">
          <h2>Resources</h2>
          <div className="clinks">
            {h.resources.map((l) => <a key={l.url} className="link" href={outHref(l.url, { src: "hustle" })} target="_blank" rel={outRel(l.url)}>{l.label} ↗︎</a>)}
          </div>
          <ReferralLinks src="hustle" title="Learn it online" queries={{ courses: h.title }} />
          <StarterKit src="hustle-kit" item={{ title: h.title, tags: h.tags }} />
        </section>

        {local.length > 0 && (
          <section className="cblock" id="local">
            <h2>In {city.name}</h2>
            {local.map((l) => (
              <div key={l.title} style={{ marginBottom: 14 }}>
                <h3 className="hs-sub">{l.title}</h3>
                <ul className="hs-spots">
                  {l.spots.map((s) => (
                    <li key={s.name}>
                      <a href={outHref(s.url, { src: "hustle" })} target="_blank" rel={outRel(s.url)}><b>{s.name}</b> ↗︎</a>
                      {s.address && <span className="muted small">{s.address}</span>}
                      <span className="small">{s.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="muted small">Checked Dec 2026. Hours and prices change, so check the link before you go.</p>
          </section>
        )}

        {places && <NearbyPlaces heading={places.heading} places={places.places} gear={places.gear} total={places.total} cityName={city.name} center={city.center} mapHref={`/map?for=${encodeURIComponent(activityId(h))}`} max={6} />}

        <section className="cblock">
          <h2>Rules in Ontario</h2>
          <div className="hs-rules">
            {h.rules.map((k) => (
              <div key={k} className="hs-rule">
                <b>{RULES[k].title}</b>
                <p className="small">{RULES[k].text}</p>
                <a className="link small" href={outHref(RULES[k].link.url, { src: "hustle" })} target="_blank" rel={outRel(RULES[k].link.url)}>{RULES[k].link.label} ↗︎</a>
              </div>
            ))}
          </div>
          <p className="muted small">Plain-language summaries, not tax or legal advice.</p>
        </section>

        {(related.length > 0 || more.length > 0) && (
          <section className="cblock">
            <h2>Goes well with</h2>
            <div className="clinks">
              {related.map((g) => <Link key={g.id} className="link" href={`/activity/${g.id}`}>{g.title}</Link>)}
              {more.map((x) => <Link key={x.id} className="link" href={`/hustles/${x.id}`}>{x.title}</Link>)}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
