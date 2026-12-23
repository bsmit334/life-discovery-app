// The work that has to happen twice a day whether or not anyone asks for it: fetch new events, and delete what the
// privacy policy says we delete.
import { fillEventImages } from "./eventImages";
import { db } from "./db";
import { missingTable } from "./errors";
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
  for (const clear of [clearExpiredLimits, clearOldStrikes, clearOldGuests, clearOldSwipes, clearOldHomes, clearOldSpots]) {
    await clear().catch((e) => console.error(`${clear.name} failed`, e));
  }
}

/** Deleting comes first: a slow events website must never keep an old address around. */
export async function runUpkeep() {
  await (await db()).query("insert into app_state (key, value, updated_at) values ($1, '', now()) on conflict (key) do update set updated_at = now()", [KEY])
    .catch((e) => { if (!missingTable(e)) throw e; });
  await clearOldRecords();
  const results = await refreshSources();
  const images = await fillEventImages(60, 20_000).catch((e) => ({ error: (e as Error).message }));
  return { results, images };
}

/**
 * The same, started by a member opening the app when it hasn't run for 12 hours. Vercel's schedule needs CRON_SECRET;
 * this keeps the app honest without it. Only one visitor starts it.
 */
export async function runUpkeepIfDue(): Promise<boolean> {
  try {
    const claimed = await (await db()).query(
      `insert into app_state (key, value, updated_at) values ($1, '', now())
       on conflict (key) do update set updated_at = now() where app_state.updated_at < now() - interval '${EVERY_HOURS} hours' returning key`,
      [KEY],
    );
    if (!claimed.length) return false;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
  await runUpkeep();
  return true;
}
