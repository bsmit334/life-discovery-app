import { api, body } from "@/lib/session";
import { rateActivity, ratingsFor, removeRating } from "@/lib/community";

export const GET = api(async (u, req) => ratingsFor(new URL(req.url).searchParams.get("id") ?? "", u?.id), { public: true });

/** Rate something 1-5 stars, with an optional short recommendation. One per member; rating again updates it. */
export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; stars: number; text?: string }>(req);
  return rateActivity(u.id, b.activityId, b);
});

export const DELETE = api(async (u, req) => removeRating(u.id, (await body<{ activityId: string }>(req)).activityId));
