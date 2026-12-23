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

describe("Lively's own pages", () => {
  it("only links to pages and settings that exist", () => {
    const source = (dir: string): string => fs.readdirSync(dir, { withFileTypes: true }).map((f) => (f.isDirectory() ? source(path.join(dir, f.name)) : f.name.endsWith(".tsx") ? fs.readFileSync(path.join(dir, f.name), "utf8") : "")).join("\n");
    const code = source("app/settings") + source("components");
    for (const p of APP_PAGES) {
      const [route, hash] = p.href.split("#");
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
