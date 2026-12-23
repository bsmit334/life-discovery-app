import { currentCityId } from "@/lib/city";
import { clientIp, limit } from "@/lib/rateLimit";
import { findSpots } from "@/lib/searchSpots";
import { api } from "@/lib/session";

/** Neighbourhoods, landmarks and places to measure from, as you type. What's typed is never stored. */
export const GET = api(async (u, req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return [];
  await limit("search", u?.id ?? clientIp(req), 300, 10, "That's a lot of searches. Wait a few minutes and try again.");
  return (await findSpots(q, await currentCityId())).map(({ id, title, sub }) => ({ id, title, sub }));
}, { public: true });
