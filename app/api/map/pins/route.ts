import { NextResponse } from "next/server";
import { cityOrDefault } from "@/lib/cities";
import { packPins, toPin } from "@/lib/mapPins";
import { api } from "@/lib/session";
import { mapPlaces } from "@/lib/services";

/** Every pin in a city. The same for everyone, so the hosting network may keep a copy for two minutes. */
export const GET = api(async (_u, req) => {
  const city = cityOrDefault(new URL(req.url).searchParams.get("city") ?? undefined);
  const res = NextResponse.json(packPins((await mapPlaces(city)).map((a) => toPin(a))));
  res.headers.set("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=300");
  return res;
}, { public: true });
