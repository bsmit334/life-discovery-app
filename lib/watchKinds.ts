// Games on TV and new movies, in words the server and the browser share. No database here.

export const LEAGUES = [
  { id: "big", label: "Big games" },
  { id: "NFL", label: "Bills and NFL" },
  { id: "Leafs", label: "Leafs" },
  { id: "Raptors", label: "Raptors" },
  { id: "World Juniors", label: "World Juniors" },
  { id: "Soccer", label: "Soccer" },
  { id: "all", label: "Everything" },
] as const;
export type LeagueId = (typeof LEAGUES)[number]["id"];

export interface Game {
  id: string;
  /** Eastern time. time is "" when the league hasn't set it. */
  date: string;
  time: string;
  title: string;
  league: string;
  /** What the start is called: "Kickoff", "Puck drop", "Tip-off". */
  start: string;
  /** Channels, or "" when we don't know. */
  on: string;
  big?: boolean;
  where?: string;
}
export interface Movie { id: string; title: string; date: string; kind: string }

export type WatchPlace = "other" | "home" | "bar" | "cinema";

/** "16:30" as "4:30 pm". */
export function at12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return time ? `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}` : "";
}
/** Minutes from midnight. */
export const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** "Kickoff 4:30 pm on Netflix", as much of it as we know. */
export function startLine(g: Pick<Game, "start" | "time" | "on">): string {
  return [g.time ? `${g.start} ${at12(g.time)}` : `${g.start} time not set yet`, g.on && `on ${g.on.replace(/, ([^,]+)$/, " or $1")}`].filter(Boolean).join(" ");
}

export const partyTitle = (what: string) => (/watch party/i.test(what) ? what : `${what.replace(/ \((World Juniors|Women's World Cup|NCAA basketball|basketball)\)$/, "")} watch party`);
export const movieTitle = (what: string) => (/movie night/i.test(what) ? what : `${what} movie night`);
/** A YouTube search, so there's always a trailer to find and never a dead link. */
export const trailerUrl = (title: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} official trailer`)}`;

/** "At Rec room, 55 Oak Ave." in the note: the party is somewhere they typed in, not at the host's home. */
export const saysWhere = (note: string): boolean => /(^|[.!?] )At \S/.test(note);
