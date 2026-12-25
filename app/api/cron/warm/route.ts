import { NextResponse } from "next/server";
import { renewKept } from "@/lib/services";
import { siteUrl } from "@/lib/siteUrl";

export const maxDuration = 30;

const EVERY_MS = 2 * 60_000;
let last = 0;

/**
 * Vercel puts the server away after a few quiet minutes, and whoever comes next waits up to a second for it to start and
 * read every listing. This keeps one awake: Vercel Cron asks every five minutes (vercel.json). It never reads the
 * listings itself: if it found a sleeping server each time, that would send gigabytes a day from Supabase. It only checks
 * that copies already in memory are current, so it's safe without the CRON_SECRET: it gives nothing away.
 */
export async function GET() {
  if (Date.now() - last < EVERY_MS) return NextResponse.json({ ok: true });
  last = Date.now();
  const failed = (e: unknown) => console.warn("warm:", (e as Error).message);
  await Promise.all([
    renewKept().catch(failed),
    // Pages may run on a different server than this does. The log in page needs no listings.
    fetch(`${siteUrl()}/login`, { signal: AbortSignal.timeout(20_000), cache: "no-store" }).then((r) => r.arrayBuffer()).catch(failed),
  ]);
  return NextResponse.json({ ok: true });
}
