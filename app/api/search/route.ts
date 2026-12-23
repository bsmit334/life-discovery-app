import { currentCityId } from "@/lib/city";
import { clientIp, limit } from "@/lib/rateLimit";
import { searchEverything, topHits } from "@/lib/searchAll";
import { isSearchGroup } from "@/lib/searchKinds";
import { api, GUEST_ID } from "@/lib/session";

/** The whole app, as you type. Limited so nobody can copy the member list with a script. What's typed is never stored. */
export const GET = api(async (u, req) => {
  const params = new URL(req.url).searchParams;
  const q = (params.get("q") ?? "").trim();
  if (q.length < 2) return [];
  await limit("search", u?.id ?? clientIp(req), 300, 10, "That's a lot of searches. Wait a few minutes and try again.");
  const skip = (params.get("skip") ?? "").split(",").filter(isSearchGroup);
  return topHits(await searchEverything(q, { id: u?.id ?? GUEST_ID, guest: !u, admin: u?.role === "admin" }, await currentCityId(), { skip, perGroup: 8 }));
}, { public: true });
