import { describe, expect, it } from "vitest";
import { IDEAS } from "@/lib/master";
import { ideaExtras, refineIdea, IDEA_TEXT } from "@/lib/ideas";
import { specificTags } from "@/lib/tags";
import type { Activity } from "@/lib/types";

const base = (id: string, category: Activity["category"]) => ({ id, category, summary: "x", howToBegin: [], media: { kind: "image", emoji: "", gradient: "", url: "https://images.unsplash.com/photo-demo" } }) as unknown as Activity;

describe("ideas", () => {
  it("every idea has a real description and a link to act on, in both cities", () => {
    for (const i of IDEAS) {
      expect(IDEA_TEXT[i.key]?.[0].length, i.key).toBeGreaterThan(60);
      for (const id of [`idea_${i.key}`, `tor_idea_${i.key}`]) {
        const x = ideaExtras(id)!;
        expect(x.cta.url, id).toMatch(/^https:\/\//);
        const a = refineIdea(base(id, i.category));
        expect(a.summary.length).toBeGreaterThan(60);
        expect(a.howToBegin.length).toBe(3);
        // never the random demo photo
        expect(a.media.url).toBeUndefined();
      }
    }
  });

  it("no research notes leak into where to start", () => {
    for (const i of IDEAS) {
      const a = refineIdea(base(`idea_${i.key}`, i.category));
      expect(a.summary, i.key).not.toMatch(/not confirmed|status unclear|\(check\)|not found locally|Places from OpenStreetMap/i);
    }
  });

  it("broad tags never link two things", () => {
    expect(specificTags(["skills", "trades", "indoor", "idea"])).toEqual(["trades"]);
    expect(specificTags(["pickleball", "outdoor", "free"])).toEqual(["pickleball"]);
  });
});
