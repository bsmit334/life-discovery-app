// Real people and real businesses. New accounts can post right away, and their followers see it, but their
// posts reach Reels, the map and suggestions only after a curator has looked once. Meme pages, clip accounts
// and repost accounts are kept out for good (or until they change).
import { slidesOf, type Slide } from "./postMedia";
import { notDemoSql } from "./demo";
import { db } from "./db";
import { AppError } from "./errors";
import { farmSignals } from "./moderation";
import { notify } from "./notifications";
import { toPost, toProfile } from "./repo";
import type { AccountType } from "./types";

export type ReviewStatus = "new" | "ok" | "limited";

/** SQL: may posts by author `u` be shown to viewer $1 beyond the author's own page? */
export const REAL_ACCOUNT = `(${notDemoSql("u.id")} and (u.is_demo or u.role = 'admin' or u.review_status = 'ok' or u.id = $1
  or (u.review_status = 'new' and (exists (select 1 from follows rf where rf.follower_id = $1 and rf.followee_id = u.id)
      or exists (select 1 from app_flags rg where rg.key = 'open_reels' and rg.enabled)))))`;

export interface AccountToReview {
  username: string; name: string; bio: string; website?: string; accountType: AccountType; joined: string; status: ReviewStatus;
  signals: string[];
  posts: { id: string; slide: Slide; caption: string; topic?: string }[];
  postCount: number;
}

async function requireAdmin(adminId: string) {
  const [r] = await (await db()).query("select role from users where id = $1", [adminId]);
  if (r?.role !== "admin") throw new AppError(403, "Admins only.");
}

/** New accounts that have posted something, then the ones being kept out. */
export async function adminAccounts(adminId: string): Promise<AccountToReview[]> {
  await requireAdmin(adminId);
  const d = await db();
  const users = await d.query(
    `select u.*, (select count(*)::int from posts p where p.user_id = u.id) as post_count from users u
      where u.review_status in ('new','limited') and u.role = 'user' and not u.is_demo and u.suspended_at is null
        and exists (select 1 from posts p where p.user_id = u.id)
      order by u.review_status desc, u.created_at limit 100`,
  );
  if (!users.length) return [];
  const posts = await d.query(
    `select * from (select p.*, row_number() over (partition by p.user_id order by p.created_at desc) as rn from posts p where p.user_id = any($1::text[])) x where rn <= 4`,
    [users.map((u) => u.id)],
  );
  return users.map((u) => {
    const p = toProfile(u);
    const mine = posts.filter((x) => x.user_id === u.id);
    return {
      username: p.username, name: p.name, bio: p.bio, website: p.website, accountType: p.accountType, joined: new Date(u.created_at).toISOString(), status: u.review_status,
      signals: farmSignals(p.username, p.name, p.bio, ...mine.map((x) => String(x.caption))),
      posts: mine.map((x) => { const v = toPost(x); return { id: v.id, slide: slidesOf(v)[0], caption: v.caption, topic: x.topic ?? undefined }; }),
      postCount: u.post_count,
    };
  });
}

export async function adminReviewAccount(adminId: string, username: string, real: boolean) {
  await requireAdmin(adminId);
  const [u] = await (await db()).query("update users set review_status = $2 where username = $1 and role = 'user' returning id", [username.toLowerCase(), real ? "ok" : "limited"]);
  if (!u) throw new AppError(404, "Account not found.");
  const day = new Date().toISOString().slice(0, 10);
  if (real) await notify(u.id, { kind: "account_review", title: "Your posts are now in Reels", body: "A curator had a look at your account. Everyone on Lively can now find your posts in Reels, on the map and in suggestions.", url: "/reels", dedupe: `review:ok:${day}` });
  else await notify(u.id, {
    kind: "account_review", title: "Your posts aren't shown in Reels", url: "/guidelines", dedupe: `review:limited:${day}`,
    body: "Lively is for real people and real businesses sharing what they do. Your account looked like memes, clips or reposts, so your posts stay on your own page. If we got it wrong, you can appeal from the guidelines page.",
  });
  return { status: real ? "ok" : "limited" };
}
