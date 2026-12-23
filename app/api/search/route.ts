import { currentCityId } from "@/lib/city";
import { clientIp, limit } from "@/lib/rateLimit";
import { searchEverything, topHits } from "@/lib/searchAll";
import { isSearchGroup, type SearchHit } from "@/lib/searchKinds";
import { whereSearch } from "@/lib/searchSpots";
import { capital } from "@/components/search/words";
import { api, GUEST_ID } from "@/lib/session";

/** The whole app, as you type. Limited so nobody can copy the member list with a script. What's typed is never stored. */
export const GET = api(async (u, req) => {
  const params = new URL(req.url).searchParams;
  const q = (params.get("q") ?? "").trim();
  if (q.length < 2) return [];
  await limit("search", u?.id ?? clientIp(req), 300, 10, "That's a lot of searches. Wait a few minutes and try again.");
  const skip = (params.get("skip") ?? "").split(",").filter(isSearchGroup);
  const city = await currentCityId();
  const [groups, near] = await Promise.all([
    searchEverything(q, { id: u?.id ?? GUEST_ID, guest: !u, admin: u?.role === "admin" }, city, { skip, perGroup: 8 }),
    skip.includes("places") ? null : whereSearch(q, city),
  ]);
  // "coffee near Wortley" leads with the list that answers it.
  const lead: SearchHit[] = near ? [{ key: "near", group: "places", title: `${capital(near.what) || "Everything"} near ${near.title}`, sub: "Closest first", href: near.href, icon: "pin", score: 100 }] : [];
  return [...lead, ...topHits(near ? groups.filter((g) => ["places", "events", "yours", "people"].includes(g.id)) : groups)].slice(0, 8);
}, { public: true });
