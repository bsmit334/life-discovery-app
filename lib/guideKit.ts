// Post kit for creator guides: the frames to draw (Story 9:16, carousel 4:5) and a caption with
// hashtags, built only from the guide's own facts and the creator's words (no AI).
export type KitFormat = "story" | "slide";
export const KIT_SIZE: Record<KitFormat, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: "Story (9:16)" },
  slide: { w: 1080, h: 1350, label: "Carousel slide (4:5)" },
};

export interface KitGuide {
  id: string;
  title: string;
  intro: string;
  kind: "list" | "day";
  city: "london" | "toronto" | "any";
  sponsored: boolean;
  author: { username: string; name: string };
  stops: { title: string; note: string; time: string; address?: string; category: string; costText: string }[];
}

/** Frames in order: a cover, one per stop, and an end frame with the link. */
export const frameCount = (g: Pick<KitGuide, "stops">) => g.stops.length + 2;

/** The part of an address people recognise: the street, or the town for out-of-town places. */
export function area(address?: string): string {
  if (!address) return "";
  const parts = address.split(",").map((s) => s.trim()).filter(Boolean);
  return (parts[0] ?? "").slice(0, 48);
}

const CITY_TAGS: Record<string, string[]> = {
  london: ["londonontario", "ldnont", "londonont"],
  toronto: ["toronto", "torontolife", "the6ix"],
  any: ["ontario"],
};
const CATEGORY_TAGS: Record<string, (c: string) => string[]> = {
  food: (c) => [`${c}eats`, `${c}food`, "foodie"],
  travel: () => ["ontariotravel", "daytrip"],
  community: (c) => [`thingstodoin${c}`],
  nightlife: (c) => [`${c}nightlife`],
  creative: () => ["tryingnewthings"],
  movement: (c) => [`${c}fitness`, "getoutside"],
  collecting: () => ["hiddengems"],
};

export function hashtags(g: Pick<KitGuide, "city" | "stops" | "kind">): string[] {
  const short = g.city === "london" ? "ldnont" : g.city === "toronto" ? "toronto" : "ontario";
  const tags = [...CITY_TAGS[g.city]];
  const cats = [...new Set(g.stops.map((s) => s.category))];
  for (const c of cats) tags.push(...(CATEGORY_TAGS[c]?.(short) ?? []));
  tags.push(g.kind === "day" ? "dayplan" : "localguide", "thingstodo", "livelyapp");
  return [...new Set(tags)].slice(0, 12).map((t) => `#${t}`);
}

/** A ready-to-paste caption. Paid or gifted guides start with the disclosure, as Ad Standards expects. */
export function caption(g: KitGuide, url: string): string {
  const lines: string[] = [];
  if (g.sponsored) lines.push("#ad Paid partnership", "");
  lines.push(g.title);
  if (g.intro) lines.push("", g.intro.trim());
  lines.push("");
  g.stops.forEach((s, i) => {
    const where = area(s.address);
    const note = s.note.trim().split(/(?<=[.!?])\s/)[0]?.slice(0, 110) ?? "";
    lines.push(`${g.kind === "day" && s.time ? `${s.time}: ` : `${i + 1}. `}${s.title}${where ? ` (${where})` : ""}${note ? ` - ${note}` : ""}`);
  });
  lines.push("", `Save the full guide with maps, hours and links: ${url}`, "(link in bio)", "", hashtags(g).join(" "));
  return lines.join("\n");
}
