// Swiping through things to do: words, shapes and small rules shared by the server and the browser.

/** How many cards a stack has. It always ends: a new one comes tomorrow. */
export const STACK_SIZE = 10;

export type CardKind = "event" | "place" | "food" | "hobby" | "skill";
export const KIND_LABELS: Record<CardKind, string> = { event: "Event", place: "Place", food: "Food", hobby: "Hobby", skill: "Skill" };

export type Mix = "all" | "events" | "places" | "hobbies" | "food";
export const MIXES: { id: Mix; label: string; kinds: CardKind[] }[] = [
  { id: "all", label: "A mix", kinds: ["place", "event", "hobby", "food", "event", "skill", "place", "hobby", "event", "place"] },
  { id: "events", label: "Events", kinds: ["event"] },
  { id: "places", label: "Places", kinds: ["place"] },
  { id: "hobbies", label: "Hobbies and skills", kinds: ["hobby", "skill"] },
  { id: "food", label: "Food", kinds: ["food"] },
];
export const cleanMix = (v: unknown): Mix => MIXES.find((m) => m.id === v)?.id ?? "all";

export interface SwipeCard {
  /** "activity:<id>" or "event:<id>". */
  key: string;
  kind: CardKind;
  title: string;
  photo: string;
  /** Credit for a photo that came from the place's or event's own website. */
  credit?: { label: string; url: string };
  /** One line under the title: when, where, how much. */
  line: string;
  about: string;
  facts: { label: string; value: string }[];
  steps: string[];
  /** An official video about it, on YouTube. */
  video?: { yt: string; by: string; what: string; title: string };
  why?: string;
  href: string;
  category: string;
  tags: string[];
  /** Days it happens on, for events. */
  startsOn?: string;
  endsOn?: string;
  /** You could do it this week. */
  soon: boolean;
}

export interface TodayStack {
  mix: Mix;
  /** Cards still to answer, best first. */
  left: SwipeCard[];
  /** What was already answered today, oldest first. */
  answered: { card: SwipeCard; yes: boolean }[];
  /** False until supabase/043 has run: then this device remembers instead of the account. */
  kept: boolean;
}

export interface StackPerson { id: string; name: string; username?: string; avatarUrl?: string; me: boolean; done: boolean }
export interface StackMatch { card: SwipeCard; /** How many said yes, never who didn't. */ yes: number; names?: string[]; /** Where the plan is, once someone made one. */ planUrl?: string }
export interface StackView {
  id: string;
  title: string;
  owner: { name: string; username?: string; avatarUrl?: string };
  mine: boolean;
  joined: boolean;
  guest: boolean;
  /** Only for people in it. */
  code?: string;
  total: number;
  covers: string[];
  left: SwipeCard[];
  done: boolean;
  ended: boolean;
  people: StackPerson[];
  matches: StackMatch[];
}
export interface StackRow { id: string; title: string; photo?: string; people: number; done: boolean; finished: number; matches: number; ended: boolean }

/** What letting go of a card means: far enough, or a quick flick the same way. Distances in pixels, speed in pixels a millisecond. */
export function letGo(dx: number, speed: number, width: number): "yes" | "no" | null {
  const far = Math.min(140, width * 0.3);
  const way = Math.sign(dx);
  if (!way) return null;
  const flicked = Math.abs(dx) > 24 && speed * way > 0.5;
  // Moving back towards the middle means they changed their mind.
  if (speed * way < -0.3) return null;
  return Math.abs(dx) >= far || flicked ? (way > 0 ? "yes" : "no") : null;
}

/** "You and Sam both said yes", or a number when there are more of you. */
export function matchWords(m: Pick<StackMatch, "yes" | "names">, iSaidYes = true): string {
  if (m.names?.length === 1 && m.yes === 2 && iSaidYes) return `You and ${m.names[0]} both said yes`;
  return `${m.yes} of you said yes`;
}

/** The one to do this week: something with a date coming up first, then anything you could do on a normal evening. */
export function oneToDo<T extends Pick<SwipeCard, "startsOn" | "endsOn" | "soon">>(cards: T[], today: string, weekEnd: string): T | undefined {
  const dated = cards.filter((c) => c.startsOn && (c.endsOn ?? c.startsOn) >= today && c.startsOn <= weekEnd).sort((a, b) => a.startsOn!.localeCompare(b.startsOn!));
  return dated[0] ?? cards.find((c) => c.soon && !c.startsOn) ?? cards[0];
}
