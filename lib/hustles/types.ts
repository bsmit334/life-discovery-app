// Side hustles and new skills: ways to make money or learn something useful, written for
// Ontario (London and Toronto) in Dec 2026. Static content, like the careers explorer.
// Each hustle is also a guide activity (gd_hustle-<id>) so it can be saved to the Life Board,
// and its roadmap can be tracked like a career roadmap (stored as plan id "hustle-<id>").
import type { CityId } from "../cities";

export interface Link {
  label: string;
  url: string;
}

export type GroupId = "resell" | "recycle" | "create" | "tech" | "services" | "make" | "teach";

export interface Group {
  id: GroupId;
  name: string;
  blurb: string;
}

/** A real local place or program. Only verified entries go in. */
export interface LocalSpot {
  name: string;
  address?: string;
  url: string;
  note: string;
}

export type LocalKey = "scrap" | "empties" | "sneakers" | "games" | "makers" | "studios" | "business" | "markets" | "gamedev" | "tech";

export interface RoadmapStep {
  title: string;
  detail?: string;
  link?: Link;
}

export interface HustlePhase {
  title: string;
  blurb: string;
  steps: RoadmapStep[];
}

export type RuleKey = "tax" | "hst" | "platforms" | "name" | "licence" | "food" | "scrap" | "delivery" | "insurance" | "rideshare";

export interface Hustle {
  id: string; // slug; activity id gd_hustle-<id>, plan id hustle-<id>
  title: string;
  group: GroupId;
  kind: "hustle" | "skill"; // skill = mainly about learning, money comes later (if at all)
  summary: string;
  photo: string; // Unsplash id
  tags: string[];
  startup: string;
  earn: string;
  firstDollar: string;
  time: string;
  tier: 0 | 1 | 2 | 3;
  /** Honest notes: what usually happens, what eats the profit, who it suits. */
  reality: string[];
  phases: HustlePhase[];
  resources: Link[];
  local?: LocalKey[];
  rules: RuleKey[];
  /** Other guides in the app (gd_biz-*, gd_skill-*, gd_cert-*) or careers (/careers/<id>). */
  related?: string[];
  social?: "solo" | "social" | "either";
}

export type LocalLists = Record<LocalKey, { title: string; byCity: Partial<Record<CityId, LocalSpot[]>> }>;
