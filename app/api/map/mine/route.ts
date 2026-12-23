import { NextResponse } from "next/server";
import { cityOrDefault } from "@/lib/cities";
import { cityToday, placesGoing, weekendNights } from "@/lib/going";
import { savedIds } from "@/lib/saved";
import { api, GUEST_ID } from "@/lib/session";

/** The map's own layer for whoever is looking: their saved places, and who's going tonight and this weekend. */
export const GET = api(async (u, req) => {
  const city = cityOrDefault(new URL(req.url).searchParams.get("city") ?? undefined);
  const viewer = u?.id ?? GUEST_ID;
  const today = cityToday();
  const [saved, tonight, weekend] = await Promise.all([u ? savedIds(u.id) : [], placesGoing(viewer, [today], city), placesGoing(viewer, weekendNights(today), city)]);
  const res = NextResponse.json({ saved, tonight, weekend });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}, { public: true });
