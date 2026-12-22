import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { allPublished, getActivity, signup } from "@/lib/services";
import { listCareerPlans, saveCareerPlan } from "@/lib/plans";
import { ALL_GUIDES, guideFor } from "@/lib/guides";
import { programPlaces } from "@/lib/related";
import {
  EXERCISES, GOALS, KITS, LEVELS, MOVE_GROUPS, PROGRAMS, SOURCES, SPORTS,
  matchPrograms, programActivityId, programById, programByPlanId, programKeys, programPlanId, programProgress, programWeeks, weeklySets,
} from "@/lib/programs";

const EMOJI = /\p{Extended_Pictographic}/u;

describe("training programs", () => {
  it("are complete, unique and have no emojis", () => {
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
    expect(new Set(ALL_GUIDES.map((g) => g.id)).size).toBe(ALL_GUIDES.length);
    for (const p of PROGRAMS) {
      expect(JSON.stringify(p), p.id).not.toMatch(EMOJI);
      expect(p.weeks.length, p.id).toBeGreaterThanOrEqual(4);
      for (const list of [p.fit, p.skip, p.progress, p.test, p.why, p.sources, p.next]) expect(list.length, p.id).toBeGreaterThan(0);
      for (const s of p.sources) expect(SOURCES[s], `${p.id} source ${s}`).toBeTruthy();
      for (const n of p.next) { expect(programById(n), `${p.id} next ${n}`).toBeTruthy(); expect(n).not.toBe(p.id); }
      for (const r of p.related ?? []) expect(guideFor(r), `${p.id} related ${r}`).toBeTruthy();
    }
    for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https:\/\//);
    for (const e of Object.values(EXERCISES)) expect(MOVE_GROUPS).toContain(e.group);
  });

  it("only use moves, sessions and phases that exist", () => {
    for (const p of PROGRAMS) {
      const used = new Set<string>();
      for (const s of p.sessions) for (const m of s.moves) {
        expect(EXERCISES[m.ex], `${p.id} ${m.ex}`).toBeTruthy();
        if (typeof m.sets !== "string") expect(m.sets.length, `${p.id} ${s.id} ${m.ex}`).toBe(p.phases.length);
      }
      p.weeks.forEach((w, i) => {
        expect(p.phases[w.phase], `${p.id} week ${i + 1}`).toBeTruthy();
        if (i) expect(w.phase, `${p.id} week ${i + 1}`).toBeGreaterThanOrEqual(p.weeks[i - 1].phase);
        for (const d of w.days) if (typeof d === "string") { used.add(d); expect(p.sessions.some((s) => s.id === d), `${p.id} ${d}`).toBe(true); }
      });
      for (const s of p.sessions) expect(used.has(s.id), `${p.id} never uses ${s.id}`).toBe(true);
      const most = Math.max(...p.weeks.map((w) => w.days.length));
      expect(most, `${p.id} says ${p.days} days`).toBeLessThanOrEqual(p.days);
    }
  });

  it("never jump a long run more than about 10% past the last month's longest", () => {
    for (const id of ["faster-5k", "first-10k", "half-marathon"]) {
      const runs = programWeeks(programById(id)!).map((w) => Number(/([\d.]+) km/.exec(w.days.at(-1)!.detail ?? "")?.[1] ?? 0));
      runs.forEach((km, i) => {
        if (!i) return;
        const longest = Math.max(...runs.slice(Math.max(0, i - 4), i));
        expect(km / longest, `${id} week ${i + 1}: ${km} km after ${longest}`).toBeLessThanOrEqual(1.12);
      });
    }
  });

  it("give the muscle plans enough work for every big muscle, and not silly amounts", () => {
    for (const id of ["beginner-full-body", "upper-lower", "push-pull-legs", "lower-focus", "dumbbells-home"]) {
      const p = programById(id)!;
      const sets = new Map(weeklySets(p, p.phases.length - 1));
      for (const m of ["Legs", "Glutes and hamstrings", "Chest", "Back"] as const) expect(sets.get(m) ?? 0, `${id} ${m}`).toBeGreaterThanOrEqual(id === "lower-focus" ? 4 : 6);
      for (const [m, n] of sets) expect(n, `${id} ${m}`).toBeLessThanOrEqual(m === "Arms" ? 32 : 26);
    }
  });

  it("suggest something sensible for every goal and sport", () => {
    expect(matchPrograms({})).toEqual([]);
    expect(matchPrograms({ goal: "sport" })).toEqual([]);
    for (const g of GOALS.filter((x) => x.id !== "sport")) {
      expect(matchPrograms({ goal: g.id }).length, g.id).toBeGreaterThan(0);
      for (const l of LEVELS) for (const k of KITS) for (const days of [2, 3, 4, 5, 6]) for (const m of matchPrograms({ goal: g.id, level: l.id, kit: k.id, days })) expect(m.p.goals).toContain(g.id);
    }
    for (const s of SPORTS) expect(matchPrograms({ goal: "sport", sport: s.id })[0]?.p.sport, s.id).toBe(s.id);
    const best = (a: Parameters<typeof matchPrograms>[0]) => matchPrograms(a)[0].p.id;
    expect(best({ goal: "start", level: "new", days: 3, kit: "gym" })).toBe("beginner-full-body");
    expect(best({ goal: "start", level: "new", days: 2, kit: "gym" })).toBe("two-day");
    expect(best({ goal: "start", level: "new", days: 3, kit: "none" })).toBe("home-bodyweight");
    expect(best({ goal: "muscle", level: "some", days: 4, kit: "gym" })).toBe("upper-lower");
    expect(best({ goal: "muscle", level: "experienced", days: 6, kit: "gym" })).toBe("push-pull-legs");
    expect(best({ goal: "loosen" })).toBe("loosen-up");
  });
});

describe("following a program", () => {
  beforeEach(async () => { await freshDB(); });

  it("saves ticks for real sessions only, and tracks progress", async () => {
    const user = await signup({ email: "lift@test.dev", name: "A", password: "test-pass-1" });
    const p = programById("beginner-full-body")!;
    const keys = programKeys(p);
    await saveCareerPlan(user.id, programPlanId(p), { done: [keys[0], keys[1], "w99-9", "act-0"], notes: "Squat 40 kg" });
    const saved = (await listCareerPlans(user.id)).plans[programPlanId(p)];
    expect(programByPlanId(programPlanId(p))?.id).toBe(p.id);
    expect(saved.done).toEqual([keys[0], keys[1]]);
    expect(saved.notes).toBe("Squat 40 kg");
    const pr = programProgress(p, saved.done);
    expect(pr.done).toBe(2);
    expect(pr.next?.key).toBe(keys[2]);
    await expect(saveCareerPlan(user.id, "program-nope", { done: [] })).rejects.toThrow();
  });

  it("can be saved like any other idea, and only points to places to train", async () => {
    for (const p of PROGRAMS) expect((await getActivity(programActivityId(p)))?.title, p.id).toBe(p.title);
    for (const city of ["london", "toronto"] as const) {
      const all = await allPublished(city);
      const hockey = programPlaces(programById("hockey-off-ice")!, all, city);
      expect(hockey!.places.length).toBeGreaterThan(2);
      for (const p of PROGRAMS) for (const x of programPlaces(p, all, city)?.places ?? []) expect(x.title, p.id).not.toMatch(/knights|blue jays|raptors|stadium|repair/i);
    }
  });
});
