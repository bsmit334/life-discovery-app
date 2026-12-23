import { NextResponse } from "next/server";
import { runUpkeep } from "@/lib/upkeep";

export const maxDuration = 60;

/**
 * Refresh the official event feeds, look for photos for events that have none, and delete what's past its date.
 * Called every 12 hours by Vercel Cron (vercel.json), which sends the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  return NextResponse.json(await runUpkeep());
}
