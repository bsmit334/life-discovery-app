import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import { NoVideos, watchHref } from "@/components/skills/SkillVideos";
import VideoTile from "@/components/skills/VideoTile";
import { currentCityId } from "@/lib/city";
import { PROGRAMS, programHref } from "@/lib/programs";
import { pageViewer } from "@/lib/session";
import { activitiesByIds } from "@/lib/services";
import { exerciseOf, kindsFor, lessonSearch, SKILLS, skillById, skillHref } from "@/lib/skills";
import { hasSkillPhoto, skillPhoto } from "@/lib/skillPhotos";
import SkillPhoto from "@/components/skills/SkillPhoto";
import { AREAS, HEADING } from "@/lib/skillLabels";
import { videosForSkill } from "@/lib/skillVideos";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = skillById((await params).id);
  if (!s) return { title: "Lively" };
  return { title: `Learn ${s.name} · Lively`, description: `Where to start with ${s.name}, and videos from members as they share them.` };
}

/** One skill: how it's done, and members' videos of it. */
export default async function Page({ params, searchParams }: Props) {
  const s = skillById((await params).id);
  if (!s) notFound();
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCityId();
  // Each idea exists once per city; show the one for the city being browsed.
  const ideas = s.activities.filter((a) => !a.startsWith(city === "toronto" ? "idea_" : "tor_idea_"));
  const [{ on, videos }, acts] = await Promise.all([videosForSkill(s, viewer), activitiesByIds(ideas)]);
  const kinds = kindsFor(s.area).filter((k) => videos.some((v) => v.kind === k));
  const asked = (await searchParams).kind;
  const kind = kinds.find((k) => k === asked);
  const shown = kind ? videos.filter((v) => v.kind === kind) : videos;
  const move = exerciseOf(s);
  const programs = move ? PROGRAMS.filter((p) => p.sessions.some((x) => x.moves.some((m) => `gym-${m.ex}` === s.id))).slice(0, 8) : [];
  const near = SKILLS.filter((x) => x.id !== s.id && x.area === s.area && x.group === s.group).slice(0, 16);
  const pics = near.filter((x) => hasSkillPhoto(x.id)).slice(0, 4), nearPhotos = pics.length > 1 ? pics : [], nearNames = near.filter((x) => !nearPhotos.includes(x));
  const cover = skillPhoto(s.id, 1000, 0.6), where = `${AREAS[s.area]}${s.group ? ` · ${s.group}` : ""}`;
  const share = `/new?skill=${s.id}`;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid">
        <Link href={`/skills?area=${s.area}`} className="icon-btn" aria-label={`More ${AREAS[s.area].toLowerCase()} skills`}><Icon name="back" /></Link>
        {cover && <div className="skill-pic skill-cover"><img src={cover} alt="" /><div>{where}<h1>{s.name}</h1></div></div>}
        <div className="row between skill-head">
          {cover ? <span className="muted small">{on && videos.length > 0 ? `${videos.length} video${videos.length === 1 ? "" : "s"} from members` : ""}</span> : <div><span className="muted small">{where}</span><h1>{s.name}</h1></div>}
          {on && videos.length > 0 && <Link href={u ? share : `/signup?next=${encodeURIComponent(share)}`} className="btn sm">Share yours</Link>}
        </div>
        {move && (
          <div className="skill-how">
            <p><b>Works:</b> {move.works}</p>
            <p>{move.how}</p>
            <p>{move.swap}</p>
          </div>
        )}
        {kinds.length > 1 && (
          <nav className="pills" aria-label="Kind of video">
            <Link href={skillHref(s.id)} replace className={`pill ${!kind ? "on" : ""}`}>All</Link>
            {kinds.map((k) => <Link key={k} href={`${skillHref(s.id)}?kind=${k}`} replace className={`pill ${kind === k ? "on" : ""}`}>{HEADING[k]}</Link>)}
          </nav>
        )}
        {shown.length > 0 && (
          <>
            <div className="skill-grid">{shown.map((v) => <VideoTile key={v.post.id} v={v} href={watchHref(s.id, v.post.id, !u)} />)}</div>
            <p className="muted small">{move || s.area === "sports" ? "These come from members, not coaches we've checked. If one looks unsafe, open it and tap Report." : "These come from members. If one is wrong or unsafe, open it and tap Report."}</p>
          </>
        )}
        {on && !videos.length && <NoVideos skill={s} guest={!u} />}
        {!on && <p><a className="btn sm" href={lessonSearch(s)} target="_blank" rel="noopener noreferrer">Lessons on YouTube ↗︎</a></p>}
        {acts.size > 0 && (
          <section className="cblock"><h2>Where to start</h2><div className="clinks">{[...acts.values()].map((a) => <Link key={a.id} className="link" href={`/activity/${a.id}`}>{a.title}</Link>)}</div></section>
        )}
        {programs.length > 0 && (
          <section className="cblock"><h2>Programs that use it</h2><div className="clinks">{programs.map((p) => <Link key={p.id} className="link" href={programHref(p)}>{p.title}</Link>)}</div></section>
        )}
        {near.length > 0 && (
          <section className="cblock"><h2>More {(s.group ?? AREAS[s.area]).toLowerCase()}</h2>
            {nearPhotos.length > 0 && <div className="skill-photos">{nearPhotos.map((x) => <SkillPhoto key={x.id} skill={x} />)}</div>}
            {nearNames.length > 0 && <div className="skill-list">{nearNames.map((x) => <Link key={x.id} prefetch={false} className="chip" href={skillHref(x.id)}>{x.name}</Link>)}</div>}
          </section>
        )}
      </div>
    </main>
  );
}
