// The words and shapes of asking someone out, shared by the server and the browser. No database here.
import type { AskState } from "./dateAskStore";
import type { SpotIdea } from "./nightKinds";
import type { Media } from "./types";

export const MAX_IDEAS = 4;
export const MAX_DAYS_OFFERED = 5;
export const NOTE_MAX = 280;

/** A place or event to pick for a date. `day` is set when it only happens once. */
export type DateSpot = SpotIdea & { day?: string };

/** One idea on the invite, with the days it could happen. */
export interface DateIdea {
  id: number; kind: "place" | "event" | "own"; title: string; sub: string; href?: string; media?: Media; address?: string; timeText: string; days: string[];
}
export interface DateAsk {
  planId: string;
  host: { name: string; username: string };
  toName: string; note: string; timeText: string;
  ideas: DateIdea[];
  /** The days offered. An event that happens once brings its own. */
  days: string[];
  status: AskState;
  /** Who's looking: the person who sent it, the person who answered, or somebody else with the link. */
  viewer: "host" | "answered" | "open" | "closed";
  /** What was picked. Only for the two of them. */
  picked?: { name: string; idea: DateIdea; day: string; username?: string };
  /** Every day it could have been has gone by. */
  past: boolean;
}
