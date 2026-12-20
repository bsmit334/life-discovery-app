import { NextResponse } from "next/server";
import { refreshSources } from "@/lib/feeds";

export const maxDuration = 60;

/** Daily refresh of the official event feeds. Vercel Cron calls this with the CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  return NextResponse.json({ results: await refreshSources() });
}
