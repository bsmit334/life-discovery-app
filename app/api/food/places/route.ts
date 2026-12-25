import { NextResponse } from "next/server";
import { cityOrDefault } from "@/lib/cities";
import { foodPlaces } from "@/lib/foodPlaces";

/** Every place on /food for a city: the page itself brings only the first few. The same for everyone, so it may be kept a while. */
export async function GET(req: Request) {
  const places = await foodPlaces(cityOrDefault(new URL(req.url).searchParams.get("city") ?? undefined));
  return NextResponse.json({ places }, { headers: { "cache-control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" } });
}
