// Flow charts on the Life Board: a goal at the top, then the steps that get you there. Steps can run
// one after another or branch side by side. Pure code, shared by the server (cleaning) and the browser.
import { sectionKey } from "./boardTheme";
import { readTime, type Range } from "./ranges";

export interface FlowTask { id: string; text: string; done: boolean }
/** A plain step, a question with a path for each answer, or a big moment worth celebrating. */
export type FlowKind = "step" | "decision" | "milestone";
export type FlowState = "doing" | "waiting" | "skipped";
export const FLOW_STATES: Record<FlowState, string> = { doing: "Doing it now", waiting: "Waiting on something", skipped: "Not doing this" };
export const FLOW_COLORS = { lime: "#e9f2bd", sky: "#cfe4f5", rose: "#f9d5db", sun: "#fbe6b0", lilac: "#e2d8f5", sand: "#ece3d4" } as const;
export type FlowColor = keyof typeof FLOW_COLORS;
export interface FlowLink { id: string; url: string; title: string }
export interface FlowNode {
  id: string;
  /** The step this one comes after. Null means it comes straight after the goal. */
  parent: string | null;
  title: string;
  note: string;
  done: boolean;
  /** YYYY-MM-DD, or null. */
  due: string | null;
  link: string | null;
  /** Small to-dos inside the step. */
  tasks: FlowTask[];
  // Everything below is extra detail, only there once you add it.
  kind?: Exclude<FlowKind, "step">;
  state?: FlowState;
  /** Words on the line that leads here, like "If yes". */
  branch?: string;
  start?: string;
  /** In dollars. The low end when it's a range. */
  cost?: number;
  /** The high end, only there for a range. */
  costMax?: number;
  /** In your own words, like "3 months" or "1 to 2 hours". */
  time?: string;
  who?: string;
  where?: string;
  color?: FlowColor;
  /** More links, after the main one. */
  links?: FlowLink[];
  /** Saves from your board that go with this step. */
  saves?: string[];
  /** Other steps that have to be done first, besides the one it follows. */
  needs?: string[];
}
export interface Flow {
  goal: string;
  why: string;
  targetDate: string | null;
  /** Saves from your board shown under the goal as inspiration. */
  saves: string[];
  /** The page this plan came from (a career, side hustle or program on Lively), or null. */
  href: string | null;
  nodes: FlowNode[];
}
export const MAX_FLOW_NODES = 80;
export const MAX_FLOW_TASKS = 30;
export const MAX_STEP_LINKS = 8;
export const MAX_STEP_SAVES = 6;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
export const flowId = () => `n${Math.random().toString(36).slice(2, 9)}`;
export const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "");
export function day(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}
/** A web link. "docs.google.com/..." gets https:// added; anything that isn't a web page is dropped. */
export function webLink(v: unknown): string | null {
  if (typeof v !== "string") return null;
  let s = v.trim();
  if (!s || s.length > 2000) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) && /^[^\s/]+\.[^\s/]{2,}/.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}
const appPath = (v: unknown) => (typeof v === "string" && v.length < 300 && /^\/[A-Za-z0-9]/.test(v) ? v : null);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? v : []);

/** The extra detail on a step. Whatever is empty or unreadable is left out. */
function detail(x: Record<string, unknown>): Partial<FlowNode> {
  const out: Partial<FlowNode> = {};
  if (x.kind === "decision" || x.kind === "milestone") out.kind = x.kind;
  if (typeof x.state === "string" && Object.hasOwn(FLOW_STATES, x.state)) out.state = x.state as FlowState;
  if (typeof x.color === "string" && Object.hasOwn(FLOW_COLORS, x.color)) out.color = x.color as FlowColor;
  for (const [k, max] of [["branch", 40], ["time", 40], ["who", 80], ["where", 120]] as const) {
    const v = line(x[k], max);
    if (v) out[k] = v;
  }
  const start = day(x.start);
  if (start) out.start = start;
  const dollars = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10_000_000 ? Math.round(v * 100) / 100 : undefined);
  const cost = dollars(x.cost), high = dollars(x.costMax);
  if (cost !== undefined) out.cost = cost;
  if (cost !== undefined && high !== undefined && high > cost) out.costMax = high;
  const links: FlowLink[] = [];
  for (const l of list(x.links).map(obj)) {
    const url = webLink(l.url);
    if (url && typeof l.id === "string" && ID.test(l.id) && !links.some((y) => y.id === l.id) && links.length < MAX_STEP_LINKS) links.push({ id: l.id, url, title: line(l.title, 80) });
  }
  if (links.length) out.links = links;
  const ids = (v: unknown, max: number) => [...new Set(list(v).filter((y): y is string => typeof y === "string" && ID.test(y)))].slice(0, max);
  const saves = ids(x.saves, MAX_STEP_SAVES), needs = ids(x.needs, 6);
  if (saves.length) out.saves = saves;
  if (needs.length) out.needs = needs;
  return out;
}

export function cleanFlow(input: unknown): Flow {
  const i = obj(input);
  const nodes: FlowNode[] = [];
  const seen = new Set<string>();
  for (const raw of list(i.nodes)) {
    if (nodes.length >= MAX_FLOW_NODES) break;
    const x = obj(raw);
    const id = typeof x.id === "string" && ID.test(x.id) ? x.id : "";
    const title = line(x.title, 120);
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    const taskIds = new Set<string>();
    const tasks: FlowTask[] = [];
    for (const t of list(x.tasks).map(obj)) {
      const words = line(t.text, 160);
      const tid = typeof t.id === "string" && ID.test(t.id) ? t.id : "";
      if (!words || !tid || taskIds.has(tid) || tasks.length >= MAX_FLOW_TASKS) continue;
      taskIds.add(tid);
      tasks.push({ id: tid, text: words, done: t.done === true });
    }
    nodes.push({ id, parent: typeof x.parent === "string" ? x.parent : null, title, note: text(x.note, 1000), done: x.done === true, due: day(x.due), link: appPath(x.link) ?? webLink(x.link), tasks, ...detail(x) });
  }
  // Every step must hang off the goal in the end: a missing parent or a loop goes back to the goal.
  const by = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) if (n.parent && !by.has(n.parent)) n.parent = null;
  for (const n of nodes) {
    const chain = new Set([n.id]);
    for (let p = n.parent; p; p = by.get(p)!.parent) {
      if (chain.has(p)) { n.parent = null; break; }
      chain.add(p);
    }
  }
  // "Waits for" only points at steps that are there, and never round in a circle.
  for (const n of nodes) {
    if (!n.needs) continue;
    const kept: string[] = [];
    for (const id of n.needs) if (id !== n.parent && by.has(id) && !leadsTo(by, id, n.id)) kept.push(id);
    if (kept.length) n.needs = kept;
    else delete n.needs;
  }
  return {
    goal: line(i.goal, 120) || "My goal",
    why: text(i.why, 400),
    targetDate: day(i.targetDate),
    saves: [...new Set(list(i.saves).filter((x): x is string => typeof x === "string" && ID.test(x)))].slice(0, 12),
    href: appPath(i.href),
    nodes,
  };
}

/** Does step `from` come after step `to`, by its line or by what it waits for? */
function leadsTo(by: Map<string, FlowNode>, from: string, to: string): boolean {
  const seen = new Set<string>(), queue = [from];
  while (queue.length) {
    const id = queue.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = by.get(id);
    if (n?.parent) queue.push(n.parent);
    queue.push(...(n?.needs ?? []));
  }
  return false;
}
/** Steps this one could wait for: any that don't themselves come after it. */
export function couldNeed(f: Flow, id: string, parent: string | null): FlowNode[] {
  const by = new Map(f.nodes.map((n) => [n.id, n]));
  return f.nodes.filter((n) => n.id !== parent && !leadsTo(by, n.id, id));
}

/** Steps you're not doing, and everything after them: the answers you didn't pick. */
export function skippedIn(f: Flow): Set<string> {
  const out = new Set<string>();
  for (const n of f.nodes) if (n.state === "skipped" && !out.has(n.id)) for (const id of afterNode(f, n.id)) out.add(id);
  return out;
}
/** Answer a question: that path is on, the others are set aside. Null opens every path again. */
export function choosePath(f: Flow, question: string, answer: string | null): Flow {
  return { ...f, nodes: f.nodes.map((n) => {
    if (n.id === question) return { ...n, done: answer !== null };
    if (n.parent !== question) return n;
    if (answer !== null && n.id !== answer) return { ...n, state: "skipped" as const };
    if (n.state !== "skipped") return n;
    const { state: _, ...rest } = n;
    return rest;
  }) };
}
/** What the plan costs in all, and how much of it sits on steps already done. */
export function flowCost(f: Flow): { total: number; totalMax: number; done: number; doneMax: number } | null {
  const off = skippedIn(f);
  const on = f.nodes.filter((n) => n.cost !== undefined && !off.has(n.id)), done = on.filter((n) => n.done);
  const sum = (xs: FlowNode[], high: boolean) => Math.round(xs.reduce((t, n) => t + (high ? n.costMax ?? n.cost! : n.cost!) * 100, 0)) / 100;
  return on.length ? { total: sum(on, false), totalMax: sum(on, true), done: sum(done, false), doneMax: sum(done, true) } : null;
}
/**
 * How long the whole plan takes, in hours. Steps side by side run at the same time, so this follows
 * the longest way through. `some` means a step has no time we can read, so it could take longer.
 */
export function flowTime(f: Flow): (Range & { some: boolean }) | null {
  const off = skippedIn(f), by = new Map(f.nodes.filter((n) => !off.has(n.id)).map((n) => [n.id, n]));
  const times = new Map([...by.values()].map((n) => [n.id, readTime(n.time)]));
  if (![...times.values()].some(Boolean)) return null;
  const end = (key: "from" | "to") => {
    const known = new Map<string, number>();
    const at = (id: string): number => {
      const n = by.get(id);
      if (!n) return 0;
      if (known.has(id)) return known.get(id)!;
      known.set(id, 0); // a loop stops here
      const before = Math.max(0, ...[n.parent, ...(n.needs ?? [])].map((x) => (x ? at(x) : 0)));
      known.set(id, before + (times.get(id)?.[key] ?? 0));
      return known.get(id)!;
    };
    return Math.max(...[...by.keys()].map(at));
  };
  return { from: end("from"), to: end("to"), some: [...by.values()].some((n) => n.kind !== "milestone" && !times.get(n.id)) };
}

export const childrenOf = (f: Flow, id: string | null) => f.nodes.filter((n) => n.parent === id);
/** Done, to-do and the next step to take: the first one that isn't done and whose earlier step is. */
export function flowProgress(f: Flow) {
  const by = new Map(f.nodes.map((n) => [n.id, n]));
  const off = skippedIn(f), on = f.nodes.filter((n) => !off.has(n.id));
  const done = on.filter((n) => n.done).length;
  const total = on.length;
  const ready = (n: FlowNode) => !n.done && (!n.parent || by.get(n.parent)?.done) && (n.needs ?? []).every((x) => off.has(x) || by.get(x)?.done);
  const next = on.find((n) => ready(n) && n.state !== "waiting") ?? on.find(ready) ?? on.find((n) => !n.done);
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, next };
}

/** Add a step. after: it follows this step. between: the steps that followed now follow the new one. */
export function addNode(f: Flow, after: string | null, title: string, between = false): { flow: Flow; id: string } {
  const id = flowId();
  const n: FlowNode = { id, parent: after, title, note: "", done: false, due: null, link: null, tasks: [] };
  const nodes = between ? f.nodes.map((x) => (x.parent === after ? { ...x, parent: id } : x)) : f.nodes;
  return { flow: { ...f, nodes: [...nodes, n] }, id };
}
/** Take a step out. What came after it joins the step before. */
export function removeNode(f: Flow, id: string): Flow {
  const up = f.nodes.find((n) => n.id === id)?.parent ?? null;
  return { ...f, nodes: f.nodes.filter((n) => n.id !== id).map((n) => {
    const needs = n.needs?.filter((x) => x !== id);
    const m = { ...n, parent: n.parent === id ? up : n.parent, needs };
    if (!needs?.length) delete m.needs;
    return m;
  }) };
}
/** Swap a step with the branch beside it. */
export function shiftNode(f: Flow, id: string, by: -1 | 1): Flow {
  const me = f.nodes.find((n) => n.id === id);
  if (!me) return f;
  const row = childrenOf(f, me.parent);
  const other = row[row.indexOf(me) + by];
  if (!other) return f;
  return { ...f, nodes: f.nodes.map((n) => (n.id === me.id ? other : n.id === other.id ? me : n)) };
}
/** Everything that comes after a step (it can't be moved after one of these). */
export function afterNode(f: Flow, id: string): Set<string> {
  const out = new Set([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const n of f.nodes) if (n.parent && out.has(n.parent) && !out.has(n.id)) { out.add(n.id); grew = true; }
  }
  return out;
}

/** Turns a step-by-step roadmap (career, side hustle, training program) into a flow chart: one step per phase, its steps inside as to-dos. */
export function flowFromPhases(p: {
  goal: string; why?: string; href?: string; targetDate?: string | null;
  phases: { title: string; blurb?: string; steps: { title: string; done?: boolean }[] }[];
}): Flow {
  let parent: string | null = null;
  const nodes = p.phases.map((ph, i) => {
    const tasks = ph.steps.slice(0, MAX_FLOW_TASKS).map((s, k) => ({ id: `t${k}`, text: s.title, done: !!s.done }));
    const n = { id: `p${i}`, parent, title: ph.title, note: ph.blurb ?? "", done: tasks.length > 0 && tasks.every((t) => t.done), due: null, link: null, tasks };
    parent = n.id;
    return n;
  });
  return cleanFlow({ goal: p.goal, why: p.why, href: p.href, targetDate: p.targetDate, saves: [], nodes });
}

// ---------- ready-made plans ----------
/** A title that starts with a star is a milestone. */
type Seed = [title: string, tasks: string[], next?: Seed[]];
const grow = (seeds: Seed[]): FlowNode[] => {
  const out: FlowNode[] = [];
  let k = 0;
  const walk = (xs: Seed[], parent: string | null) => {
    for (const [name, tasks, next] of xs) {
      const big = name.startsWith("*"), title = big ? name.slice(1) : name;
      const id = `s${k++}`;
      out.push({ id, parent, title, note: "", done: false, due: null, link: null, tasks: tasks.map((t, i) => ({ id: `t${i}`, text: t, done: false })), ...(big ? { kind: "milestone" as const } : {}) });
      if (next) walk(next, id);
    }
  };
  walk(seeds, null);
  return out;
};
const make = (goal: string, why: string, seeds: Seed[]): Flow => ({ goal, why, targetDate: null, saves: [], href: null, nodes: grow(seeds) });

export type FlowTemplateId = "goal" | "career" | "gym" | "hustle" | "travel";
export const FLOW_TEMPLATES: Record<FlowTemplateId, { label: string; hint: string; flow: Flow }> = {
  goal: { label: "Any goal", hint: "A first step, two paths, and the finish", flow: make("My goal", "", [
    ["Get clear on it", ["Write down what done looks like", "Pick a date"], [
      ["Learn", ["Find one person who has done it", "Save three useful links"]],
      ["Do", ["Take the smallest first step this week"], [["*Finish it", ["Celebrate it"]]]],
    ]],
  ]) },
  career: { label: "Career", hint: "Explore, get qualified, meet people, apply", flow: make("Land the job I want", "", [
    ["Find out what it's really like", ["Save 5 job postings", "Talk to someone who does it"], [
      ["Get qualified", ["List the courses or tickets it needs", "Sign up for the first one"]],
      ["Build proof", ["Do one project I can show", "Update my resume and LinkedIn"], [["Apply and interview", ["Send 5 applications", "Practise out loud"]]]],
      ["Meet people", ["Go to one event", "Ask for a 15-minute coffee chat"]],
    ]],
  ]) },
  gym: { label: "Gym and fitness", hint: "Start, build the habit, then progress", flow: make("Feel strong", "", [
    ["Set my starting point", ["Write down where I am today", "Pick my training days"], [
      ["Train", ["Choose a program", "Finish the first two weeks"], [["Progress", ["Add a little each week", "Check my numbers after a month"]]]],
      ["Eat and sleep", ["Plan easy meals for the week", "Set a bedtime"]],
    ]],
  ]) },
  hustle: { label: "Side hustle", hint: "Test the idea, get a customer, then grow", flow: make("Earn my first dollar on my own", "", [
    ["Pick one idea", ["Write who it's for", "Check what others charge"], [
      ["Test it", ["Ask 5 people if they'd pay", "Make one simple offer"], [["*First customer", ["Do the work well", "Ask for a review"], [["Grow", ["Raise the price or get a second customer"]]]]]],
      ["Set up", ["Open a separate account for the money", "Check the rules and taxes"]],
    ]],
  ]) },
  travel: { label: "Trip", hint: "Decide, book, plan the days, go", flow: make("Take the trip", "", [
    ["Decide", ["Pick the dates", "Set a budget", "Agree on who's coming"], [
      ["Get there", ["Check passport and entry rules", "Book flights or train"]],
      ["Stay", ["Save 3 places", "Book one"]],
      ["Do", ["Save the things I can't miss", "Book anything that sells out"], [["*Pack and go", ["Check in", "Download maps and tickets"]]]],
    ]],
  ]) },
};
export function templateFor(section: string | null): FlowTemplateId {
  const k = sectionKey(section ?? "");
  if (/career|job|work/.test(k)) return "career";
  if (/movement|gym|fit|sport|run|strong/.test(k)) return "gym";
  if (/hustle|business|money/.test(k)) return "hustle";
  if (/travel|trip/.test(k)) return "travel";
  return "goal";
}

/** One step on the small picture of a flow chart (left and top edge, in picture units). */
export interface FlowBox { node: FlowNode; x: number; y: number }
export const FLOW_BOX = { w: 116, h: 48, gapX: 10, gapY: 26, goal: 84, most: 14 };
/**
 * Lays a flow chart out as a small picture: the goal across the top, each step under the one it
 * follows. A plan with no branches snakes down in two columns, so it isn't one thin, unreadable strip.
 * Long plans show the first steps, and how many more there are.
 */
export function drawFlow(f: Flow): { w: number; h: number; boxes: FlowBox[]; lines: [number, number, number, number][]; more: number } {
  const { w: bw, h: bh, gapX, gapY, goal, most } = FLOW_BOX;
  // Level by level, so a step is never shown without the one before it.
  const shown: FlowNode[] = [];
  for (let level = childrenOf(f, null); level.length && shown.length < most; level = level.flatMap((n) => childrenOf(f, n.id))) shown.push(...level.slice(0, most - shown.length));
  const ids = new Set(shown.map((n) => n.id));
  const kids = (id: string | null) => childrenOf(f, id).filter((n) => ids.has(n.id));
  const boxes: FlowBox[] = [];
  const lines: [number, number, number, number][] = [];
  const top = (row: number) => goal + gapY + row * (bh + gapY);
  let cols = 0;
  if (shown.length > 3 && kids(null).length === 1 && shown.every((n) => kids(n.id).length < 2)) {
    cols = 2;
    shown.forEach((node, k) => {
      const row = Math.floor(k / 2), right = (k % 2 === 1) !== (row % 2 === 1);
      boxes.push({ node, x: right ? bw + gapX : 0, y: top(row) });
    });
  } else {
    const place = (n: FlowNode, depth: number): number => {
      const under = kids(n.id).map((k) => place(k, depth + 1));
      const x = under.length ? (under[0] + under[under.length - 1]) / 2 : cols++ * (bw + gapX);
      boxes.push({ node: n, x, y: top(depth) });
      return x;
    };
    kids(null).forEach((n) => place(n, 0));
  }
  const w = Math.max(2, cols) * (bw + gapX) - gapX;
  if (cols === 1) for (const b of boxes) b.x += (w - bw) / 2;
  const by = new Map(boxes.map((b) => [b.node.id, b]));
  const elbow = (x1: number, y1: number, x2: number, y2: number) => {
    const mid = y1 + gapY / 2;
    lines.push([x1, y1, x1, mid], [x1, mid, x2, mid], [x2, mid, x2, y2]);
  };
  const first = kids(null).length;
  for (const b of boxes) {
    const x = b.x + bw / 2, p = b.node.parent ? by.get(b.node.parent)! : null;
    if (!p) elbow(first > 1 ? w / 2 : x, goal, x, b.y);
    else if (p.y === b.y) lines.push([p.x + bw / 2, b.y + bh / 2, x, b.y + bh / 2]);
    else elbow(p.x + bw / 2, p.y + bh, x, b.y);
  }
  return { w, h: boxes.length ? Math.max(...boxes.map((b) => b.y)) + bh : goal, boxes, lines, more: f.nodes.length - shown.length };
}

/** Tick a small to-do. The step is done once all of them are. */
export function tickTask(n: FlowNode, id: string): FlowNode {
  const tasks = n.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  return { ...n, tasks, done: tasks.every((t) => t.done) };
}
