import { NextResponse } from "next/server";
import { CITY_IDS } from "@/lib/cities";
import { allPublished } from "@/lib/services";
import { siteUrl } from "@/lib/siteUrl";

export const maxDuration = 30;

const EVERY_MS = 2 * 60_000;
let last = 0;

/**
 * Vercel puts the server away after a few quiet minutes, and whoever comes next waits up to a second for it to start and
 * read every listing. This keeps one awake: Vercel Cron asks every five minutes (vercel.json). It works without the
 * CRON_SECRET because it gives nothing away and does nothing twice within two minutes.
 */
export async function GET() {
  if (Date.now() - last < EVERY_MS) return NextResponse.json({ ok: true });
  last = Date.now();
  await Promise.all([
    ...CITY_IDS.map((c) => allPublished(c)),
    // Pages may run on a different server than this does.
    ...["/discover", "/food"].map((p) => fetch(siteUrl() + p, { signal: AbortSignal.timeout(20_000), cache: "no-store" }).then((r) => r.arrayBuffer())),
  ].map((p) => (p as Promise<unknown>).catch((e) => console.warn("warm:", (e as Error).message))));
  return NextResponse.json({ ok: true });
}
