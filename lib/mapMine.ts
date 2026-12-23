// The map's own layer: only your saved places, or only places with someone going on a night.
export type Mine = "" | "saved" | "tonight" | "weekend" | `${number}-${number}-${number}`;
export const isDay = (v: unknown): v is `${number}-${number}-${number}` => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const cleanMine = (v: unknown): Mine => (v === "saved" || v === "tonight" || v === "weekend" || isDay(v) ? v : "");
