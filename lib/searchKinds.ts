// What a search of the whole app gives back. Shared by the server (lib/searchAll.ts) and the search boxes.
export type SearchGroupId = "app" | "people" | "places" | "events" | "yours" | "learn" | "posts" | "shared";

/** Order here breaks ties when two groups match equally well. */
export const SEARCH_GROUPS: { id: SearchGroupId; label: string }[] = [
  { id: "app", label: "In the app" },
  { id: "people", label: "People" },
  { id: "yours", label: "Yours" },
  { id: "places", label: "Places and ideas" },
  { id: "events", label: "Events" },
  { id: "learn", label: "Skills and careers" },
  { id: "posts", label: "Posts and videos" },
  { id: "shared", label: "Boards and guides" },
];

export interface SearchHit {
  /** What it is, so the same thing never shows twice. */
  key: string;
  group: SearchGroupId;
  title: string;
  /** What it is and what tells it apart ("Place · 123 Dundas St"). */
  sub: string;
  href: string;
  image?: string;
  /** Shown when there's no picture. */
  icon: string;
  /** People have round pictures. */
  person?: { name: string; username: string; avatarUrl?: string };
  score: number;
}
export interface SearchGroup { id: SearchGroupId; label: string; hits: SearchHit[] }

export const isSearchGroup = (v: unknown): v is SearchGroupId => SEARCH_GROUPS.some((g) => g.id === v);
export const searchHref = (q: string, group?: SearchGroupId) => `/discover?${new URLSearchParams({ q, ...(group && { in: group }) })}`;

/** Places stop at 120 and things read from the database at 40 of each kind, so there may be more. */
export const isCapped = (g: SearchGroup) => g.hits.length >= (g.id === "places" ? 120 : 40);
