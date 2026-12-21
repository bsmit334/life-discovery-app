// Turns a career (and the type of it you picked) into a roadmap of phases with checkable items.
// Pure and static: used on the career page, on the Life Board and on the server to validate keys.
import type { Career, Link } from "./types";
import type { CityId } from "../cities";
import { deadlinesFor, networkFor, searchesFor } from "./act";

export interface RoadmapItem {
  key: string; // stable id stored in the plan's "done" list
  title: string;
  detail?: string;
  link?: Link;
}
export interface RoadmapPhase {
  id: "explore" | "qualify" | "breakin" | "act" | "specialize" | "level";
  title: string;
  blurb: string;
  items: RoadmapItem[];
}

export interface PlanState {
  specialtyId?: string | null;
  targetDate?: string | null;
  done: string[];
  notes?: string;
  started?: string;
}

/** Concrete actions: job postings, people, events and deadlines. Keys stay the same in every city; only links change. */
function actions(c: Career, city: CityId): RoadmapItem[] {
  const s = searchesFor(c, city);
  const net = networkFor(c, city);
  const items: Omit<RoadmapItem, "key">[] = [
    { title: "Save 5 real job postings and note what they ask for", detail: "Look at the skills, tickets and years of experience they want. That's your checklist.", link: { label: "Search jobs on LinkedIn", url: s[0].url } },
    { title: "Find 3 people doing this job and message one of them", detail: "Ask for a 15-minute coffee chat. There's a ready-to-send message on this page.", link: { label: "Find people on LinkedIn", url: s[1].url } },
    { title: "Go to one event, meetup or association night", detail: "Most associations have student or new-grad rates and free events.", link: net[0] },
    ...deadlinesFor(c).slice(0, 1).map((d) => ({ title: `Put the deadline in your calendar: ${d.what}`, detail: d.when, link: d.link })),
  ];
  return items.map((it, i) => ({ key: `act-${i}`, ...it }));
}

export function roadmap(c: Career, specialtyId?: string | null, city: CityId = "london"): RoadmapPhase[] {
  const spec = c.specialties?.find((s) => s.id === specialtyId);
  const later = c.credentials.filter((x) => x.need === "later");
  const phases: RoadmapPhase[] = [
    { id: "explore", title: "Explore it now", blurb: "Small, free or cheap ways to find out if you'll love it.", items: c.tryThisWeek.map((s, i) => ({ key: `try-${i}`, ...s })) },
    { id: "qualify", title: "Get qualified", blurb: "The route in Ontario, in order.", items: c.steps.map((s, i) => ({ key: `step-${i}`, ...s })) },
    { id: "breakin", title: "Break in", blurb: "Internships, co-op, entry jobs and other ways through the door.", items: (c.breakIn ?? []).map((s, i) => ({ key: `break-${i}`, ...s })) },
    { id: "act", title: "Take action", blurb: "Real postings, real people, real dates: the moves that turn a plan into offers.", items: actions(c, city) },
    {
      id: "specialize",
      title: spec ? `Become a ${spec.name.replace(/^(a|an) /i, "")}` : "Pick your type",
      blurb: spec ? spec.what : "Choose a type of this career above to add its extra training here.",
      items: spec ? [{ key: `spec-${spec.id}`, title: spec.path }] : [],
    },
    { id: "level", title: "Level up", blurb: "Designations and next steps once you're working.", items: later.map((x, i) => ({ key: `level-${i}`, title: x.name, detail: x.what, link: x.link })) },
  ];
  return phases.filter((p) => p.items.length > 0 || (p.id === "specialize" && (c.specialties?.length ?? 0) > 0));
}

export function allKeys(c: Career, specialtyId?: string | null) {
  return roadmap(c, specialtyId).flatMap((p) => p.items.map((i) => i.key));
}

/** Progress counts only items on the current roadmap (a key from a type you switched away from doesn't count). */
export function progress(c: Career, plan: PlanState) {
  const keys = allKeys(c, plan.specialtyId);
  const done = keys.filter((k) => plan.done.includes(k)).length;
  const next = roadmap(c, plan.specialtyId).flatMap((p) => p.items.map((i) => ({ ...i, phase: p.title }))).find((i) => !plan.done.includes(i.key));
  return { done, total: keys.length, pct: keys.length ? Math.round((done / keys.length) * 100) : 0, next };
}

/** Whole days from today until a YYYY-MM-DD date (negative if it has passed). */
export function daysUntil(date: string, today = new Date()) {
  const [y, m, d] = date.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  const n = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((t - n) / 86400000);
}
