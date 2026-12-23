// The background website check saves "gone" when an address no longer exists and "taken" when it now shows
// gambling or a "for sale" page. This reads those results so the links are left out everywhere.
import { db } from "./db";
import { rememberLost } from "./deadSites";

/** Real casinos, bingo halls and racetracks talk about gambling on their own sites, so theirs stay. */
export const REAL_GAMING = /casino|bingo|racetrack|raceway|race track|racing|slots|poker|gaming/i;

export async function readLostSites(): Promise<void> {
  const rows = await (await db()).query(
    `select s.status, a.title, a.website from site_photos s join activities a on a.id = s.activity_id
     where s.status in ('gone','taken') and a.website is not null and a.website <> ''`,
  ).catch(() => null);
  if (!rows) return; // keep what we knew
  const sites = (status: string) => rows.filter((r) => r.status === status && !(status === "taken" && REAL_GAMING.test(r.title as string))).map((r) => r.website as string);
  rememberLost(sites("gone"), sites("taken"));
}
