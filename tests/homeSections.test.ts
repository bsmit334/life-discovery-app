import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { FIRST_SECTIONS, homeMore } from "@/lib/homeMore";
import { sectionPicks, type SectionInput } from "@/lib/homeSections";
import { defaultPreferences, hasRealPhoto } from "@/lib/recommend";
import { allPublished, getFeed, signup } from "@/lib/services";
import { skillForActivity } from "@/lib/skills";
import type { Preferences } from "@/lib/types";

describe("section cards on Home", () => {
  let base: SectionInput, me = "";
  const picks = (o: Partial<SectionInput> = {}) => sectionPicks({ ...base, ...o });
  const prefs = (p: Partial<Preferences>) => ({ ...defaultPreferences(me), ...p });
  beforeAll(async () => {
    await freshDB();
    me = (await signup({ name: "Ann", email: "ann@example.com", password: "correct-horse-9" })).id;
    // Places to eat get their photos from their own websites, which tests don't fetch.
    const all = (await allPublished("london")).map((a) => (a.id.startsWith("eat_") ? { ...a, media: { ...a.media, kind: "image" as const, url: "https://example.com/a.jpg", mapTile: false } } : a));
    base = { feed: await getFeed(me, "london"), all, prefs: prefs({}), skip: new Set(), off: new Set(), shown: {}, seed: "a", month: 5 };
  });
  it("opens with hobbies and somewhere to eat, each with a real example", () => {
    const p = picks();
    expect(p.slice(0, 2).map((s) => s.id)).toEqual(["hobbies", "eat"]);
    const hobby = skillForActivity(p[0].example.activity.id)!;
    expect(p[0].href).toBe(`/skills?area=${hobby.area}`);
    expect(p[1].example.activity.id).toMatch(/^eat_/);
    expect(new Set(p.map((s) => s.example.activity.id)).size).toBe(p.length);
  });
  it("counts a place's own photo as real, even with a map behind it", () => {
    const map = { kind: "image" as const, emoji: "", gradient: "", url: "https://tile.openstreetmap.org/1/1/1.png", mapTile: true };
    expect(hasRealPhoto(map)).toBe(false);
    expect(hasRealPhoto({ ...map, site: { image: "https://example.com/room.jpg", label: "example.com", url: "https://example.com" } })).toBe(true);
  });
  it("picks a place to eat that fits what they like, and never a chain", () => {
    const sushi = picks({ prefs: prefs({ learned: { "topic:japanese": 3, "tag:japanese & sushi": 3 } }) }).find((s) => s.id === "eat")!;
    const a = base.all.find((x) => x.id === sushi.example.activity.id)!;
    expect(a.tags).toContain("japanese & sushi");
    expect(a.tags).not.toContain("chain");
  });
  it("moves on from an example they've seen, said no to, or have on the page", () => {
    const now = Date.now(), first = picks({ now })[1].example.activity.id;
    expect(picks({ now, shown: { [first]: now - 3600_000 } })[1].example.activity.id).not.toBe(first);
    expect(picks({ now, off: new Set([first]) })[1].example.activity.id).not.toBe(first);
    expect(picks({ now, skip: new Set([first]) })[1].example.activity.id).not.toBe(first);
  });
  it("leaves out a section with nothing to show, and side hustles unless they're into that", () => {
    expect(picks({ all: [], feed: base.feed.filter((r) => !/eat_/.test(r.activity.id)) }).map((s) => s.id)).not.toContain("eat");
    expect(picks().map((s) => s.id)).not.toContain("hustles");
    expect(picks({ prefs: prefs({ interests: ["career"] }) }).map((s) => s.id)).toContain("hustles");
  });
  it("keeps coming as you scroll, taking turns with events", async () => {
    const a = await homeMore(me, "london", { step: 0 }), b = await homeMore(me, "london", { step: 1 }), c = await homeMore(me, "london", { step: 2 });
    expect(a.section).toBeTruthy();
    expect(b.section).toBeNull();
    expect(c.section!.id).not.toBe(a.section!.id);
    expect(a.cards.map((x) => x.activity.id)).not.toContain(a.section!.example.activity.id);
    expect(FIRST_SECTIONS).toBe(3);
  });
});
