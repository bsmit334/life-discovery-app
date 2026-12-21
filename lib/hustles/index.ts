import type { Guide } from "../guides/types";
import type { CityId } from "../cities";
import { HUSTLES } from "./data";
import { LOCAL } from "./local";
import type { GroupId, Hustle, LocalSpot } from "./types";

export { HUSTLES } from "./data";
export { GROUPS, RULES, SCAMS, SCAM_LINKS, groupById } from "./rules";
export type { Hustle, GroupId } from "./types";

/** Plan ids in the shared roadmap table: "hustle-<id>" (careers use their bare id). */
export const PLAN_PREFIX = "hustle-";
export const planId = (h: Hustle) => `${PLAN_PREFIX}${h.id}`;
export const activityId = (h: Hustle) => `gd_hustle-${h.id}`;

const BY_ID = new Map(HUSTLES.map((h) => [h.id, h]));
export const hustleById = (id: string) => BY_ID.get(id);
export const hustleByPlanId = (id: string) => (id.startsWith(PLAN_PREFIX) ? BY_ID.get(id.slice(PLAN_PREFIX.length)) : undefined);

/** The side-business guides written earlier (gd_biz-*), shown in the hub next to the new ones. */
export const BIZ_GROUPS: Record<string, GroupId> = {
  "gd_biz-reselling": "resell",
  "gd_biz-lawn-snow": "services",
  "gd_biz-detailing": "services",
  "gd_biz-pressure-washing": "services",
  "gd_biz-junk-removal": "services",
  "gd_biz-pet-care": "services",
  "gd_biz-photography": "create",
  "gd_biz-social-media-manager": "create",
  "gd_biz-print-on-demand": "make",
  "gd_biz-web-design": "tech",
  "gd_biz-tutoring": "teach",
  "gd_biz-personal-training": "teach",
};

// ---------- roadmap ----------
export interface HustleStep { key: string; title: string; detail?: string; link?: { label: string; url: string } }
export interface HustlePhaseView { title: string; blurb: string; steps: HustleStep[] }

export function hustleRoadmap(h: Hustle): HustlePhaseView[] {
  return h.phases.map((p, pi) => ({ title: p.title, blurb: p.blurb, steps: p.steps.map((s, i) => ({ key: `p${pi}-${i}`, ...s })) }));
}
export const hustleKeys = (h: Hustle) => hustleRoadmap(h).flatMap((p) => p.steps.map((s) => s.key));

export function hustleProgress(h: Hustle, done: string[]) {
  const steps = hustleRoadmap(h).flatMap((p) => p.steps);
  const n = steps.filter((s) => done.includes(s.key)).length;
  return { done: n, total: steps.length, pct: steps.length ? Math.round((n / steps.length) * 100) : 0, next: steps.find((s) => !done.includes(s.key)) };
}

export function localFor(h: Hustle, city: CityId): { title: string; spots: LocalSpot[] }[] {
  return (h.local ?? []).map((k) => ({ title: LOCAL[k].title, spots: LOCAL[k].byCity[city] ?? [] })).filter((x) => x.spots.length > 0);
}
export const localList = (key: keyof typeof LOCAL, city: CityId) => ({ title: LOCAL[key].title, spots: LOCAL[key].byCity[city] ?? [] });

// ---------- as guide activities (savable to the Life Board, shown in the feed) ----------
export const HUSTLE_GUIDES: Guide[] = HUSTLES.map((h) => ({
  id: activityId(h),
  kind: h.kind === "skill" ? "skill" : "business",
  category: h.kind === "skill" ? "learning" : "career",
  title: h.title,
  summary: h.summary,
  photos: [h.photo],
  tags: ["side-hustle", ...(h.kind === "skill" ? ["skills"] : ["side-business", "entrepreneur"]), ...h.tags],
  costTier: h.tier,
  costText: `Startup: ${h.startup}`,
  timeText: h.time,
  energy: "medium",
  social: h.social ?? "either",
  facts: [["Startup cost", h.startup], ["Realistic earnings", h.earn], ["First dollar", h.firstDollar], ["Time", h.time]],
  sections: [
    { heading: "The honest picture", items: h.reality },
    ...h.phases.map((p) => ({ heading: p.title, items: p.steps.map((s) => s.title), ordered: true })),
  ],
  links: h.resources,
  steps: h.phases[0].steps.map((s) => s.title),
}));
