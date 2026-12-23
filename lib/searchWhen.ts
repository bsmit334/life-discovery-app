// What someone means by "live music tonight" or "free things to do this weekend": the days they asked about,
// and the words worth looking for once the everyday phrasing is taken away.
import { addDays, weekendNights } from "./going";
import { keyTerms, searchTerms, withoutCity } from "./search";

export interface Asked { terms: string[]; from?: string; to?: string; /** They asked for things to do, so skills and jobs aren't an answer. */ todo?: true }

const DAYS: [RegExp, (today: string) => [string, string]][] = [
  [/\b(tonight|tonite|today|this (evening|afternoon|morning)|right now)\b/g, (t) => [t, t]],
  [/\btomorrow( night| evening)?\b/g, (t) => [addDays(t, 1), addDays(t, 1)]],
  [/\bnext weekend\b/g, (t) => { const after = weekendNights(addDays(weekendNights(t).at(-1)!, 1)); return [after[0], after.at(-1)!]; }],
  [/\b(this|the) weekend\b/g, (t) => { const w = weekendNights(t); return [w[0], w.at(-1)!]; }],
  [/\bthis week\b/g, (t) => [t, addDays(t, 6)]],
];
/** Ways of asking for something to do that name nothing in particular. */
const ANYTHING = /\b(things?|stuff|something|anything|places?) to (do|see|go)\b|\bwhat to do\b|\bwhat( i|')?s (happening|going on)\b/g;

/** `terms` is empty when they asked for anything at all ("things to do tonight"). */
export function askedFor(q: string, today: string, cityName: string): Asked {
  let text = q.toLowerCase().replace(/’/g, "'");
  let days: [string, string] | undefined;
  for (const [words, when] of DAYS) {
    const rest = text.replace(words, " ");
    if (rest !== text) { days ??= when(today); text = rest; }
  }
  const named = text.replace(ANYTHING, " ");
  const todo = named !== text;
  // "Things to do" on its own is a name people search for, so it stays unless there's a day or another word.
  if (days || searchTerms(named).length) text = named;
  // Only small words left ("what's on tonight") means anything that day.
  const terms = withoutCity(keyTerms(searchTerms(text)), cityName);
  const small = !!days && !searchTerms(text).some((t) => !SMALL.has(t));
  return { terms: small ? [] : terms, ...(days && { from: days[0], to: days[1] }), ...(todo && { todo }) };
}
const SMALL = new Set(["what", "s", "is", "on", "in", "for", "the", "a", "i", "can", "do", "to", "me", "my", "at", "out", "go", "going", "event", "london", "toronto"]);
