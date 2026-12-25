// An age range people can choose to share, and the small nudge it gives. Shared by the forms, so keep it free of
// server imports.
//
// The rules (DECISIONS.md 112): it's optional and off until someone picks one. It only ever lifts things, never
// lowers or hides any, and never touches jobs, courses or prices. What someone picks or does counts for more, and
// the nudge shrinks as Lively learns what they really like. Someone with no answer sees the normal order.
import type { Topic } from "./topics";

export const AGE_RANGES = [
  { v: "18-34", l: "18 to 34" },
  { v: "35-54", l: "35 to 54" },
  { v: "55+", l: "55 and over" },
] as const;
export type AgeRange = (typeof AGE_RANGES)[number]["v"];

/** null clears it. undefined means it wasn't a valid answer, so leave things as they are. */
export const cleanAgeRange = (v: unknown): AgeRange | null | undefined =>
  v === null || v === "" ? null : AGE_RANGES.find((r) => r.v === v)?.v;

/**
 * What tends to appeal a bit more at each age. A starting guess for people we know nothing about.
 * Read Dec 25, 2026: the American Time Use Survey 2025 (games most under 35, reading most at 65 and over), the 2022
 * Alberta Recreation Survey (indoor sports places under 35, water and nature from 35 to 54, walking from 55) and the
 * US arts survey 2022 (shows in bars and outdoors falling with age). Crafts, card games and gardening from 55 are
 * our own judgment, from Brenden's request. Making art is about as common at every age, so it isn't here.
 */
const LEANS: Record<AgeRange, Topic[]> = {
  "18-34": ["videogames", "livemusic", "climbing", "strength", "festivals"],
  "35-54": ["hiking", "water", "camping", "daytrips", "livemusic"],
  "55+": ["writing", "hiking", "games", "gardening", "textiles", "lawn", "history"],
};

/** The most it can add. Picking an interest adds 2, and saving one thing about a topic adds about 1. */
export const MAX_NUDGE = 0.4;

/** How much to lift something for this person. Never below zero. */
export function ageNudge(topics: Topic[], category: string | undefined, p: { ageRange?: AgeRange | null; learned: Record<string, number> }): number {
  if (!p.ageRange || category === "career" || category === "learning") return 0;
  const lean = topics.filter((t) => LEANS[p.ageRange!].includes(t));
  // They've shown they don't like it: their word wins.
  if (!lean.length || lean.some((t) => (p.learned[`topic:${t}`] ?? 0) < 0)) return 0;
  let known = 0;
  for (const [k, v] of Object.entries(p.learned)) if (k.startsWith("topic:") && v > 0) known += v;
  return MAX_NUDGE / (1 + known);
}
