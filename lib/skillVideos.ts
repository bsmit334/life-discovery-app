// Members' videos for each skill: tagging a video, and the videos a skill's page, an activity page
// and a training program show. Who may appear follows the same rules as Reels.
import { db } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cleanSkills, isVideoKind, kindsFor, skillById, SKILLS, topicOf, type Skill, type VideoKind } from "./skills";
import { POST_VIEW_SQL, toView, VISIBLE_AUTHOR } from "./social";
import type { PostView } from "./types";

export interface SkillVideo { post: PostView; kind: VideoKind }
export interface SkillTag { id: string; name: string }

/** Two people saying a how-to is wrong or unsafe takes it out of every skill until a curator has looked. */
export const UNSAFE_REPORTS = 2;
const TRUSTED = `(select count(distinct r.user_id) from post_reports r where r.post_id = p.id and r.kind = 'wrong' and r.status = 'open') < ${UNSAFE_REPORTS}`;
const SHOWN = `p.status = 'published' and not p.archived and p.media_kind = 'video' and ${TRUSTED} and ${VISIBLE_AUTHOR}`;

/** False until supabase/040 has run. */
export async function skillTagsOn(): Promise<boolean> {
  try {
    await (await db()).query("select 1 from post_skills limit 1");
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** Set a video's skills (its author only). An empty list clears them. */
export async function tagSkills(userId: string, postId: string, input: { skills?: unknown; kind?: unknown }): Promise<SkillTag[]> {
  const skills = cleanSkills(input.skills);
  const d = await db();
  const [post] = await d.query("select id, media_kind, topic, activity_id from posts where id = $1 and user_id = $2", [postId, userId]);
  if (!post) throw new AppError(404, "Post not found.");
  if (skills.length && post.media_kind !== "video") throw new AppError(400, "Skills are for videos. Tag a place or pick a topic for photos.");
  const want = isVideoKind(input.kind) ? input.kind : "doing";
  try {
    await d.transaction(async (tx) => {
      await tx.query("delete from post_skills where post_id = $1", [postId]);
      for (const s of skills) await tx.query("insert into post_skills (post_id, skill, kind) values ($1,$2,$3)", [postId, s.id, kindsFor(s.area).includes(want) ? want : "lesson"]);
      // So the topic filters in Reels find it too.
      if (skills.length && !post.topic && !post.activity_id) await tx.query("update posts set topic = $2 where id = $1", [postId, topicOf(skills[0])]);
    });
  } catch (e) {
    throw missingTable(e) ? notSwitchedOn() : e;
  }
  return skills.map(({ id, name }) => ({ id, name }));
}

/** The skills on some posts, for the links under them. */
export async function skillsOfPosts(postIds: string[]): Promise<Record<string, (SkillTag & { kind: VideoKind })[]>> {
  const out: Record<string, (SkillTag & { kind: VideoKind })[]> = {};
  if (!postIds.length) return out;
  try {
    for (const r of await (await db()).query("select post_id, skill, kind from post_skills where post_id = any($1::text[]) order by created_at, skill", [postIds])) {
      const s = skillById(r.skill);
      if (s) (out[r.post_id] ??= []).push({ id: s.id, name: s.name, kind: r.kind });
    }
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

/**
 * Videos for one skill: tagged with it, or posted about an idea or class that teaches it.
 * Lessons first, then the best liked, then the newest.
 */
export async function videosForSkill(skill: Skill, viewerId: string, limit = 60): Promise<{ on: boolean; videos: SkillVideo[] }> {
  try {
    const rows = await (await db()).query(
      `select * from (${POST_VIEW_SQL.replace("select p.*,", "select p.*, coalesce(ps.kind, 'doing') as skill_kind,")}
         left join post_skills ps on ps.post_id = p.id and ps.skill = $2
        where (ps.post_id is not null or p.activity_id = any($3::text[])) and ${SHOWN}) v
        order by (v.skill_kind = 'doing'), v.likes desc, v.created_at desc limit $4`,
      [viewerId, skill.id, skill.activities, limit],
    );
    return { on: true, videos: rows.map((r) => ({ post: toView(r), kind: r.skill_kind as VideoKind })) };
  } catch (e) {
    if (missingTable(e)) return { on: false, videos: [] };
    throw e;
  }
}

/** A few videos for each of many skills at once, for a program's exercises. Lessons only count as "how to". */
export async function videosForSkills(ids: string[], viewerId: string, each = 4): Promise<Record<string, SkillVideo[]>> {
  const out: Record<string, SkillVideo[]> = {};
  if (!ids.length) return out;
  try {
    const rows = await (await db()).query(
      `select * from (
         select v.*, ps.skill, ps.kind as skill_kind, row_number() over (partition by ps.skill order by (ps.kind = 'doing'), v.likes desc, v.created_at desc) as rn
           from post_skills ps join (${POST_VIEW_SQL} where p.id in (select post_id from post_skills where skill = any($2::text[])) and ${SHOWN}) v on v.id = ps.post_id
          where ps.skill = any($2::text[])) x
        where rn <= $3 order by skill, rn`,
      [viewerId, ids, each],
    );
    for (const r of rows) (out[r.skill] ??= []).push({ post: toView(r), kind: r.skill_kind });
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

/** The newest tagged videos, whatever the skill, each with the skill it opens in. */
export async function newestSkillVideos(viewerId: string, limit = 12): Promise<(SkillVideo & { skill: SkillTag })[]> {
  try {
    const rows = await (await db()).query(
      `select * from (
         select distinct on (v.id) v.*, ps.skill, ps.kind as skill_kind
           from post_skills ps join (${POST_VIEW_SQL} where p.id in (select post_id from post_skills) and ${SHOWN}) v on v.id = ps.post_id
          order by v.id, ps.created_at, ps.skill) x
        order by x.created_at desc limit $2`,
      [viewerId, limit],
    );
    return rows.flatMap((r) => {
      const s = skillById(r.skill);
      return s ? [{ post: toView(r), kind: r.skill_kind as VideoKind, skill: { id: s.id, name: s.name } }] : [];
    });
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** How many videos each skill has, for the list of skills. */
export async function skillCounts(viewerId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const add = (id: string, n: number) => { out[id] = (out[id] ?? 0) + n; };
  try {
    const d = await db();
    const from = "from posts p join users u on u.id = p.user_id";
    for (const r of await d.query(`select ps.skill, count(*)::int as n ${from} join post_skills ps on ps.post_id = p.id where ${SHOWN} group by ps.skill`, [viewerId])) add(r.skill, r.n);
    // Posted about an idea that teaches the skill, without the tag.
    const by = new Map(SKILLS.flatMap((s) => s.activities.map((a) => [a, s.id] as const)));
    for (const r of await d.query(
      `select p.activity_id, p.id, array(select ps.skill from post_skills ps where ps.post_id = p.id) as tagged ${from} where p.activity_id = any($2::text[]) and ${SHOWN}`,
      [viewerId, [...by.keys()]],
    )) if (!r.tagged.includes(by.get(r.activity_id))) add(by.get(r.activity_id)!, 1);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

/** A curator takes a video out of the skill pages; the post itself stays up. */
export async function clearSkills(postId: string) {
  await (await db()).query("delete from post_skills where post_id = $1", [postId]).catch((e) => { if (!missingTable(e)) throw e; });
}
