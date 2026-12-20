// Career explorer content types. Content is static (lib/careers/data.ts), so no database change is needed.

export type FieldId = "tech" | "trades" | "health" | "business" | "public" | "education" | "creative" | "hospitality" | "transport" | "engineering";

/** What the work feels like day to day. Used by the quick matcher and filters. */
export type Style = "hands" | "people" | "analytical" | "creative" | "helping" | "active";

/** How you get in. */
export type Route = "short" | "apprenticeship" | "college" | "university";

export interface Link {
  label: string;
  url: string;
}

export interface Step {
  title: string;
  detail: string;
  link?: Link;
}

export type CredentialKind = "licence" | "trade" | "education" | "industry" | "designation" | "ticket" | "free";

export interface Credential {
  name: string;
  kind: CredentialKind;
  /** required: you can't legally do the job without it. helpful: employers look for it. later: a level-up after experience. */
  need: "required" | "helpful" | "later";
  what: string;
  link?: Link;
}

/** A type of career within a career: e.g. cardiologist within physician, M&A within investment banking. */
export interface Specialty {
  id: string;
  name: string;
  group?: string; // optional heading, e.g. "Surgical" or "Product groups"
  what: string;
  path: string; // the extra training or route on top of the base career
}

export interface School {
  name: string;
  programs: string;
  where: string;
  url: string;
}

export interface Career {
  id: string;
  field: FieldId;
  title: string;
  emoji: string;
  oneLiner: string;
  dayToDay: string[];
  likeItIf: string[];
  styles: Style[];
  route: Route;
  timeToStart: string;
  remoteFriendly?: boolean;
  regulated?: Link; // the body that licenses or registers this job in Ontario
  steps: Step[]; // how to get there in Ontario, in order
  credentials: Credential[];
  skills: string[];
  tryThisWeek: Step[]; // small, free or cheap tasters: build anticipation before committing
  growth: string[]; // where it can lead
  sideGig?: string;
  study?: string; // what to search for in college / university program lists
  jobBank: string; // search term for Job Bank wages and outlook
  guides?: string[]; // ids of related how-to guides elsewhere in the app (activities)
  specialties?: Specialty[];
  schools?: School[];
  breakIn?: Step[]; // internships, co-op, entry jobs and other ways in
}

export interface Field {
  id: FieldId;
  name: string;
  emoji: string;
  blurb: string;
  gradient: string;
}
