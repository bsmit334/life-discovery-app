import { cleanYear } from "@/lib/yearKinds";
import { occasionById } from "@/lib/occasions";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { APP_PAGES } from "@/lib/appPages";
import { setBlock } from "@/lib/blocks";
import { createBoard } from "@/lib/boards";
import { db } from "@/lib/db";
import { createPlan } from "@/lib/friends";
import { createGroup } from "@/lib/groupChats";
import { addOwnGuide } from "@/lib/ownGuides";
import { setFindable } from "@/lib/people";
import { matchScore, searchTerms, withoutCity } from "@/lib/search";
import { askedFor } from "@/lib/searchWhen";
import { todayIn } from "@/lib/cities";
import { addDays } from "@/lib/dates";
import { searchEverything, topHits, type Searcher } from "@/lib/searchAll";
import { addCustomBoardItem, saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";

const GUEST: Searcher = { id: "guest", guest: true };
type P = Awaited<ReturnType<typeof signup>>;
const join = (name: string) => signup({ email: `${name.toLowerCase().replace(/\W/g, "")}@test.dev`, name, password: "test-pass-1" });
const as = (u: P): Searcher => ({ id: u.id, guest: false });
const find = async (q: string, who: Searcher) => (await searchEverything(q, who, "london")).flatMap((g) => g.hits);
const titles = async (q: string, who: Searcher) => (await find(q, who)).map((h) => h.title);
const friends = async (a: P, b: P) => { await setFollow(a.id, b.username, true); await setFollow(b.id, a.username, true); };
async function post(u: P, caption: string, more: { archived?: boolean; status?: string } = {}) {
  const id = `p_${Math.random().toString(36).slice(2)}`;
  await (await db()).query("insert into posts (id, user_id, media_kind, media_url, caption, archived, status) values ($1,$2,'image','https://example.com/a.jpg',$3,$4,$5)", [id, u.id, caption, !!more.archived, more.status ?? "published"]);
  await (await db()).query("update users set review_status = 'ok' where id = $1", [u.id]);
  return id;
}

describe("matching", () => {
  const score = (q: string, title: string, also?: string[]) => matchScore(searchTerms(q), { title, also });
  it("puts exact names first, then beginnings, then words inside", () => {
    expect(score("guitar", "Guitar")).toBe(100);
    expect(score("guitars", "Guitar")).toBe(100);
    expect(score("gui", "Guitar")).toBeGreaterThan(score("gui", "Bass guitar"));
    expect(score("piano", "Guitar")).toBe(0);
    expect(score("change my password", "Reset your password", ["change password"])).toBe(0); // small words are dropped before scoring
  });
  it("ignores the city's own name unless that's all there is", () => {
    expect(withoutCity(["bar", "london"], "London")).toEqual(["bar"]);
    expect(withoutCity(["london"], "London")).toEqual(["london"]);
  });
});

describe("everyday phrases", () => {
  // 2026-12-23 is a Wednesday.
  const ask = (q: string) => askedFor(q, "2026-12-23", "London");
  it("reads the day and drops the words around it", () => {
    expect(ask("live music tonight")).toEqual({ terms: ["live", "music"], from: "2026-12-23", to: "2026-12-23" });
    expect(ask("Concerts this weekend")).toEqual({ terms: ["concert"], from: "2026-12-25", to: "2026-12-27" });
    expect(ask("hockey next weekend")).toEqual({ terms: ["hockey"], from: "2027-01-01", to: "2027-01-03" });
    expect(ask("things to do tomorrow in London")).toEqual({ terms: [], from: "2026-12-24", to: "2026-12-24", todo: true });
    expect(ask("what’s on tonight")).toEqual({ terms: [], from: "2026-12-23", to: "2026-12-23" });
    expect(ask("free things to do")).toEqual({ terms: ["free"], todo: true });
    expect(ask("things to do")).toEqual({ terms: ["thing"], todo: true });
    expect(ask("weekend in Montreal")).toEqual({ terms: ["weekend", "montreal"] });
  });
  it("leads with events on those days, or the next ones when there are none", async () => {
    await freshDB();
    const today = todayIn("london"), later = addDays(today, 20);
    const add = async (id: string, title: string, day: string, tag: string) => (await db()).query(
      "insert into city_events (id, title, category, tags, starts_on, source) values ($1,$2,'creative',$3::jsonb,$4,'curated')", [id, title, JSON.stringify([tag]), day]);
    await (await db()).query("delete from city_events");
    await add("zz_1", "Zebra Quartet", today, "music");
    await add("zz_2", "Zebra Giggles", today, "comedy");
    await add("zz_3", "Zebra Finals", later, "sports");
    const keys = async (q: string) => topHits(await searchEverything(q, GUEST, "london")).map((h) => h.key);
    expect((await keys("concerts tonight"))[0]).toBe("event:zz_1");
    expect(await keys("concerts tonight")).not.toContain("event:zz_2");
    expect((await keys("things to do tonight")).slice(0, 2).sort()).toEqual(["event:zz_1", "event:zz_2"]);
    expect(await keys("zebra finals tonight")).toContain("event:zz_3");
    const quiet = await keys("things to do tomorrow");
    expect(quiet[0]).toBe("app:/events");
    expect(quiet.length).toBeGreaterThan(2); // a quiet day still leads somewhere
  });
});

describe("Lively's own pages", () => {
  it("only links to pages and settings that exist", () => {
    const source = (dir: string): string => fs.readdirSync(dir, { withFileTypes: true }).map((f) => (f.isDirectory() ? source(path.join(dir, f.name)) : f.name.endsWith(".tsx") ? fs.readFileSync(path.join(dir, f.name), "utf8") : "")).join("\n");
    const code = source("app/settings") + source("components");
    for (const p of APP_PAGES) {
      const [route, hash] = p.href.split("#");
      const occasion = route.match(/^\/occasions\/([\w-]+)$/)?.[1];
      if (occasion) { expect(occasionById(occasion), p.href).toBeDefined(); continue; }
      const year = route.match(/^\/recap\/(.+)$/)?.[1];
      if (year) { expect(cleanYear(year, "2027-01-01"), p.href).toBe(Number(year)); continue; }
      expect(fs.existsSync(path.join("app", route.split("?")[0], "page.tsx")), p.href).toBe(true);
      if (hash) expect(code.includes(`id="${hash}"`), p.href).toBe(true);
    }
  });
  it("names each page once", () => expect(new Set(APP_PAGES.map((p) => p.href)).size).toBe(APP_PAGES.length));
});

describe("searching the whole app", () => {
  let me: P, pal: P, stranger: P;
  beforeAll(async () => {
    await freshDB();
    [me, pal, stranger] = [await join("Mia Zorn"), await join("Pat Quill"), await join("Sam Vexley")];
    await friends(me, pal);
    await (await db()).query("update users set review_status = 'ok' where id = $1", [pal.id]);
  });
  const first = async (q: string, who = as(me)) => topHits(await searchEverything(q, who, "london"))[0];

  it("finds features by what people call them", async () => {
    expect((await first("change my password")).href).toBe("/forgot-password");
    expect((await first("who can see my board")).href).toBe("/settings#sharing");
    expect((await first("group chat")).href).toBe("/messages");
    expect((await first("What's on")).href).toBe("/events");
    expect((await first("food")).href).toBe("/food");
  });
  it("finds people, skills, careers, jobs, places and events", async () => {
    expect((await first("pat quill")).href).toBe(`/u/${pal.username}`);
    expect((await first("guitar")).href).toBe("/skills/guitar");
    expect((await first("electrician")).href).toMatch(/^\/careers\//);
    expect((await find("translators", as(me))).some((h) => h.href.startsWith("/careers/all?q="))).toBe(true);
    expect((await first("covent garden market")).href).toMatch(/^\/activity\//);
    const [e] = await (await db()).query("select id, title from city_events where status = 'published' and starts_on > current_date + 2 and id not like 'tor%' limit 1");
    expect((await find(e.title, as(me))).map((h) => h.key)).toContain(`event:${e.id}`);
  });
  it("only shows people for an @ search", async () => {
    expect((await find(`@${pal.username}`, as(me))).map((h) => h.group)).toEqual(["people"]);
  });
  it("shows members' pages and settings to members only, and admin tools to admins only", async () => {
    expect((await find("notifications", GUEST)).some((h) => h.href === "/notifications")).toBe(false);
    expect((await find("moderation", as(me))).some((h) => h.href === "/admin")).toBe(false);
    expect((await find("moderation", { ...as(me), admin: true })).some((h) => h.href === "/admin")).toBe(true);
  });

  it("finds your own things, and nobody else can", async () => {
    await createBoard(me.id, { name: "Quokka board" });
    await addCustomBoardItem(me.id, { title: "Quokka spotting" });
    const plan = await createPlan(me.id, { title: "Quokka night" });
    await createGroup(me.id, { usernames: [pal.username], title: "Quokka crew" });
    await addOwnGuide(me.id, { kind: "recipe", title: "Quokka soup", data: { ingredients: ["water"], method: ["Boil it"] } });
    expect((await titles("quokka", as(me))).sort()).toEqual(["Quokka board", "Quokka crew", "Quokka night", "Quokka soup", "Quokka spotting"]);
    expect((await find("quokka night", as(me)))[0].href).toBe(`/plan/${plan.id}`);
    expect(await titles("quokka", as(pal))).toEqual(["Quokka crew"]); // only the chat they're in
    expect(await titles("quokka", as(stranger))).toEqual([]);
    expect(await titles("quokka", GUEST)).toEqual([]);
  });
  it("shows a saved place once", async () => {
    const [a] = (await find("covent garden market", as(stranger))).filter((h) => h.group === "places");
    await saveToBoard(stranger.id, a.key.slice("activity:".length));
    const after = (await find("covent garden market", as(stranger))).filter((h) => h.key === a.key);
    expect(after.map((h) => h.group)).toEqual(["yours"]);
  });
  it("shows a board to the people its owner chose", async () => {
    await createBoard(pal.id, { name: "Narwhal friends", visibility: "friends" });
    await createBoard(pal.id, { name: "Narwhal everyone", visibility: "public" });
    await createBoard(pal.id, { name: "Narwhal secret", visibility: "private" });
    expect((await titles("narwhal", as(me))).sort()).toEqual(["Narwhal everyone", "Narwhal friends"]);
    expect(await titles("narwhal", as(stranger))).toEqual(["Narwhal everyone"]);
    expect(await titles("narwhal", GUEST)).toEqual([]);
  });
  it("leaves out archived and hidden posts, private recipes, blocked people and people who left search", async () => {
    const author = await join("Ona Pell");
    await post(author, "Axolotl day at the café");
    await post(author, "Axolotl archived", { archived: true });
    await post(author, "Axolotl hidden", { status: "hidden" });
    const recipe = { kind: "recipe", data: { ingredients: ["water"], method: ["Boil it"] } };
    await addOwnGuide(author.id, { ...recipe, title: "Axolotl shared stew", shared: true });
    await addOwnGuide(author.id, { ...recipe, title: "Axolotl private stew" });
    await createBoard(author.id, { name: "Axolotl board", visibility: "public" });
    const open = ["Axolotl board", "Axolotl day at the café", "Axolotl shared stew"];
    expect((await titles("axolotl", as(me))).sort()).toEqual(open);
    expect(await titles("axolotl cafe", as(me))).toEqual(["Axolotl day at the café"]);
    expect(await titles("axolotl", GUEST)).toEqual([]); // guests only see public accounts
    await setFindable(author.id, false);
    expect(await titles("axolotl", as(me))).toEqual([]);
    expect(await titles("ona pell", as(me))).toEqual([]);
    await setFollow(author.id, me.username, true); // people they follow still find them
    expect((await titles("axolotl", as(me))).sort()).toEqual(open);
    await setFindable(author.id, true);
    await setBlock(author.id, me.username, true);
    expect(await titles("axolotl", as(me))).toEqual([]);
  });
  it("treats odd characters as plain text", async () => {
    for (const q of ["%", "'; drop table users; --", "\\", "(((", "a".repeat(500)]) await expect(searchEverything(q, as(me), "london")).resolves.toBeInstanceOf(Array);
  });
});
