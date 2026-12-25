// The work that has to happen twice a day whether or not anyone asks for it: fetch new events, and delete what the
// privacy policy says we delete.
import { sweepChatFiles } from "./chatFiles";
import { fillEventImages } from "./eventImages";
import { clearOldAsks } from "./dateAskStore";
import { db } from "./db";
import { missingTable } from "./errors";
import { clearOldChanges } from "./helper/store";
import { refreshSources } from "./feeds";
import { clearOldStrikes } from "./moderationServer";
import { clearOldGuests } from "./planGuests";
import { clearOldHomes } from "./planHome";
import { clearOldSpots } from "./planSpots";
import { clearExpiredLimits } from "./rateLimit";
import { clearOldSwipes } from "./swipeTogether";

const EVERY_HOURS = 12;
const KEY = "upkeep";

/** Everything the privacy policy gives an end date. One failing doesn't stop the others. */
export async function clearOldRecords() {
  for (const clear of [clearExpiredLimits, sweepChatFiles, clearOldStrikes, clearOldGuests, clearOldAsks, clearOldSwipes, clearOldHomes, clearOldSpots, clearOldChanges]) {
    await clear().catch((e) => console.error(`${clear.name} failed`, e));
  }
}

/** Only one run at a time: whoever moves the time forward does the work. The database settles a tie. */
async function claim(gap: string): Promise<boolean> {
  try {
    const got = await (await db()).query(
      `insert into app_state (key, value, updated_at) values ($1, '', now())
       on conflict (key) do update set updated_at = now() where app_state.updated_at < now() - $2::interval returning key`,
      [KEY, gap],
    );
    return got.length > 0;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** Deleting comes first: a slow events website must never keep an old address around. */
async function work() {
  await clearOldRecords();
  const results = await refreshSources();
  const images = await fillEventImages(60, 20_000).catch((e) => ({ error: (e as Error).message }));
  return { results, images };
}

/** For Vercel's schedule. Skipped only when a member's visit has just started the same work. */
export const runUpkeep = async () => ((await claim("10 minutes")) ? work() : { skipped: "It ran a moment ago." });

/**
 * The same, started by a member opening the app when it hasn't run for 12 hours. Vercel's schedule needs CRON_SECRET;
 * this keeps the app honest without it. It starts after their page has been answered, so nobody waits for it.
 */
export async function runUpkeepIfDue(): Promise<boolean> {
  if (!(await claim(`${EVERY_HOURS} hours`))) return false;
  await work();
  return true;
}
