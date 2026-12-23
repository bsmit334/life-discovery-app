// A place someone typed in themselves: a friend's apartment, a bar we don't list, a cottage.
// Used by the Life Board, events, adding a place and watch parties. Kept free of server code so forms can use it.

export interface OwnPlace {
  name: string;
  address: string;
  /** Unit, apartment, suite or floor, as they'd write it: "4B", "Apt 12", "2nd floor". */
  unit: string;
  /** Set when they picked one of our listings instead of typing their own. */
  activityId?: string;
}

export const NO_PLACE: OwnPlace = { name: "", address: "", unit: "" };

const tidy = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** What's safe to keep from a form. Null when nothing was filled in. */
export function cleanPlace(v: unknown): OwnPlace | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const activityId = typeof p.activityId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(p.activityId) ? p.activityId : undefined;
  const out = { name: tidy(p.name, 120), address: tidy(p.address, 160), unit: tidy(p.unit, 40), ...(activityId ? { activityId } : {}) };
  return out.name || out.address ? out : null;
}

/** "4B" reads as "Unit 4B". "Apt 12", "2nd floor" and "Suite 300" are left as written. */
export function unitLabel(unit: string): string {
  const u = tidy(unit, 40);
  return !u ? "" : /^#?\d*[a-z]?-?\d*[a-z]?$/i.test(u) ? `Unit ${u.replace(/^#/, "")}` : u;
}

/** Street and unit on one line, the way night plans write it: "123 King St, Unit 4B". */
export const addressLine = (p: Pick<OwnPlace, "address" | "unit">): string => [tidy(p.address, 160), unitLabel(p.unit)].filter(Boolean).join(", ");

/** The whole place on one line, for a list or a calendar. */
export const placeLine = (p: OwnPlace): string => [p.name, addressLine(p)].filter(Boolean).join(", ");

/** Opens the spot in Google Maps. The unit is left out because it confuses the search. */
export function placeMap(p: OwnPlace, city = ""): string {
  const q = [p.address ? "" : p.name, p.address, /,/.test(p.address) ? "" : city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
