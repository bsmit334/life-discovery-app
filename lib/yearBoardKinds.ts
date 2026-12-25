// The 2027 board: friends keep their goals and things to try on one page and cheer each other on.
// What the page and the server both need. Reading and saving is in lib/yearBoards.ts.
import { cityToday, daysUntil } from "./dates";

export const YEAR = 2027;
export const YEAR_PATH = `/${YEAR}`;
export const yearBoardPath = (id: string) => `${YEAR_PATH}/${id}`;
/** ref says whose link it was, so a new member counts as their invite. */
export const yearJoinPath = (token: string, ref?: string) => `${YEAR_PATH}/join/${token}${ref ? `?ref=${ref}` : ""}`;

export const MAX_PEOPLE = 30;
export const MAX_GOALS = 60; // each person's own, on one board
export const MAX_TOGETHER = 60;
export const MAX_YEAR_BOARDS = 10;
export const MAX_TITLE = 100;
export const MAX_NAME = 40;
export const DEFAULT_NAME = `${YEAR} with friends`;

/** What a cheer can say. Set phrases, so there's nothing to check or report. */
export const CHEERS = { go: "You've got this", proud: "So proud of you", in: "I'm in", fire: "Let's go" } as const;
export type Cheer = keyof typeof CHEERS;
export const isCheer = (v: unknown): v is Cheer => typeof v === "string" && Object.hasOwn(CHEERS, v);
/** What each kind of goal offers. The first is what one tap sends. */
export const cheersFor = (g: { together: boolean; doneOn?: string }): Cheer[] => (g.together ? ["in"] : g.doneOn ? ["proud", "fire"] : ["go", "fire"]);

export interface YearPerson { id: string; name: string; username: string; avatarUrl?: string }
export interface YearGoal {
  id: string;
  /** Whose it is. For something to do together, who added it. */
  userId: string;
  together: boolean;
  title: string;
  /** "Read 12 books": the 12. Without one it's just done or not. */
  target?: number;
  count: number;
  doneOn?: string;
  /** The Lively listing it came from. */
  activity?: { id: string; title: string };
  cheers: { userId: string; word: Cheer }[];
}
export interface YearBoard {
  id: string;
  name: string;
  ownerId: string;
  people: YearPerson[];
  /** Asked, not answered yet. Usernames too, so the invite list leaves them out. */
  waiting: YearPerson[];
  goals: YearGoal[];
  /** Null when the link is off. */
  link: string | null;
}
export interface YearCard { id: string; name: string; people: YearPerson[]; done: number; total: number; mine: number }
export interface YearInvite { id: string; name: string; from: string; people: YearPerson[] }
export interface MyYear { available: boolean; boards: YearCard[]; invites: YearInvite[] }
export interface NewGoal { title: string; target?: number; activityId?: string }
export interface YearPick { title: string; activityId: string; image?: string; saved: boolean }

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
export const listNames = (n: string[]) => (n.length < 2 ? n.join("") : n.length > 3 ? `${n.slice(0, 2).join(", ")} and ${n.length - 2} more` : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

/** "Read 12 books" is a number to reach. Years, times, distances ("run 10 km") and small ordinals aren't. */
export function targetIn(title: string): number | undefined {
  const m = title.match(/(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{1,5})\s+(?!(?:k|km|kms|kilometres?|kilometers?|miles?|mi|m|lbs?|pounds?|kg|kilos?|am|pm|a\.m|p\.m|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|percent|every|each|and|or|in|on|with|of)\b)(?:new |different |more )?[a-z-]{3,}/i);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ""));
  return n >= 2 && n <= 500 ? n : undefined;
}

/** How the year is going, in words. */
export function yearLine(done: number, total: number, today = cityToday()): string {
  const left = daysUntil(`${YEAR}-01-01`, new Date(`${today}T17:00:00Z`));
  if (left > 0) return `${left === 1 ? "Starts tomorrow" : `Starts in ${left} days`}${total ? `. ${total} ${total === 1 ? "thing" : "things"} on it so far` : ""}`;
  return total ? `${done} of ${total} done` : "Nothing on it yet";
}

/** Ways to start, for someone looking at an empty list. */
export const GOAL_IDEAS: NewGoal[] = [
  { title: "Read 12 books", target: 12 },
  { title: "Run a 5K" },
  { title: "Try 10 new restaurants", target: 10 },
  { title: "Cook 20 new recipes", target: 20 },
  { title: "Take a trip somewhere new" },
  { title: "Learn to skate" },
  { title: "See 5 live shows", target: 5 },
  { title: "Save for something big" },
  { title: "Do something that scares me" },
];
export const TOGETHER_IDEAS: NewGoal[] = [
  { title: "Rent a cottage for a weekend" },
  { title: "Host a potluck" },
  { title: "Go to a concert" },
  { title: "Do a big hike" },
  { title: "Take a class together" },
];
