// The AI helper: who has it, and answering one message. It is OFF for members until HELPER_MODEL and ANTHROPIC_API_KEY
// are set online. Before that, only admins (and usernames in HELPER_FOR) see it, with a free stand-in instead of an AI.
import { cityToday } from "../dates";
import { AppError, notSwitchedOn } from "../errors";
import { limit } from "../rateLimit";
import { DISTRESS, type PublicUser } from "../services";
import { askClaude, MODELS } from "./brain";
import { AREAS, cleanAbout, MAX_SAID, MAX_TURNS, type Answer, type HelperState, type Mode, type Said } from "./kinds";
import { practise } from "./practice";
import { helperSettings, listChanges } from "./store";
import { numbersIn, type Turn } from "./tools";

type Who = Pick<PublicUser, "id" | "role" | "username">;
const env = (k: string) => (process.env[k] ?? "").trim();
const amount = (k: string, normal: number) => { const v = env(k); return v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : normal; };
const model = () => { const m = env("HELPER_MODEL").toLowerCase(); return Object.hasOwn(MODELS, m) && env("ANTHROPIC_API_KEY") ? m : null; };
const everyone = () => env("HELPER_FOR").toLowerCase() === "everyone";
export function helperMode(u: Who | null): Mode {
  if (!u) return "off";
  const early = u.role === "admin" || env("HELPER_FOR").toLowerCase().split(",").some((x) => x.trim().replace(/^@/, "") === u.username.toLowerCase());
  return model() ? (early || everyone() ? "on" : "off") : early ? "practice" : "off";
}
/** For the privacy page: the AI company is only named once members can reach it. */
export const helperIsPublic = () => !!model() && everyone();
/** Whether to show a way in. Costs a look at the database only for people who could have it. */
export const helperLink = async (u: Who | null) => helperMode(u) !== "off" && (await helperSettings(u!.id)).ready;

export async function helperState(u: Who): Promise<HelperState> {
  const mode = helperMode(u);
  if (mode === "off") throw new AppError(404, "There's nothing here.");
  const s = await helperSettings(u.id);
  return { mode, ...s, changes: s.started ? await listChanges(u.id) : [] };
}

function clean(v: unknown): Said[] {
  if (!Array.isArray(v)) throw new AppError(400, "Say what you'd like to change.");
  const said: Said[] = [];
  for (const x of v.slice(-MAX_TURNS)) {
    const from = x?.from === "helper" ? "helper" as const : "me" as const, text = typeof x?.text === "string" ? x.text.trim() : "";
    if (!text || (!said.length && from === "helper")) continue;
    if (text.length > MAX_SAID && from === "me") throw new AppError(400, "That's a bit long. Try it in smaller parts.");
    const last = said.at(-1);
    if (last?.from === from) last.text = `${last.text}\n${text}`.slice(0, MAX_SAID * 2);
    else said.push({ from, text: text.slice(0, MAX_SAID * 2) });
  }
  if (said.at(-1)?.from !== "me") throw new AppError(400, "Say what you'd like to change.");
  return said;
}

export async function askHelper(u: Who, i: { messages?: unknown; about?: unknown }): Promise<Answer> {
  const mode = helperMode(u);
  if (mode === "off") throw new AppError(404, "There's nothing here.");
  const s = await helperSettings(u.id);
  if (!s.ready) throw notSwitchedOn();
  if (!s.started) throw new AppError(403, "Turn the helper on first.");
  const said = clean(i.messages), last = said.at(-1)!.text, about = cleanAbout(i.about);
  if (DISTRESS.test(last)) return { text: "", changes: [], support: true };
  await limit("helper", u.id, amount("HELPER_DAILY_MESSAGES", 20), 1440, "That's all the helper can do for you today. It's back tomorrow.");
  const t: Turn = { userId: u.id, food: s.food, said: numbersIn(said.filter((x) => x.from === "me").map((x) => x.text).join("\n")), worked: new Set(), changes: [] };
  if (mode === "practice") return { text: await practise(t, last, about), changes: t.changes };
  const recent = (await listChanges(u.id, undefined, 6)).filter((c) => s.food || c.area !== "food");
  const today = cityToday();
  const context = [
    `Today is ${new Date(`${today}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", timeZone: "UTC" })}, ${today}.`,
    about && `They opened the helper from ${about === "food" ? "their food diary" : about === "board" ? "their main Life Board" : about.startsWith("board:") ? `the board ${about.slice(6)}` : `${about} (open_thing reads it)`}.`,
    s.food ? "They let you see their food diary." : "You can't see their food diary. They can allow it with the switch on this page.",
    recent.length && `Earlier suggestions, newest first: ${recent.map((c) => `${c.title} [${AREAS[c.area]}, ${{ waiting: "not answered yet", saving: "being saved", saved: "saved", undone: "undone", dropped: "" }[c.status]}]`).join("; ")}.`,
  ].filter(Boolean).join("\n");
  const text = await askClaude(t, { model: model()!, key: env("ANTHROPIC_API_KEY"), limit: amount("HELPER_MONTHLY_LIMIT", 10), said, context, baseURL: env("ANTHROPIC_BASE_URL") || undefined });
  return { text, changes: t.changes };
}
