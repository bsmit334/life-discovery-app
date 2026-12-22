// On/off switches for parts of the app that are built but not launched. Everything here starts
// OFF; an admin turns a switch on in Admin > Revenue. A missing table also means off.
import { db, listingsVersion, now } from "./db";
import { AppError, missingTable } from "./errors";

export const FLAGS = {
  featured_placements: "Featured placements (cards labelled Sponsored in Home, Explore and Reels)",
  hide_website_photos: "Hide photos that come from businesses' and venues' own websites (places and events)",
  business_pro: "Business Pro plan (paid tier on the business dashboard)",
  lively_picks: "Lively Picks (free cards Lively chooses, mixed into Home and Explore)",
  first_timer_offers: "First-timer offers (claim codes, billed per claim)",
  business_promote: "Promote page (businesses buy Sponsored spots, Pro and event boosts)",
  open_reels: "Let new accounts into Reels without a first check",
} as const;
export type FlagKey = keyof typeof FLAGS;

/** Read on most pages, so kept for 30 seconds. Flipping a switch here clears it right away. */
let kept: { at: number; v: number; flags: Record<FlagKey, boolean> } | null = null;

export async function allFlags(): Promise<Record<FlagKey, boolean>> {
  if (kept && kept.v === listingsVersion() && Date.now() - kept.at < 30_000) return { ...kept.flags };
  const v = listingsVersion();
  const out = Object.fromEntries(Object.keys(FLAGS).map((k) => [k, false])) as Record<FlagKey, boolean>;
  try {
    for (const r of await (await db()).query("select key, enabled from app_flags")) if (r.key in out) out[r.key as FlagKey] = !!r.enabled;
    kept = { at: Date.now(), v, flags: { ...out } };
  } catch (e) {
    if (!missingTable(e)) console.warn("flags: read failed", (e as Error).message);
  }
  return out;
}

export async function flagOn(key: FlagKey): Promise<boolean> {
  return (await allFlags())[key];
}

export async function setFlag(adminId: string, key: string, enabled: boolean) {
  const d = await db();
  const [u] = await d.query("select role from users where id = $1", [adminId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
  if (!(key in FLAGS)) throw new AppError(400, "Unknown switch.");
  await d.query(
    "insert into app_flags (key, enabled, updated_by, updated_at) values ($1,$2,$3,$4) on conflict (key) do update set enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
    [key, enabled, adminId, now()],
  );
  return allFlags();
}
