// A free stand-in for the AI, for trying the helper out. It knows a handful of phrases, and uses the very same tools on
// your real boards, plans and recipes, so everything after the asking is the real thing.
import { scaleLine } from "../cookbookKinds";
import { useTool, type Turn } from "./tools";

export const PHRASES = ["Add oat milk to my groceries list", "Make my workout shorter", "Swap bench press for push-ups", "Make my chili recipe serve 8", "Rename my board to Big year", "Add a section called Travel to my board"];
const HELP = `This is practice mode, so I only know a few phrases:\n${PHRASES.map((p) => `"${p}"`).join("\n")}\nWith the food diary on, also "Log 150 g cooked rice" and "Set my calorie number to 2200".`;
const DONE = "Here's the change. Nothing is saved until you press Save.";
type Thing = { id: string; kind: string; name: string };

export async function practise(t: Turn, text: string, about: string | null): Promise<string> {
  const use = async (name: string, input: unknown = {}) => { const r = await useTool(t, name, input); if (r.failed) throw new Said(r.text); return r.text; };
  const read = async (name: string, input: unknown = {}) => JSON.parse(await use(name, input));
  const board = about?.startsWith("board:") ? about.slice(6) : "";
  async function find(kinds: string[], name = ""): Promise<Thing> {
    const all: Thing[] = kinds.some((k) => k === "recipe" || k === "program") ? await read("look_at_recipes_and_plans") : [];
    for (const b of (await read("look_at_boards")).boards) all.push(...(await read("look_at_board", { board: b.board })).pieces);
    const fit = all.filter((x) => kinds.includes(x.kind)), low = name.toLowerCase();
    const hit = (name ? fit.find((x) => x.name.toLowerCase() === low) ?? fit.find((x) => x.name.toLowerCase().includes(low)) : fit.find((x) => x.id === about) ?? fit[0]);
    if (!hit) throw new Said(name ? `I couldn't find "${name}".${fit.length ? ` You have: ${fit.slice(0, 8).map((x) => x.name).join(", ")}.` : ""}` : "I couldn't find one of those yet. Make one first, then ask me again.");
    return hit;
  }
  const change = async (id: string, edits: unknown[]) => { await use("change_thing", { id, edits }); return DONE; };
  const said = text.trim().replace(/[.!]+$/, "");
  let m: RegExpMatchArray | null;
  try {
    if ((m = said.match(/^add (?:a )?section (?:called )?(.+?)(?: to (?:my|the) .*)?$/i))) { await use("change_board", { board, add_sections: [m[1]] }); return DONE; }
    if ((m = said.match(/^(?:rename|call) (?:my |the )?(?:life )?board (?:to )?(.+)$/i))) { await use("change_board", { board, name: m[1] }); return DONE; }
    if ((m = said.match(/^add (.+) to (?:my |the )?(.+?)(?: check)?(?: ?list)?$/i))) {
      const x = await find(["list", "collection"], m[2]);
      return await change(x.id, [{ do: "add", path: ["items"], value: x.kind === "list" ? { text: m[1], done: false } : { title: m[1] } }]);
    }
    if ((m = said.match(/^make (?:my |the )?(.*?) ?(?:workout|plan)?s? shorter$/i))) {
      const x = await find(["workout", "program"], m[1]), p = await read("open_thing", { id: x.id }), at = x.kind === "workout" ? "workouts" : "sessions";
      const cut = (p[at] ?? []).filter((w: any) => w.moves?.length > 2).map((w: any) => ({ do: "remove", path: [at, w.id, "moves", w.moves.at(-1).id] }));
      return cut.length ? `${await change(x.id, cut)} I took the last exercise off each workout.` : "Those workouts are already short.";
    }
    if ((m = said.match(/^(?:swap|replace) (.+) (?:for|with) (.+)$/i))) {
      const x = await find(["workout", "program"]), p = await read("open_thing", { id: x.id }), at = x.kind === "workout" ? "workouts" : "sessions", low = m[1].toLowerCase();
      const to = m[2][0].toUpperCase() + m[2].slice(1);
      const hits = (p[at] ?? []).flatMap((w: any) => (w.moves ?? []).filter((v: any) => v.name.toLowerCase().includes(low)).map((v: any) => ({ do: "set", path: [at, w.id, "moves", v.id, "name"], value: to })));
      return hits.length ? await change(x.id, hits) : `I couldn't find "${m[1]}" in ${x.name}.`;
    }
    if ((m = said.match(/^make (?:my |the )?(.*?) ?(?:recipe )?(?:serve|for) (\d+)$/i))) {
      const x = await find(["recipe"], m[1]), r = await read("open_thing", { id: x.id }), was = Number(r.serves), to = Number(m[2]);
      if (!was) return "That recipe doesn't say how many it serves, so I can't scale it.";
      return await change(x.id, [{ do: "set", path: ["serves"], value: to }, ...r.ingredients.map((l: string, i: number) => ({ do: "set", path: ["ingredients", String(i)], value: scaleLine(l, to / was) }))]);
    }
    if (t.food && (m = said.match(/^(?:log|i ate|i had) (\d+) ?g(?:rams)? (?:of )?(.+)$/i))) {
      const w = await read("work_out_food", { items: [{ food: m[2], grams: Number(m[1]) }] }), f = w.items[0];
      if (f.error) return "I couldn't find that in the food list.";
      const { settings } = { settings: await read("look_at_food") };
      await use("change_food", { add: [{ meal: "snack", name: f.food, amount: `${f.grams} g`, ...(settings.counts_calories ? { kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat } : {}) }] });
      return DONE;
    }
    if (t.food && (m = said.match(/^set my (?:daily )?calorie (?:number|goal|target) to ([\d,]+)$/i))) { await use("set_calorie_number", { goal: Number(m[1].replace(/,/g, "")) }); return DONE; }
    return HELP;
  } catch (e) { if (e instanceof Said) return e.message; throw e; }
}
class Said extends Error {}
