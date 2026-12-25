import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/siteUrl";
import { publishedGuideIds } from "@/lib/creatorGuides";

export const dynamic = "force-dynamic";

/** Public pages search engines may list: places and ideas, creator and business pages, and their posts. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = ["/", "/creators", "/discover", "/events", "/occasions", "/2027", "/watch", "/music", "/guide", "/leagues"].map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.7 }));
  try {
    const d = await db();
    const [acts, people, posts] = await Promise.all([
      d.query("select id from activities where status = 'published' order by id limit 20000"),
      d.query("select username from users where account_type in ('creator','business') and username is not null and not coalesce(is_demo, false) order by username limit 5000"),
      d.query(`select p.id, p.created_at from posts p join users u on u.id = p.user_id
                where p.status = 'published' and not p.archived and not p.is_demo and u.account_type in ('creator','business')
                order by p.created_at desc limit 5000`),
    ]);
    pages.push(...acts.map((r) => ({ url: `${base}/activity/${r.id}`, changeFrequency: "monthly" as const, priority: 0.6 })));
    pages.push(...people.map((r) => ({ url: `${base}/u/${r.username}`, changeFrequency: "weekly" as const, priority: 0.6 })));
    pages.push(...posts.map((r) => ({ url: `${base}/p/${r.id}`, lastModified: new Date(r.created_at), priority: 0.4 })));
    pages.push(...(await publishedGuideIds()).map((g) => ({ url: `${base}/g/${g.id}`, lastModified: new Date(g.updatedAt), priority: 0.6 })));
  } catch (e) {
    console.error("sitemap: database not reachable", (e as Error).message);
  }
  return pages;
}
