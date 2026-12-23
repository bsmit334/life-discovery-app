import { notDemoSql } from "@/lib/demo";
import { api } from "@/lib/session";
import { db } from "@/lib/db";
import { toProfile } from "@/lib/repo";
import { searchAccounts } from "@/lib/social";
import { listBlocked } from "@/lib/blocks";
import type { Profile } from "@/lib/types";

/** People to message: search by name, or (no search) friends and people you follow, friends first. */
export const GET = api(async (u, req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  const blocked = new Set((await listBlocked(u.id)).map((p) => p.id));
  let people: Profile[];
  if (q) people = await searchAccounts(q, u.id, 20);
  else {
    const rows = await (await db()).query(
      `select u.*, exists(select 1 from follows b where b.follower_id = u.id and b.followee_id = $1) as friend
         from follows f join users u on u.id = f.followee_id
        where f.follower_id = $1 and ${notDemoSql("u.id")} and u.username is not null
        order by friend desc, f.created_at desc limit 40`,
      [u.id],
    );
    people = rows.map(toProfile);
  }
  return people.filter((p) => p.id !== u.id && !blocked.has(p.id)).map((p) => ({ id: p.id, username: p.username, name: p.name, avatarUrl: p.avatarUrl }));
});
