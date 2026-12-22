import Link from "next/link";
import { lessonSearch, skillHref, type Skill } from "@/lib/skills";
import { HEADING } from "@/lib/skillLabels";
import type { SkillVideo } from "@/lib/skillVideos";
import VideoTile from "./VideoTile";

/** Where a tile goes: members watch in Reels, one after another; visitors open the post. */
export const watchHref = (skillId: string, postId: string, guest: boolean) => (guest ? `/p/${postId}` : `/reels?skill=${skillId}&start=${postId}`);

/** Members' videos for a skill, in rows: lessons, songs to learn, people doing it. On activity and side hustle pages. */
export default function SkillVideos({ skill, videos, on, guest, id }: { skill: Skill; videos: SkillVideo[]; on: boolean; guest: boolean; id?: string }) {
  if (!on) return null;
  const kinds = (["lesson", "song", "doing"] as const).filter((k) => videos.some((v) => v.kind === k));
  return (
    <section className="detail-section" id={id}>
      <div className="row between skill-head">
        <h2 className="section-title">{skill.name} videos</h2>
        <Link href={skillHref(skill.id)} className="linkish small">{videos.length ? "See them all" : "Skill page"}</Link>
      </div>
      {kinds.map((k) => (
        <div key={k}>
          <h3 className="skill-kind">{HEADING[k]}</h3>
          <div className="post-strip skill-strip">{videos.filter((v) => v.kind === k).slice(0, 12).map((v) => <VideoTile key={v.post.id} v={v} href={watchHref(skill.id, v.post.id, guest)} />)}</div>
        </div>
      ))}
      {!videos.length && <NoVideos skill={skill} guest={guest} />}
    </section>
  );
}

/** Nobody has filmed this yet: say so, point to lessons that exist today, and ask for the first one. */
export function NoVideos({ skill, guest }: { skill: Skill; guest: boolean }) {
  const share = `/new?skill=${skill.id}`;
  return (
    <div className="skill-empty">
      <p>No member has shared a video for this yet. Until someone does, here&apos;s where to learn it.</p>
      <div className="row">
        <a className="btn sm" href={lessonSearch(skill)} target="_blank" rel="noopener noreferrer">Lessons on YouTube ↗︎</a>
        {skill.area === "music" && <a className="btn sm" href={lessonSearch(skill, "song")} target="_blank" rel="noopener noreferrer">Easy songs on YouTube ↗︎</a>}
        <Link className="btn sm" href={guest ? `/signup?next=${encodeURIComponent(share)}` : share}>Share the first one</Link>
      </div>
    </div>
  );
}
