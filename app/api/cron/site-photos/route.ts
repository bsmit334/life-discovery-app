import { NextResponse } from "next/server";
import { checkSitePhotos } from "@/lib/sitephoto";

export const maxDuration = 60;

/**
 * Look for a real photo on the websites of places that have none yet. Called several times in a row by the
 * GitHub Actions schedule (.github/workflows/place-photos.yml) until nothing is left. Sends the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  return NextResponse.json(await checkSitePhotos(35_000));
}
