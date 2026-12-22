// Who may see a story. Used by stories, reactions, highlights and messages, so there is one answer everywhere.
import { mutualSql, notBlockedSql } from "./going";

/** SQL: is `other` on `owner`'s private list of this kind? */
export const onListSql = (owner: string, other: string, kind: "close" | "hidden" | "muted") =>
  `exists (select 1 from story_people sp where sp.user_id = ${owner} and sp.other_id = ${other} and sp.kind = '${kind}')`;

/**
 * SQL: may `viewer` see story `s`? Yours always; otherwise its audience, or because it mentions you.
 * Blocking and "hide my story from" win over everything.
 */
export const canSeeStorySql = (viewer: string) => `(s.user_id = ${viewer} or (${notBlockedSql(viewer, "s.user_id")} and not ${onListSql("s.user_id", viewer, "hidden")} and (
    (s.audience = 'followers' and exists (select 1 from follows fo where fo.follower_id = ${viewer} and fo.followee_id = s.user_id))
    or (s.audience = 'friends' and ${mutualSql(viewer, "s.user_id")})
    or (s.audience = 'close' and ${onListSql("s.user_id", viewer, "close")})
    or exists (select 1 from story_mentions sm where sm.story_id = s.id and sm.user_id = ${viewer}))))`;
