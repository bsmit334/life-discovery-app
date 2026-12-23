import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActionBar from "@/components/ActionBar";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import NearbyPlaces from "@/components/NearbyPlaces";
import ShareButton from "@/components/ShareButton";
import StarterKit from "@/components/StarterKit";
import Together from "@/components/Together";
import ProgramCards from "@/components/gym/ProgramCards";
import ProgramPlan from "@/components/gym/ProgramPlan";
import { listPieces } from "@/lib/boardBlocks";
import { currentCity } from "@/lib/city";
import { guideFor } from "@/lib/guides";
import { unsplash } from "@/lib/photos";
import { EXERCISES, SOURCES, levelText, programActivityId, programById, programHref, programPlanId, programWeeks, sportOf, watchUrl, weeklySets, type Program } from "@/lib/programs";
import { programPlaces } from "@/lib/related";
import { allPublished, listBoard } from "@/lib/services";
import { gymSkill } from "@/lib/skills";
import { videosForSkills } from "@/lib/skillVideos";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = programById((await params).id);
  if (!p) return { title: "Lively" };
  const image = `/api/og/activity/${programActivityId(p)}`;
  return { title: `${p.title} · Lively`, description: p.summary, openGraph: { title: p.title, description: p.summary, type: "website", images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title: p.title, description: p.summary, images: [image] } };
}

function MuscleSets({ p }: { p: Program }) {
  // Only useful for plans that are mostly lifting.
  if (p.sport || !(p.goals.includes("muscle") || p.goals.includes("strength")) || p.id === "first-pull-up") return null;
  const rows = weeklySets(p, p.phases.length - 1);
  if (rows.length < 4) return null;
  const top = Math.max(...rows.map(([, n]) => n), 12);
  return (
    <section className="cblock">
      <h2>Sets per muscle each week</h2>
      <p className="small">In the last phase. A move counts fully for its main muscle and half for helpers, and arms add up biceps and triceps. Around 10 a week is a good target for growth, and beginners grow on less.</p>
      <dl className="set-bars">
        {rows.map(([m, n]) => <div key={m}><dt className="small">{m}</dt><dd><span className="set-bar" style={{ width: `${(n / top) * 100}%` }} /><b className="small">{n}</b></dd></div>)}
      </dl>
    </section>
  );
}

export default async function Page({ params }: Props) {
  // Anyone can browse; saving or tracking asks a signed-out visitor to sign up.
  const { user: u, id: viewer } = await pageViewer();
  const p = programById((await params).id);
  if (!p) notFound();
  const city = await currentCity();
  const [all, board, plan, videos] = await Promise.all([allPublished(city.id), u ? listBoard(u.id) : Promise.resolve([]), u ? listPieces(u.id, null) : { available: false }, videosForSkills([...new Set(p.sessions.flatMap((s) => s.moves.map((m) => gymSkill(m.ex))))], viewer)]);
  const activityId = programActivityId(p);
  const places = programPlaces(p, all, city.name);
  const related = (p.related ?? []).map((id) => guideFor(id)).filter((g) => !!g).filter((g) => city.id === "london" || !/^gd_(team|outdoor)-/.test(g.id));
  const next = p.next.map((id) => programById(id)).filter((x) => !!x);
  const sport = sportOf(p.sport);
  const sessions = p.sessions.map((s) => ({
    id: s.id, name: s.name, time: s.time, about: s.about, warmup: s.warmup ?? [],
    moves: s.moves.map((m) => { const e = EXERCISES[m.ex]; return { skill: gymSkill(m.ex), name: e.name, works: e.works, how: e.how, swap: e.swap, watch: watchUrl(e.name), sets: typeof m.sets === "string" ? [m.sets] : m.sets, rest: m.rest, note: m.note }; }),
  }));
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid careers">
        <Link href={p.sport ? "/gym?tab=sports" : "/gym"} className="icon-btn" aria-label="Back to programs" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <header className="cdetail-hero has-photo" style={{ background: `linear-gradient(90deg, rgba(0,0,0,.75), rgba(0,0,0,.3)), url(${unsplash(p.photo, 1400, 0.4)}) center / cover` }}>
          <div>
            <span className="cdetail-field">{sport ? sport.label : "Training program"} · {levelText(p)}</span>
            <h1>{p.title}</h1>
            <p>{p.summary}</p>
          </div>
        </header>
        <div className="hs-facts">
          <div><span className="muted small">How often</span><b>{p.days} days a week</b></div>
          <div><span className="muted small">Length</span><b>{p.weeks.length} weeks</b></div>
          <div><span className="muted small">Each session</span><b>{p.minutes}</b></div>
          <div><span className="muted small">You&apos;ll need</span><b>{p.kitText}</b></div>
        </div>
        <ActionBar activityId={activityId} onBoard={board.some((b) => b.activityId === activityId)} guest={!u} title={p.title} />
        <p className="small" style={{ margin: "10px 4px 0" }}><Link className="linkish" href={`/gym/plans/new?from=${p.id}`}>Make it my own</Link> <span className="muted">to change the exercises, days or weeks.</span></p>
        {places && (
          <nav className="csearch" aria-label={places.heading} style={{ margin: "12px 0" }}>
            <span className="muted small">{places.heading}:</span>
            {places.places.slice(0, 5).map((x) => <Link key={x.id} className="chip" href={`/activity/${x.id}`}>{x.title}</Link>)}
          </nav>
        )}

        <section className="cblock">
          <h2>What to expect</h2>
          <p>{p.expect}</p>
          <div className="hs-fit">
            <div><h3>Good fit if</h3><ul className="hs-list">{p.fit.map((f) => <li key={f}>{f}</li>)}</ul></div>
            <div><h3>Pick something else if</h3><ul className="hs-list">{p.skip.map((f) => <li key={f}>{f}</li>)}</ul></div>
          </div>
        </section>

        <ProgramPlan planId={programPlanId(p)} activityId={activityId} weeks={programWeeks(p)} sessions={sessions} tests={p.test} title={p.title} href={programHref(p)} canChart={plan.available} videos={videos} guest={!u} />

        <div className="ctwo">
          <section className="cblock"><h2>How to move up</h2><ul className="hs-list">{p.progress.map((x) => <li key={x}>{x}</li>)}</ul></section>
          {p.fuel && <section className="cblock"><h2>Food and rest</h2><ul className="hs-list">{p.fuel.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {p.inSeason && <section className="cblock"><h2>During the season</h2><ul className="hs-list">{p.inSeason.map((x) => <li key={x}>{x}</li>)}</ul></section>}
        </div>
        <MuscleSets p={p} />
        {places && <NearbyPlaces heading={places.heading} places={places.places} cityName={city.name} center={city.center} mapHref={`/map?filter=active`} />}

        {u && <section className="cblock"><h2>Do it with someone</h2><p className="small">Tap Invite friends at the top to pick the days together. It&apos;s harder to skip one.</p><Together activityId={activityId} extra={<ShareButton kind="activity" id={activityId} title={p.title} text={`${p.title}. Want to do this with me?`} label="Share link" />} /></section>}

        <section className="cblock try">
          <h2>Before you start</h2>
          <p className="small">This is general training advice for healthy adults, not medical advice. If you have a heart condition, chest pain, dizziness, an injury, or you&apos;re pregnant, talk to a health professional first. The free <a className="linkish" href={SOURCES.gaq.url} target="_blank" rel="noopener noreferrer">Get Active Questionnaire</a> helps you decide. Sharp pain means stop.</p>
        </section>

        <section className="cblock">
          <h2>Why it&apos;s built this way</h2>
          <ul className="hs-list">{p.why.map((x) => <li key={x}>{x}</li>)}</ul>
          <details className="src"><summary>Research and official guidance ({p.sources.length})</summary>
            <ul className="hs-list">{p.sources.map((s) => <li key={s}><a className="linkish" href={SOURCES[s].url} target="_blank" rel="noopener noreferrer">{SOURCES[s].label} ↗︎</a><br /><span className="small">{SOURCES[s].says}</span></li>)}</ul>
            <p className="muted small">Checked December 2026. The research guided the plan; the exact sessions are our own.</p>
          </details>
        </section>
        <StarterKit src="gym-kit" item={{ title: p.title, tags: guideFor(activityId)?.tags ?? [] }} />
        {related.length > 0 && <section className="cblock"><h2>Goes well with</h2><div className="clinks">{related.map((g) => <Link key={g.id} className="link" href={`/activity/${g.id}`}>{g.title}</Link>)}</div></section>}
        <section className="cblock"><h2>After this one</h2><ProgramCards items={next} /></section>
      </div>
    </main>
  );
}
