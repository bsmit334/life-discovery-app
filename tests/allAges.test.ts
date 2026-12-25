import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { cityOfId } from "@/lib/cities";
import { IDEA_TEXT_5 } from "@/lib/ideas/content5";
import { ideaExtras } from "@/lib/ideas";
import { allPublished } from "@/lib/services";
import { placesFor } from "@/lib/related";
import { CITIES } from "@/lib/cities";
import { SKILLS } from "@/lib/skills";
import { topicsOf } from "@/lib/topics";
import type { Activity } from "@/lib/types";

const KEYS = Object.keys(IDEA_TEXT_5);

describe("activities for every age", () => {
  let all: Record<"london" | "toronto", Activity[]>;
  beforeAll(async () => { await freshDB(); all = { london: await allPublished("london"), toronto: await allPublished("toronto") }; });
  const get = (city: "london" | "toronto", key: string) => all[city].find((a) => a.id === `${city === "toronto" ? "tor_" : ""}idea_${key}`)!;

  it("are listed in both cities, with a photo", () => {
    for (const city of ["london", "toronto"] as const) for (const k of KEYS) {
      expect(get(city, k), `${city} ${k}`).toBeTruthy();
      if (k !== "crokinole") expect(get(city, k).media.url, k).toContain("images.unsplash.com"); // Wikipedia's photo of the board
    }
  });

  it("are for everyone: nothing is labelled for women, girls or seniors, and an age is only a centre's own rule", () => {
    for (const city of ["london", "toronto"] as const) for (const k of KEYS) {
      const a = get(city, k);
      const words = `${a.title} ${a.summary.replace(/Seniors' Community Centre/g, "")}`;
      expect(words, k).not.toMatch(/\b(for (women|girls|ladies|seniors|men|boys)|the elderly|girls' night|girly|old people)\b/i);
    }
  });

  it("never send someone in one city to a page for the other", () => {
    for (const k of KEYS) {
      const urls = (id: string) => { const x = ideaExtras(id)!; return [x.cta, ...x.links].map((l) => l.url).join(" "); };
      expect(urls(`idea_${k}`), k).not.toMatch(/toronto\.ca|utoronto|torontolawn|locations\/toronto/);
      expect(urls(`tor_idea_${k}`), k).not.toMatch(/\blondon\.ca|uwo\.ca|london-bridge|locations\/london|lpl\.ca/);
    }
  });

  it("point at real places: cards at the older adult centre and bridge club, lawn bowling at the clubs", () => {
    const titles = (city: "london" | "toronto", k: string) => placesFor(get(city, k), all[city], 8, CITIES[city].name)?.places.map((p) => p.title).join(" | ") ?? "";
    expect(titles("london", "bridge-card-game")).toMatch(/London Bridge Centre/);
    expect(titles("london", "euchre")).toMatch(/Kiwanis Seniors/);
    expect(titles("london", "clubs-for-55-and-older")).toMatch(/Hamilton Road Seniors/);
    expect(titles("london", "lawn-bowling")).toMatch(/Lawn Bowling/);
    expect(titles("toronto", "lawn-bowling")).toMatch(/Lawn Bowling/);
  });

  it("the centres and the club belong to London and never show a stock photo", () => {
    for (const id of ["hob_kiwanis-seniors", "hob_hamilton-road-seniors", "hob_london-bridge-centre"]) {
      expect(cityOfId(id)).toBe("london");
      expect(all.london.find((a) => a.id === id)!.media.url ?? "", id).not.toContain("unsplash");
    }
  });

  it("beauty has its own kind of skill, not Home and car", () => {
    for (const id of ["makeup", "nail-art", "hair", "skincare", "braiding"]) expect(SKILLS.find((s) => s.id === id)?.area).toBe("beauty");
  });
});
