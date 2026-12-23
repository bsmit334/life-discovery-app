import { NextResponse } from "next/server";
import { cityOrDefault } from "@/lib/cities";
import { cityToday, goingNights, placesGoing, weekendNights } from "@/lib/going";
import { savedIds } from "@/lib/saved";
import { api, GUEST_ID } from "@/lib/session";

/** The map's own layer for whoever is looking: their saved places, and who's going tonight and this weekend. */
export const GET = api(async (u, req) => {
  const params = new URL(req.url).searchParams;
  const city = cityOrDefault(params.get("city") ?? undefined);
  const viewer = u?.id ?? GUEST_ID;
  const today = cityToday();
  const date = params.get("day");
  const day = goingNights(today).some((n) => n.date === date) ? date! : null;
  const [saved, tonight, weekend, there] = await Promise.all([u ? savedIds(u.id) : [], placesGoing(viewer, [today], city), placesGoing(viewer, weekendNights(today), city), day ? placesGoing(viewer, [day], city) : []]);
  const res = NextResponse.json({ saved, tonight, weekend, ...(date ? { day: { date, places: there } } : {}) });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}, { public: true });
