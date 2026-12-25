import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import SkillPhoto, { PhotoLink, videosText } from "@/components/skills/SkillPhoto";
import SkillSearch from "@/components/skills/SkillSearch";
import { watchHref } from "@/components/skills/SkillVideos";
import VideoTile from "@/components/skills/VideoTile";
import { pageViewer } from "@/lib/session";
import { AREAS } from "@/lib/skillLabels";
import { areaPhoto, hasSkillPhoto, STARTERS } from "@/lib/skillPhotos";
import { GYM_GROUPS, SKILLS, skillById, skillHref, skillOptions, type Skill, type SkillArea } from "@/lib/skills";
import { newestSkillVideos, skillCounts, skillTagsOn } from "@/lib/skillVideos";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts
export const metadata: Metadata = { title: "Learn a skill · Lively", description: "Pick a skill, from bench press to guitar, and see where to start." };

const AREA_IDS = Object.keys(AREAS) as SkillArea[];
/** The shape of each photo on the wall, in order: a mix, so it reads as a wall and not a table. */
const SHAPES = ["tall", "", "", "", "tall", "", "wide", "tall", "", "", "wide"];

export default async function Page({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  const { user: u, id } = await pageViewer();
  const asked = (await searchParams).area;
  const area = AREA_IDS.find((a) => a === asked);
  const [on, counts, fresh] = await Promise.all([skillTagsOn(), skillCounts(id), area ? [] : newestSkillVideos(id)]);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/skills" />
      <div className="mid">
        {area && <Link href="/skills" className="icon-btn" aria-label="All skills"><Icon name="back" /></Link>}
        <div className="row between skill-head">
          <h1>{area ? AREAS[area] : "Learn a skill"}</h1>
          {on && u && <Link href="/new" className="btn sm">Share a video</Link>}
        </div>
        {area ? <Area area={area} counts={counts} /> : (
          <>
            <p className="muted skill-lead">{Object.keys(counts).length ? "Find something to try, with videos from members." : "Find something to try and see where to start. Good at one? Share a video."}</p>
            <SkillSearch options={skillOptions()} counts={counts}>
              {fresh.length > 0 && (
                <section>
                  <h2 className="section-title">New from members</h2>
                  <div className="post-strip skill-strip">{fresh.map((v) => <div key={v.post.id}><VideoTile v={v} href={watchHref(v.skill.id, v.post.id, !u)} /><Link className="linkish small" prefetch={false} href={skillHref(v.skill.id)}>{v.skill.name}</Link></div>)}</div>
                </section>
              )}
              <section>
                <h2 className="section-title">Good ones to start with</h2>
                <div className="skill-wall">{STARTERS.map((s, i) => <SkillPhoto key={s} skill={skillById(s)!} count={counts[s]} className={SHAPES[i]} eager={i < 4} />)}</div>
              </section>
              <section>
                <h2 className="section-title">Browse by kind</h2>
                <div className="skill-areas-grid">{AREA_IDS.map((a) => <PhotoLink key={a} href={`/skills?area=${a}`} photo={areaPhoto(a, 600, 0.625)} name={AREAS[a]} note={`${SKILLS.filter((s) => s.area === a).length} skills`} />)}</div>
              </section>
            </SkillSearch>
          </>
        )}
      </div>
    </main>
  );
}

/** One kind of skill: the ones with a photo as photos, the rest by name. Gym moves are folded into groups. */
function Area({ area, counts }: { area: SkillArea; counts: Record<string, number> }) {
  const all = SKILLS.filter((s) => s.area === area).sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
  const names = (list: Skill[]) => <div className="skill-list">{list.map((s) => <Link key={s.id} prefetch={false} className="chip" href={skillHref(s.id)}>{s.name}{counts[s.id] ? <span className="skill-n"> {videosText(counts[s.id])}</span> : null}</Link>)}</div>;
  const plain = all.filter((s) => !hasSkillPhoto(s.id));
  return (
    <>
      <div className="skill-photos">{all.filter((s) => hasSkillPhoto(s.id)).map((s, i) => <SkillPhoto key={s.id} skill={s} count={counts[s.id]} eager={i < 6} />)}</div>
      {area === "gym" ? (
        <section>
          <h2 className="section-title">Every move</h2>
          {GYM_GROUPS.map((g) => {
            const moves = all.filter((s) => s.group === g);
            return <details key={g} className="skill-fold"><summary>{g}<span className="skill-n">{moves.length} <Icon name="right" size={16} /></span></summary>{names(moves)}</details>;
          })}
          <p><Link href="/gym?tab=programs" className="linkish small">Find a training program</Link></p>
        </section>
      ) : plain.length > 0 && <section><h2 className="section-title">More to learn</h2>{names(plain)}</section>}
    </>
  );
}
