// Schools and communities people can pick (optional) when they join. Client-safe: no database.
// Each one has a public landing page at /c/<slug> that clubs, residence dons and student groups
// can share. Picking one only groups people for the campus page's "popular here" list and the
// admin growth numbers; nobody else sees which school a member picked.
import type { CityId } from "./cities";

export type CommunityKind = "campus" | "community";

export interface Community {
  slug: string;
  name: string; // "Western University"
  short: string; // "Western"
  city: CityId;
  kind: CommunityKind;
  /** Who the landing page talks to: "Western students". */
  people: string;
}

export const COMMUNITIES: Community[] = [
  { slug: "western", name: "Western University", short: "Western", city: "london", kind: "campus", people: "Western students" },
  { slug: "fanshawe", name: "Fanshawe College", short: "Fanshawe", city: "london", kind: "campus", people: "Fanshawe students" },
  { slug: "huron", name: "Huron University College", short: "Huron", city: "london", kind: "campus", people: "Huron students" },
  { slug: "kings", name: "King's University College", short: "King's", city: "london", kind: "campus", people: "King's students" },
  { slug: "london-pros", name: "Working in London", short: "London young professionals", city: "london", kind: "community", people: "young professionals in London" },
  { slug: "london-rec", name: "London rec league or sports club", short: "London rec leagues", city: "london", kind: "community", people: "rec league players in London" },
  { slug: "uoft", name: "University of Toronto", short: "U of T", city: "toronto", kind: "campus", people: "U of T students" },
  { slug: "tmu", name: "Toronto Metropolitan University", short: "TMU", city: "toronto", kind: "campus", people: "TMU students" },
  { slug: "york", name: "York University", short: "York", city: "toronto", kind: "campus", people: "York students" },
  { slug: "ocadu", name: "OCAD University", short: "OCAD U", city: "toronto", kind: "campus", people: "OCAD U students" },
  { slug: "george-brown", name: "George Brown College", short: "George Brown", city: "toronto", kind: "campus", people: "George Brown students" },
  { slug: "humber", name: "Humber Polytechnic", short: "Humber", city: "toronto", kind: "campus", people: "Humber students" },
  { slug: "toronto-pros", name: "Working in Toronto", short: "Toronto young professionals", city: "toronto", kind: "community", people: "young professionals in Toronto" },
  { slug: "toronto-rec", name: "Toronto rec league or sports club", short: "Toronto rec leagues", city: "toronto", kind: "community", people: "rec league players in Toronto" },
];

export const communityBySlug = (slug: string | null | undefined): Community | undefined => COMMUNITIES.find((c) => c.slug === slug);
export const isCommunity = (slug: unknown): slug is string => typeof slug === "string" && !!communityBySlug(slug);

/** Invite codes are 7 lowercase letters and digits without look-alikes (no 0/o, 1/l/i). */
export const INVITE_CODE_RE = /^[a-hjkmnp-z2-9]{7}$/;
