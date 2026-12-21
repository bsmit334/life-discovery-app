import { api, body } from "@/lib/session";
import { entitlements, proStats } from "@/lib/bizPlans";
import { myPlacements, requestPlacement } from "@/lib/placements";

// Featured placements and the Pro plan for businesses. Both are switched off for now, so this
// answers "coming soon" until an admin turns them on.
export const GET = api(async (u, req) => {
  const activityId = new URL(req.url).searchParams.get("stats");
  if (activityId) return proStats(u.id, activityId);
  return { plan: await entitlements(u.id), placements: await myPlacements(u.id) };
});

export const POST = api(async (u, req) => {
  const b = await body<{ activityId?: string; note?: string }>(req);
  return requestPlacement(u.id, b);
});
