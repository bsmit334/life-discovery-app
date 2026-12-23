import { NextResponse } from "next/server";
import { refreshSources } from "@/lib/feeds";
import { clearExpiredLimits } from "@/lib/rateLimit";
import { sweepChatFiles } from "@/lib/chatFiles";
import { clearOldStrikes } from "@/lib/moderationServer";
import { clearOldGuests } from "@/lib/planGuests";
import { clearOldSwipes } from "@/lib/swipeTogether";
import { clearOldHomes } from "@/lib/planHome";
import { clearOldSpots } from "@/lib/planSpots";
import { fillEventImages } from "@/lib/eventImages";

export const maxDuration = 60;

/**
 * Refresh the official event feeds, then look for photos for events that have none.
 * Called every 12 hours by the GitHub Actions schedule (.github/workflows/refresh-events.yml)
 * and once a day by Vercel Cron as a backup. Both send the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const results = await refreshSources();
  const images = await fillEventImages(60, 20_000).catch((e) => ({ error: (e as Error).message }));
  await clearExpiredLimits();
  await sweepChatFiles();
  await clearOldStrikes();
  await clearOldGuests();
  await clearOldSwipes();
  await clearOldHomes();
  await clearOldSpots();
  return NextResponse.json({ results, images });
}
