// What a saved place looks like in a list. No database here, so the browser can use it too.
import type { GoingSummary } from "./going";
import type { Media } from "./types";

export type SavedKind = "bars" | "food" | "active" | "trips" | "other";
export const SAVED_KINDS: { id: SavedKind; label: string }[] = [
  { id: "bars", label: "Bars and nights out" }, { id: "food", label: "Food" }, { id: "active", label: "Active" }, { id: "trips", label: "Day trips" }, { id: "other", label: "Other" },
];
export interface SavedPlace {
  activityId: string; title: string; address: string; media: Media; kind: SavedKind;
  /** The other city's name, when it isn't in the one being browsed. */
  city?: string;
  been: boolean;
  going: GoingSummary;
  /** Nights planned there, for your usual spots. */
  times?: number;
}
/** A place typed in by hand on the Life Board: just its name and address, no page of its own. */
export interface OwnSaved { itemId: string; title: string; address: string }
export interface SavedPlaces { usual: SavedPlace[]; places: SavedPlace[]; own: OwnSaved[] }
