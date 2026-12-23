// What a listing says it costs, kept in step with its own description. Listings from map data hold the
// kind of place in the price line ("Park"), and the import gave every one of them the same price level,
// so parks and libraries counted as paid and conservation areas (which charge at the gate) as free.
import type { Activity } from "./types";

type Priced = Pick<Activity, "costText" | "costTier">;

/** Kinds of place that are free to walk into. */
const FREE_TYPES = new Set(["Park", "Library", "Dog park", "Beach", "Trail", "Hiking trail", "Tennis courts", "Skatepark", "Disc golf", "Food bank", "Employment centre", "Newcomer centre", "Blood donation centre"]);
/** Kinds the import called free, though they charge admission or dues. */
const PAID_TYPES = new Set(["Conservation area", "Choir"]);

const BY_ID: Record<string, Priced> = {
  "mst_sifton-bog-esa": { costText: "Free", costTier: 0 },
  "mst_kains-woods-esa": { costText: "Free", costTier: 0 },
  "mst_doidge-park": { costText: "Free", costTier: 0 },
  "mst_dundas-place": { costText: "Free to walk", costTier: 0 },
  // Ontario Parks sells day-use permits; whether Komoka needs one couldn't be confirmed on Dec 23, 2026.
  ldn_komoka: { costText: "Check day-use fees", costTier: 1 },
  ldn_springwater: { costText: "Low cost", costTier: 1 },
  act_037: { costText: "Cost of a coffee", costTier: 1 },
  "tor_trip-wonderland": { costText: "Day ticket (buy online)", costTier: 3 },
};

export function refineCost(a: Activity): Activity {
  const fixed = BY_ID[a.id];
  if (fixed) return { ...a, ...fixed, summary: a.summary.replace(" Free day use.", "") };
  if (FREE_TYPES.has(a.costText) && a.costTier !== 0) return { ...a, costTier: 0 };
  if (PAID_TYPES.has(a.costText) && a.costTier === 0) return { ...a, costTier: 1 };
  return a;
}

/** Free for real: not "~$3", "any gym", "Usually free" or "Startup: $0–100", which also sit at the lowest price level. */
export function isFree(a: Priced): boolean {
  return a.costTier === 0 && (FREE_TYPES.has(a.costText) || /\bfree\b/i.test(a.costText) && !/\$[1-9]|\$\d+[–-]|\b(or|often|usually) free/i.test(a.costText));
}

/** "Free to visit" beside a price line that only names the kind of place. */
export const freeNote = (a: Priced): string | undefined => (a.costTier === 0 && FREE_TYPES.has(a.costText) ? "Free to visit" : undefined);
