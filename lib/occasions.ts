// Big days and get-togethers people plan for: what they're called, when they fall, and what a plan for one looks like.
// Also reads a typed wish ("birthday dinner for 8, she loves sushi, under $50"). No database: the browser uses it too.
import type { StopKind } from "./nightKinds";
import { readRange } from "./ownRange";
import { searchTerms } from "./search";

/** How long before a big day it starts coming up on Home. */
export const LEAD_DAYS = 31;

export const WHO = [["two", "Just the two of us"], ["friends", "Friends"], ["family", "Family"]] as const;
export type Who = (typeof WHO)[number][0];
export const MOODS = [["easy", "Easygoing"], ["lively", "Lively"], ["special", "Something special"], ["active", "Active"]] as const;
export type Mood = (typeof MOODS)[number][0];

export interface Occasion {
  id: string;
  name: string;
  /** Unsplash photo. Each was looked at on a contact sheet, Dec 23, 2026. */
  photo: string;
  /** The question on Home. */
  ask: string;
  line: string;
  /** The day it falls on in a year. Left out for things that happen any time. */
  on?: (year: number) => string | undefined;
  /** Days around it that count as part of it: [before, after]. */
  span?: [number, number];
  stops: StopKind[];
  who?: Who;
  /** What people type for it. */
  words: RegExp;
  /** Events with this in the name belong to it, even a week or two away. */
  events?: RegExp;
  tips: string[];
  /** Recipes that suit having people over. */
  cook?: string[];
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const shift = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** The nth weekday of a month: nth(2027, 2, 1, 3) is the third Monday of February 2027. */
const nth = (y: number, m: number, weekday: number, n: number) => iso(y, m, 1 + ((weekday - new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 7) % 7) + (n - 1) * 7);
/** Easter Sunday (Gregorian calendar). */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const s = h + l - 7 * m + 114;
  return iso(y, Math.floor(s / 31), (s % 31) + 1);
}
/** Days nobody can work out from a rule. Add the next one once it's announced; until then the day doesn't come up. */
const SUPER_BOWL: Record<number, string> = { 2027: "2027-02-14" }; // nfl.com
const LUNAR: Record<number, string> = { 2027: "2027-02-06" };

export const OCCASIONS: Occasion[] = [
  { id: "new-years-eve", name: "New Year's Eve", photo: "1560986752-2e31d9507413", ask: "Who are you counting down with?", line: "Fireworks, parties, a dinner, or a quiet one with a few people.", on: (y) => iso(y, 12, 31), stops: ["food", "activity", "drinks", "dance"], words: /\bnew ?year'?s?( eve)?\b|\bnye\b/i, events: /new year'?s? ?(eve|at noon)|\bnye\b/i,
    tips: ["Book dinner now. Many places take reservations only, and some close early.", "Sort out the ride home before you go."], cook: ["dumplings", "pizza-night"] },
  { id: "lunar-new-year", name: "Lunar New Year", photo: "1541379889336-70f26e4c4617", ask: "Where are you celebrating?", line: "Dinner with a big table, lanterns and fireworks.", on: (y) => LUNAR[y], span: [1, 8], stops: ["food", "activity", "sweet"], words: /\b(lunar|chinese) new year\b|\btet\b/i, events: /lunar new year|spring festival/i,
    tips: ["Big round tables go first. Call ahead if you're more than six."], cook: ["dumplings"] },
  { id: "super-bowl", name: "Super Bowl", photo: "1772724317465-1b229eab9c07", ask: "Where are you watching?", line: "Your couch, a friend's couch, or a bar with the sound on.", on: (y) => SUPER_BOWL[y], stops: ["drinks", "food"], who: "friends", words: /\bsuper ?bowl\b/i, events: /super ?bowl/i,
    tips: ["Bars fill up early, so call to ask if they're showing it with sound and taking tables.", "Order wings and pizza well before kickoff. Everyone else is ordering too."], cook: ["birria-tacos", "crispy-chicken-sandwich", "smash-burgers", "pizza-night"] },
  { id: "valentines-day", name: "Valentine's Day", photo: "1543932927-a9def13a0e7c", ask: "Dinner out, or something new together?", line: "Dinner for two, something new together, or a night with friends.", on: (y) => iso(y, 2, 14), span: [2, 0], stops: ["food", "activity", "sweet"], who: "two", words: /\b(valentine'?s?|galentine'?s?)( day)?\b/i, events: /valentine|galentine/i,
    tips: ["Tables for two go first. The day before or after is easier to book.", "Many restaurants only serve a set menu that night, so check the price when you book."], cook: ["pad-thai", "butter-chicken"] },
  { id: "family-day", name: "Family Day", photo: "1707125052614-2b9a178768a5", ask: "What are you all doing?", line: "Skating, a game, or somewhere warm with the whole crew.", on: (y) => nth(y, 2, 1, 3), span: [2, 0], stops: ["activity", "food", "sweet"], who: "family", words: /\bfamily day\b/i, events: /family day/i,
    tips: ["It's a public holiday, so check what's open before you go."] },
  { id: "st-patricks-day", name: "St. Patrick's Day", photo: "1519009620163-043a4492d8b8", ask: "Where's your crew going?", line: "A pub, live music, and something green.", on: (y) => iso(y, 3, 17), stops: ["food", "drinks", "dance"], who: "friends", words: /\b(st\.?|saint) (patrick|patty|paddy)'?s?( day)?\b/i, events: /st\.? patrick|st\.? paddy/i,
    tips: ["Pubs often have a line or a cover that day. Go early.", "Sort out the ride home before you go."] },
  { id: "easter", name: "Easter weekend", photo: "1775474535127-655dd8208cf3", ask: "Any plans for the long weekend?", line: "Brunch, a big family meal, or a day out.", on: easter, span: [2, 1], stops: ["food", "activity", "sweet"], who: "family", words: /\beaster\b/i, events: /easter/i,
    tips: ["Good Friday is a public holiday and many places close on Easter Sunday, so call ahead."] },
  { id: "mothers-day", name: "Mother's Day", photo: "1664192578366-523c01b7ce43", ask: "What are you planning for her?", line: "Brunch, flowers, or something she's been meaning to try.", on: (y) => nth(y, 5, 0, 2), stops: ["food", "activity", "sweet"], who: "family", words: /\bmother'?s'? day\b/i, events: /mother'?s day/i,
    tips: ["It's a very busy day for brunch. Book two or three weeks ahead."] },
  { id: "victoria-day", name: "Victoria Day weekend", photo: "1758272960336-e304478e50de", ask: "Any plans for the long weekend?", line: "The first long weekend that feels like summer.", on: (y) => { const d = new Date(Date.UTC(y, 4, 24)).getUTCDay(); return iso(y, 5, 24 - ((d + 6) % 7)); }, span: [3, 0], stops: ["activity", "food", "drinks"], who: "friends", words: /\bvictoria day\b|\bmay (two|2)[- ]?four\b|\bmay long\b/i, events: /victoria day/i,
    tips: ["Campsites and patios go early that weekend."] },
  { id: "fathers-day", name: "Father's Day", photo: "1547573854-74d2a71d0826", ask: "What are you planning for him?", line: "A good meal, a game, or an afternoon doing his favourite thing.", on: (y) => nth(y, 6, 0, 3), stops: ["food", "activity", "drinks"], who: "family", words: /\bfather'?s'? day\b/i, events: /father'?s day/i,
    tips: ["Book lunch or dinner a week or two ahead."] },
  { id: "canada-day", name: "Canada Day", photo: "1560653510-4e50f8a2bf58", ask: "Where are you watching the fireworks?", line: "Fireworks, a patio, and people you like.", on: (y) => iso(y, 7, 1), stops: ["activity", "food", "drinks"], who: "friends", words: /\bcanada day\b/i, events: /canada day/i,
    tips: ["It's a public holiday, so check what's open before you go."] },
  { id: "thanksgiving", name: "Thanksgiving", photo: "1601118964938-228a89955311", ask: "Who's at your table?", line: "Host it, go out for it, or do a Friendsgiving.", on: (y) => nth(y, 10, 1, 2), span: [2, 0], stops: ["food", "activity", "sweet"], who: "family", words: /\b(thanks|friends)giving\b/i, events: /thanksgiving/i,
    tips: ["Going out? Fewer places open on the Monday, so book the Saturday or Sunday."] },
  { id: "halloween", name: "Halloween", photo: "1509558567730-6c838437b06b", ask: "What's the plan, and what's the costume?", line: "Parties, haunted houses, or a scary movie with friends.", on: (y) => iso(y, 10, 31), span: [2, 0], stops: ["activity", "drinks", "dance"], who: "friends", words: /\bhallowe'?en\b/i, events: /halloween|haunted/i,
    tips: ["Parties usually land on the weekend before, so check the date."] },
  { id: "christmas", name: "Christmas", photo: "1766688350317-a74650b69e0e", ask: "What's the plan for the holidays?", line: "Lights, skating, and a meal with your people.", on: (y) => iso(y, 12, 25), span: [2, 1], stops: ["activity", "food", "sweet"], who: "family", words: /\b(christmas|xmas|holiday (party|dinner))\b/i, events: /christmas|santa|holiday lights/i,
    tips: ["Most places close on December 25 and many close early on the 24th. Call before you go."], cook: ["dumplings", "no-knead-bread"] },

  { id: "birthday", name: "Birthday", photo: "1577998474517-7eeeed4e448a", ask: "Whose birthday is it?", line: "A dinner, a party, or one thing they've always wanted to do.", stops: ["food", "activity", "drinks", "sweet"], words: /\b(birthday|bday|b-day|turning \d+)\b/i,
    tips: ["More than eight people? Call the restaurant, because big tables usually can't be booked online.", "Ask if you can bring your own cake. Some places charge for it."] },
  { id: "date", name: "A date", photo: "1772479020020-9bd8d2f577d0", ask: "What would they like?", line: "A first date, date night, or an anniversary.", stops: ["food", "activity", "sweet"], who: "two", words: /\b(date( night| idea)?s?|anniversary|romantic|girlfriend|boyfriend|wife|husband|partner)\b/i,
    tips: ["Doing something together makes it easier to talk than sitting through a movie."] },
  { id: "night-out", name: "A night out", photo: "1699730148440-22fc68a96752", ask: "Who's coming?", line: "Food, something to do, and somewhere to end up.", stops: ["food", "activity", "drinks", "dance"], who: "friends", words: /\b(night out|going out|girls'? night|guys'? night|boys'? night|bar hop|pub crawl|party|drinks|clubbing)\b/i,
    tips: ["Sort out the ride home before you go."] },
  { id: "restaurant", name: "Find a restaurant", photo: "1517248135467-4c7edcad34c4", ask: "What are you in the mood for?", line: "Say what you like and where, and put two or three to a vote.", stops: ["food", "drinks", "sweet"], words: /\b(restaurants?|dinner|lunch|brunch|breakfast|supper|eat|food|reservation|table for)\b/i,
    tips: ["We don't have menus or live tables. Call or check their site before you go."] },
  { id: "celebration", name: "Something to celebrate", photo: "1770135005669-0094609c733e", ask: "What's the good news?", line: "A graduation, a new job, a farewell, or a reunion.", stops: ["food", "drinks", "activity"], words: /\b(celebrat\w*|graduat\w*|grad|promotion|new job|farewell|going away|reunion|engage(d|ment)|bachelor(ette)?|baby shower)\b/i,
    tips: ["More than eight people? Call the restaurant, because big tables usually can't be booked online."] },
  { id: "day-out", name: "Something to do", photo: "1758272960336-e304478e50de", ask: "Who are you taking?", line: "Family in town, a free Saturday, or you're just bored.", stops: ["activity", "food", "sweet"], words: /\b(something to do|things to do|visit(ing|ors?)?|in town|day out|bored|hang ?out)\b/i,
    tips: ["Check hours before you go."] },
];

export const occasionById = (id: unknown): Occasion | undefined => OCCASIONS.find((o) => o.id === id);
export const ANY_TIME = OCCASIONS.filter((o) => !o.on);

export interface Coming { id: string; date: string; days: number }
const between = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
/** The next time a big day comes round, from today on. */
export function nextDate(o: Occasion, today: string): string | undefined {
  const y = Number(today.slice(0, 4));
  return [o.on?.(y), o.on?.(y + 1)].find((d): d is string => !!d && d >= today);
}
/** Big days ahead, soonest first. */
export function comingUp(today: string, within = 366): Coming[] {
  return OCCASIONS.flatMap((o) => { const date = nextDate(o, today); return date ? [{ id: o.id, date, days: between(today, date) }] : []; })
    .filter((c) => c.days <= within).sort((a, b) => a.days - b.days);
}
/** The days that count as part of it. */
export const spanOf = (o: Occasion, date: string): [string, string] => [shift(date, -(o.span?.[0] ?? 0)), shift(date, o.span?.[1] ?? 0)];
export const inDays = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

// ---------- the details ----------

export interface Details {
  who?: Who;
  size?: number;
  /** Dollars each, "0-50". */
  budget?: string;
  /** What they like, in the person's own words. */
  likes: string[];
  near?: string;
  mood?: Mood;
  /** Children are coming, so no bars or late nights. */
  kids?: true;
  dry?: true;
  date?: string;
}
export const MAX_LIKES = 6;
const tidy = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function readDetails(u: URLSearchParams): Details {
  const pick = <T extends string>(list: readonly (readonly [T, string])[], v: string | null) => list.find(([id]) => id === v)?.[0];
  const size = Number(u.get("size"));
  const likes = [...new Set((u.get("likes") ?? "").split(",").map((x) => tidy(x, 40).toLowerCase()).filter(Boolean))].slice(0, MAX_LIKES);
  return {
    likes, who: pick(WHO, u.get("who")), mood: pick(MOODS, u.get("mood")),
    size: Number.isInteger(size) && size > 0 && size <= 200 ? size : undefined,
    budget: readRange(u.get("budget")) ? u.get("budget")! : undefined,
    near: tidy(u.get("near") ?? "", 60) || undefined,
    date: isDay(u.get("date")) ? u.get("date")! : undefined,
    ...(u.get("kids") === "1" && { kids: true as const }), ...(u.get("dry") === "1" && { dry: true as const }),
  };
}
export function detailsQuery(d: Partial<Details>): string {
  const u = new URLSearchParams();
  for (const k of ["who", "size", "budget", "near", "mood", "date"] as const) if (d[k]) u.set(k, String(d[k]));
  if (d.likes?.length) u.set("likes", d.likes.join(","));
  if (d.kids) u.set("kids", "1");
  if (d.dry) u.set("dry", "1");
  return u.toString();
}
export const occasionHref = (id: string, d: Partial<Details> = {}) => { const q = detailsQuery(d); return `/occasions/${id}${q ? `?${q}` : ""}`; };

// ---------- reading what someone typed ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
/** Words that say nothing about what somebody likes. */
const NOISE = new Set(("a an the and or for with to of in on at my our we i im me us you it is are be she he they her him his them their love like enjoy really want wanting need looking look find something somewhere place spot thing idea plan planning help please good great best nice fun cool new some any " +
  "go going do doing get have having take taking make people person friend buddy roommate coworker group family mom mum dad parent brother sister sibling grandma grandpa kid daughter son toddler girlfriend boyfriend wife husband partner two couple who that this next weekend week day night evening afternoon morning tonight tomorrow today " +
  "big small day out up near around each per under about max budget dollar buck less than s t re ll ve what where when how can could would should turning year old who's date dinner lunch supper food eat restaurant table party event special fancy quiet chill cozy lively active sporty casual easygoing " +
  "london toronto ontario also maybe not no drinks bar everyone everybody all from by into fan favourite favorite big").split(" "));

export interface Asked { id: string; details: Details }
/** "Birthday dinner for 8 near Wortley, she loves sushi, under $50" as an occasion and its details. */
export function readAsk(q: string, today: string): Asked {
  let text = ` ${q.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().slice(0, 200)} `;
  const details: Details = { likes: [] };
  /** Finds something, and takes it out of the text so it isn't also read as a taste. */
  const take = (re: RegExp) => { const m = re.exec(text); if (m) text = `${text.slice(0, m.index)} , ${text.slice(m.index + m[0].length)}`; return m; };

  // The most specific name wins: "Valentine's dinner with my girlfriend" is Valentine's Day, not a restaurant or a date.
  const found = OCCASIONS.find((o) => o.on && o.words.test(text)) ?? ANY_TIME.find((o) => o.words.test(text));
  if (/\b(kids?|children|toddler|my (son|daughter)|\d+[- ]year[- ]old)\b/i.test(text)) { details.kids = true; details.who = "family"; }
  else if (/\b(mom|mum|dad|parents?|family|grand(ma|pa|parents)|sister|brother)\b/i.test(text) && found?.id !== "family-day") details.who = "family";
  else if (/\b(girlfriend|boyfriend|wife|husband|partner|for two|two of us|anniversary)\b/i.test(text)) details.who = "two";
  else if (/\b(friends?|buddies|roommates?|coworkers?|the (girls|guys|boys))\b/i.test(text)) details.who = "friends";
  if (/\b(no (bars?|alcohol|drinking)|sober|(don'?t|doesn'?t|not) drink(ing)?)\b/i.test(text)) details.dry = true;
  if (/\b(quiet|chill|cozy|easygoing|relax\w*|low[- ]key)\b/i.test(text)) details.mood = "easy";
  else if (/\b(fancy|special|upscale|classy)\b/i.test(text)) details.mood = "special";
  else if (/\b(active|sporty|athletic)\b/i.test(text)) details.mood = "active";
  else if (/\b(lively|loud|dancing|wild)\b/i.test(text)) details.mood = "lively";

  const money = take(/(?:\b(?:under|up to|max|about|around|less than|budget(?: of| is)?)\s*)?(?:\$\s?(\d{1,4})(?:\s?(?:-|to)\s?\$?(\d{1,4}))?|\b(\d{1,4})\s?(?:dollars|bucks))(?:\s*(?:each|per person|a person|pp|max))?/i);
  if (money) details.budget = money[2] ? `${Math.min(+money[1], +money[2])}-${Math.max(+money[1], +money[2])}` : `0-${money[1] ?? money[3]}`;
  take(/\bturning \d{1,3}\b|\b\d{1,3}(st|nd|rd|th) (?=birthday|bday)/i);
  const date = take(new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"));
  if (date) {
    const m = MONTHS.indexOf(date[1].toLowerCase()) + 1, d = Number(date[2]), y = Number(today.slice(0, 4));
    const real = (v: string) => isDay(v) && new Date(`${v}T12:00:00Z`).getUTCDate() === d;
    details.date = [iso(y, m, d), iso(y + 1, m, d)].find((v) => real(v) && v >= today);
  } else if (take(/\b(tonight|today)\b/i)) details.date = today;
  else if (take(/\btomorrow\b/i)) details.date = shift(today, 1);
  else {
    const now = new Date(`${today}T12:00:00Z`).getUTCDay();
    const w = take(new RegExp(`\\b(?:(?:this|on|next) )?(${WEEKDAYS.join("|")})(?:day|sday|nesday|rsday|urday)?s?\\b(?! hortons)`, "i"));
    if (w) details.date = shift(today, (WEEKDAYS.indexOf(w[1].toLowerCase()) - now + 7) % 7);
    else if (take(/\b(this|the) weekend\b/i)) details.date = now === 0 ? today : shift(today, 6 - now);
  }
  const size = take(/\b(?:for|of|about|with) (\d{1,3})(?: (?:people|friends|of us|guys|girls|guests))?\b|\b(\d{1,3}) (?:people|friends|of us|guys|girls|guests)\b/i);
  if (size) { const n = Number(size[1] ?? size[2]); if (n > 0 && n <= 200) details.size = n; if (n === 2 && !details.who) details.who = "two"; }
  const near = take(/\b(?:near|close to|around) (?:the )?([a-z][a-z' .-]*?)(?= (?:for|with|under|on|who|and|she|he|they|we|that)\b|\s*[,.;!?]|\s*$)/i);
  if (near) details.near = tidy(near[1], 60);
  else if (take(/\bdowntown\b/i)) details.near = "downtown";

  // Whatever is left is what they like: whole phrases after "loves" or "into", then single words.
  for (const o of OCCASIONS) if (o === found) text = text.replace(o.words, " , ");
  text = text.replace(/\b[A-Z][a-z]+'s\b/g, " , "); // someone's name isn't a taste
  const likes: string[] = [];
  for (const part of text.split(/[,.;!?&]|\band\b|\bor\b|\bwho\b|\bbut\b/i)) {
    if (/\b(hates?|doesn'?t like|don'?t like|not|no|without|allergic)\b/i.test(part)) continue;
    const words = part.toLowerCase().replace(/\b(loves?|likes?|into|enjoys?|fans? of|obsessed with|wants?|craving)\b/g, " ").split(/[^a-z0-9'é-]+/)
      .filter((w) => w.length > 2 && !/^\d+$/.test(w) && !NOISE.has(w) && !searchTerms(w).every((t) => NOISE.has(t)));
    if (words.length) likes.push(words.slice(0, 3).join(" "));
  }
  details.likes = [...new Set(likes)].slice(0, MAX_LIKES);
  return { id: found?.id ?? (details.who === "two" ? "date" : "day-out"), details };
}

/** Which kinds of stops a plan has, once we know who's coming. */
export function stopsFor(o: Occasion, d: Details): StopKind[] {
  let s = [...o.stops];
  const add = (k: StopKind) => { if (!s.includes(k)) s.push(k); };
  // A family day or a dinner for two doesn't end at a club. Friends usually want something to do as well.
  if (d.who === "family" || d.who === "two") { s = s.filter((k) => k !== "dance"); add("sweet"); }
  if (d.who === "friends") { add("activity"); add("drinks"); }
  if (d.mood === "active") s = ["activity", ...s.filter((k) => k !== "activity")];
  if (d.mood === "lively") { add("activity"); add("drinks"); add("dance"); }
  if (d.mood === "easy") s = s.filter((k) => k !== "dance");
  if (d.kids || d.dry) { s = s.filter((k) => k !== "drinks" && k !== "dance"); add("sweet"); }
  return s;
}
