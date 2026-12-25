// Says what's in a plan, recipe or list in plain lines, so a change can be shown as before and after. Everything the
// helper can change has to appear here: tests/helper.test.ts checks that nothing can change without a line saying so.
import { DAY_NAMES, SET_TYPES, saySecs, type WorkoutPlan } from "../workoutKinds";
import { AISLES, type Cookbook } from "../cookbookKinds";
import { sayValue, type Collection } from "../collectionKinds";
import type { ListPiece, NotePiece, Tracker } from "../boardPieces";
import type { OwnProgram, Recipe } from "../ownKinds";
import type { Line } from "./kinds";

export interface Things {
  workout: WorkoutPlan; cookbook: Cookbook; collection: Collection; list: ListPiece; note: NotePiece; tracker: Tracker;
  recipe: Recipe & { title: string }; program: OwnProgram & { title: string };
}
export type ThingKind = keyof Things;
type Row = [label: string, value: string];
const INGREDIENT = "Ingredient";
const yes = (b: boolean) => (b ? "Yes" : "No");
const some = (...xs: (string | 0 | false | null | undefined)[]) => xs.filter(Boolean).join(", ");

const OUT: { [K in ThingKind]: (t: Things[K]) => Row[] } = {
  workout: (p) => {
    const name = new Map(p.workouts.map((w) => [w.id, w.name]));
    return [
      ["Name", p.title], ["About", p.about], ["How it runs", p.by === "days" ? "On set days" : "In order, whenever you train"],
      ...p.days.map((d, k): Row => [DAY_NAMES[k], d.map((id) => name.get(id)).join(", ")]),
      ["Weeks", p.weeks ? String(p.weeks) : ""], ["Starts", p.start ?? ""], ["Easy week", p.easy ? `Every ${p.easy} weeks` : ""], ["Weights in", p.unit], ["Distances in", p.far],
      ...p.workouts.flatMap((w): Row[] => [
        [w.name, w.moves.length ? `${w.moves.length} ${w.moves.length === 1 ? "move" : "moves"}` : "Empty"], [`${w.name}, note`, w.note], [`${w.name}, colour`, w.color ?? ""],
        ...w.moves.map((m): Row => {
          const sets = m.sets.map((s) => some(s.type !== "normal" && SET_TYPES[s.type], s.reps && `${s.reps} reps`, s.weight !== null && `${s.weight} ${p.unit}`, s.secs !== null && saySecs(s.secs), s.dist !== null && `${s.dist} ${p.far}`) || "a set");
          const runs = sets.reduce<[string, number][]>((a, s) => { const l = a[a.length - 1]; if (l && l[0] === s) l[1] += 1; else a.push([s, 1]); return a; }, []);
          return [`${w.name}: ${m.name}`, some(runs.map(([s, n]) => `${n} x ${s}`).join(" then ") || "No sets", m.rest && `rest ${saySecs(m.rest)}`, m.step && `goes up ${m.step} ${p.unit}`, m.track !== "weight" && `tracked by ${m.track}`, m.link && "straight into the next one", m.note && `"${m.note}"`)];
        }),
      ]),
    ];
  },
  cookbook: (c) => {
    const ch = new Map(c.chapters.map((x) => [x.id, x.name])), en = new Map(c.entries.map((x) => [x.id, x.title]));
    return [
      ["Name", c.title], ["About", c.about], ["Shown as", c.view === "list" ? "A list" : "Cards"], ...c.chapters.map((x): Row => ["Chapter", x.name]),
      ...c.entries.map((e): Row => [e.title, some(e.chapter ? `in ${ch.get(e.chapter)}` : "no chapter", e.facts, e.stars && `${e.stars} of 5`, e.fave && "a favourite", e.tags.length > 0 && `tagged ${e.tags.join(" and ")}`, e.made.length > 0 && `made on ${e.made.join(" and ")}`, e.link, e.note && `"${e.note}"`)]),
      ...c.meals.map((m): Row => [`Meal on ${m.day}`, m.entry ? en.get(m.entry) ?? "" : m.text]),
      ...c.shop.map((s): Row => [`Shopping: ${s.text}`, some(AISLES[s.aisle], s.done && "got it")]),
    ];
  },
  collection: (c) => {
    const st = new Map(c.statuses.map((x) => [x.id, x.name]));
    return [
      ["Name", c.title], ["About", c.about], ["Shown as", `${c.view}, ${c.sort}`], ["Stars", yes(c.stars)], ...c.statuses.map((x): Row => ["Status", x.name]),
      ...c.fields.map((f): Row => [`Detail: ${f.name}`, some(f.type, f.options.join(" or "))]),
      ...c.items.map((t): Row => [t.title, some(t.status && st.get(t.status), t.stars && `${t.stars} of 5`, ...c.fields.map((f) => { const v = sayValue(f, t.values[f.id]); return v && (f.type === "tick" ? v : `${f.name} ${v}`); }), t.link, t.note && `"${t.note}"`) || "On the list"]),
    ];
  },
  list: (l) => [["Name", l.title], ...l.items.map((x): Row => [x.text, x.done ? "Done" : "To do"])],
  note: (n) => [["Name", n.title], ["Note", n.text]],
  tracker: (t) => [["Name", t.title], ["Counted in", t.unit], ["Starts at", String(t.start)], ["Goal", t.goalTo === undefined ? String(t.goal) : `${t.goal} to ${t.goalTo}`], ...t.log.map((x): Row => [x.at, String(x.value)])],
  recipe: (r) => [
    ["Name", r.title], ["About", r.about], ["Serves", r.serves ? String(r.serves) : ""], ["Time", r.time], ["Link", r.link ?? ""],
    ...r.ingredients.map((x): Row => [x, INGREDIENT]), ...r.method.map((x, k): Row => [`Step ${k + 1}`, x]), ["Notes", r.tips],
    ["Calories a serving", r.nutrition.kcal === null ? "" : String(r.nutrition.kcal)], ...(["protein", "carbs", "fat"] as const).map((k): Row => [`${k[0].toUpperCase()}${k.slice(1)} a serving`, r.nutrition[k] === null ? "" : `${r.nutrition[k]} g`]),
  ],
  program: (p) => {
    const name = new Map(p.sessions.map((s) => [s.id, s.name]));
    return [
      ["Name", p.title], ["About", p.about], ["Weeks", String(p.weeks)],
      ...p.pattern.flatMap((w, k) => w.map((d, j): Row => [`${p.pattern.length > 1 ? `Week ${k + 1}, day` : "Day"} ${j + 1}`, d.session ? name.get(d.session) ?? "" : some(d.title, d.detail)])),
      ...p.sessions.flatMap((s): Row[] => [[s.name, some(s.time, `${s.moves.length} ${s.moves.length === 1 ? "move" : "moves"}`)], ...s.moves.map((m): Row => [`${s.name}: ${m.name}`, some(m.sets, m.rest && `rest ${m.rest}`, m.note && `"${m.note}"`) || "No sets"])]),
    ];
  },
};
/** Every line about something, with a different label each. */
export function outline<K extends ThingKind>(kind: K, thing: Things[K]): Row[] {
  const seen = new Map<string, number>();
  return (OUT[kind](thing) as Row[]).map(([label, value]) => { const n = (seen.get(label) ?? 0) + 1; seen.set(label, n); return [n > 1 ? `${label} (${n})` : label, value]; });
}
const MOVES = /(\d+ moves?|Empty)$/;
/** Tidies the list: an ingredient reads as one line, and "3 moves, now 2" goes when the moves themselves are listed. */
function tidy(all: Line[]): Line[] {
  const gone = all.filter((l) => l.before === INGREDIENT), added = all.filter((l) => l.after === INGREDIENT), pairs = gone.length === added.length;
  return all.flatMap((l): Line[] => {
    if (l.before === INGREDIENT) return [pairs ? { label: INGREDIENT, before: l.label, after: added[gone.indexOf(l)].label } : { label: INGREDIENT, before: l.label }];
    if (l.after === INGREDIENT) return pairs ? [] : [{ label: INGREDIENT, after: l.label }];
    const counted = l.before && l.after && MOVES.test(l.before) && l.before.replace(MOVES, "") === l.after.replace(MOVES, "");
    return counted && all.some((x) => x.label.startsWith(`${l.label}: `) && !(x.before && x.after)) ? [] : [l];
  });
}
export function compare(before: Row[], after: Row[]): Line[] {
  const a = new Map(before), b = new Map(after), out: Line[] = [];
  for (const [label, v] of before) if (v && !b.get(label)) out.push({ label, before: v });
  for (const [label, v] of after) {
    const was = a.get(label);
    if (v && !was) out.push({ label, after: v });
    else if (v && was && was !== v) out.push({ label, before: was, after: v });
  }
  // The same lines in a different order.
  const kept = before.filter(([l, v]) => v && b.get(l)).map(([l]) => l), now = after.filter(([l, v]) => v && a.get(l)).map(([l]) => l);
  if (kept.join("\n") !== now.join("\n")) { const k = now.findIndex((l, n) => l !== kept[n]); out.push({ label: "New order", after: `${now.slice(k, k + 8).join(", ")}${now.length > k + 8 ? " and so on" : ""}` }); }
  return tidy(out);
}
