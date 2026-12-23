import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db, now } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { cleanLink, cleanMore, inputOf, draftOf, teaserOf, type More } from "@/lib/moreKinds";
import { countMore, exportMore, insertMore, moreCounts, moreOptions, prepareMore, readMore, saveMore, teasersFor } from "@/lib/postMore";
import { NO_FILTERS } from "@/lib/reelFilters";
import { reelsPage } from "@/lib/reels";
import { signup } from "@/lib/services";
import { deletePost, updateProfile } from "@/lib/social";
import { addItems, addSection } from "@/lib/pages";
import { addOwnGuide } from "@/lib/ownGuides";

const recipe = { title: "Weeknight chili", serves: "4", time: "35 min", ingredients: ["1 lb beef", "1 can beans"], method: ["Brown the beef.", "Simmer."], tips: "" };
const pan = { id: "pan1", name: "Cast iron pan", price: "$35", url: "shop.example.ca/pan" };

describe("what someone writes", () => {
  it("only takes normal, secure links", () => {
    expect(cleanLink("shop.ca/book?ref=me")).toBe("https://shop.ca/book?ref=me");
    for (const bad of ["javascript:alert(1)", "http://shop.ca", "data:text/html,x", "https://user:pw@shop.ca", "https://localhost/x", "https://127.0.0.1/x", "not a link", ""]) expect(cleanLink(bad), bad).toBeNull();
  });
  it("says what's wrong, drops empty rows, and treats nothing as nothing", () => {
    expect(cleanMore({ notes: "  ", items: [{ name: "", url: "" }] })).toBeNull();
    expect(cleanMore({ items: [{ name: "Pan", url: "javascript:x" }] })).toMatchObject({ error: /link for Pan/ });
    expect(cleanMore({ items: [{ url: "shop.ca" }] })).toMatchObject({ error: /name/ });
    expect(cleanMore({ recipe: { title: "Chili", ingredients: ["x"], method: [] } })).toMatchObject({ error: /step/ });
    expect(cleanMore({ items: Array.from({ length: 11 }, () => pan) })).toMatchObject({ error: /up to 10/ });
  });
  it("two links never share an id, and earning needs a link", () => {
    const m = cleanMore({ items: [pan, pan], earns: true }) as More;
    expect(new Set(m.items.map((x) => x.id)).size).toBe(2);
    expect((cleanMore({ notes: "hi", earns: true }) as More).earns).toBe(false);
  });
  it("the button says what's inside, and editing changes nothing by itself", () => {
    const m = cleanMore({ notes: "n", recipe, items: [pan] }) as More;
    expect(teaserOf(m)).toBe("Weeknight chili, plus 1 link");
    expect(teaserOf({ ...m, recipe: null })).toBe("Where to buy it");
    expect(teaserOf({ ...m, title: "Shop it" })).toBe("Shop it");
    expect(cleanMore(inputOf(draftOf(m)))).toEqual(m);
  });
});

describe("on a post", () => {
  let n = 0;
  const join = async (name: string) => {
    const u = await signup({ email: `${name}${n++}@test.dev`, name, password: "test-pass-1" });
    const [r] = await (await db()).query("update users set review_status = 'ok' where id = $1 returning username", [u.id]);
    return { id: u.id, username: r.username as string };
  };
  const post = async (id: string, u: { id: string }) => (await db()).query("insert into posts (id, user_id, media_kind, media_url, caption, status, created_at) values ($1,$2,'video','https://x.test/a.mp4','hi','published',$3)", [id, u.id, now()]);
  beforeEach(freshDB);

  it("shows on the reel, opens for others, and only its author can change it", async () => {
    const [ann, bob] = [await join("ann"), await join("bob")];
    await post("p1", ann);
    await expect(saveMore(bob.id, "p1", { notes: "mine now" })).rejects.toThrow(/not found/i);
    expect(await saveMore(ann.id, "p1", { recipe, items: [pan] })).toEqual({ teaser: "Weeknight chili, plus 1 link" });
    const card = (await reelsPage(bob.id, { tab: "reels", filters: NO_FILTERS, city: "london" })).items.find((i) => i.key === "p1");
    expect(card?.kind === "post" && card.post.more).toBe("Weeknight chili, plus 1 link");
    const seen = await readMore(bob.id, "p1");
    expect(seen.more?.items[0]).toEqual({ ...pan, url: "https://shop.example.ca/pan", photo: null });
    expect(seen.stats).toBeUndefined();
    expect(await saveMore(ann.id, "p1", {})).toEqual({ teaser: null });
    expect(await teasersFor(["p1"])).toEqual({});
  });

  it("follows the post: hidden from blocked people, guests on personal accounts, and archived posts", async () => {
    const [ann, bob] = [await join("ann"), await join("bob")];
    await post("p1", ann);
    await saveMore(ann.id, "p1", { notes: "tips" });
    await expect(readMore("guest", "p1")).rejects.toThrow(/not found/i);
    await updateProfile(ann.id, { accountType: "business" });
    expect((await readMore("guest", "p1")).more?.notes).toBe("tips");
    await setBlock(ann.id, bob.username, true);
    await expect(readMore(bob.id, "p1")).rejects.toThrow(/not found/i);
    await (await db()).query("update posts set archived = true where id = 'p1'");
    await expect(readMore("guest", "p1")).rejects.toThrow(/not found/i);
    expect((await readMore(ann.id, "p1")).more?.notes).toBe("tips");
  });

  it("counts each person once a day, never the author, and keeps counts through an edit", async () => {
    const [ann, bob, cat] = [await join("ann"), await join("bob"), await join("cat")];
    await post("p1", ann);
    await saveMore(ann.id, "p1", { items: [pan] });
    for (const u of [bob, bob, cat, ann]) { await countMore(u.id, "p1", u.id); await countMore(u.id, "p1", u.id, "pan1"); }
    await countMore(bob.id, "p1", bob.id, "nope");
    await saveMore(ann.id, "p1", { notes: "new", items: [{ ...pan, price: "$30" }] });
    expect((await readMore(ann.id, "p1")).stats).toEqual({ opens: 2, taps: { pan1: 2 } });
    expect(await moreCounts(ann.id)).toEqual({ p1: { opens: 2, taps: 2 } });
    expect(await exportMore(ann.id)).toMatchObject([{ postId: "p1", notes: "new", opens: 2 }]);
  });

  it("refuses abuse and photos that aren't theirs", async () => {
    const ann = await join("ann");
    await post("p1", ann);
    await expect(saveMore(ann.id, "p1", { notes: "kill yourself" })).rejects.toThrow();
    await expect(saveMore(ann.id, "p1", { items: [{ ...pan, photo: "https://evil.test/x.jpg" }] })).rejects.toThrow(/photo/);
    expect(await teasersFor(["p1"])).toEqual({});
  });

  it("fills in from your own recipes and page products, and goes when the post goes", async () => {
    const [ann, bob] = [await join("ann"), await join("bob")];
    await updateProfile(ann.id, { accountType: "business" });
    const s = await addSection(ann.id, { kind: "products" });
    await addItems(ann.id, s.id, [{ title: "Cookbook", priceText: "$40", url: "https://ann.example.ca/book" }]);
    await addOwnGuide(ann.id, { kind: "recipe", title: "Soup", data: { ingredients: ["water"], method: ["boil"] } });
    const o = await moreOptions(ann.id);
    expect(o.products).toEqual([{ name: "Cookbook", price: "$40", url: "https://ann.example.ca/book", photo: null }]);
    expect(o.recipes.map((r) => r.title)).toEqual(["Soup"]);
    expect(await moreOptions(bob.id)).toEqual({ on: true, products: [], recipes: [] });
    await post("p1", ann);
    await insertMore("p1", (await prepareMore(ann.id, { notes: "x" }))!);
    await deletePost(ann.id, "p1");
    expect(await (await db()).query("select 1 from post_more")).toEqual([]);
  });

  it("stays quiet until the database update has run", async () => {
    const ann = await join("ann");
    await post("p1", ann);
    await (await db()).query("drop table post_more");
    expect(await moreOptions(ann.id)).toMatchObject({ on: false });
    expect(await readMore(ann.id, "p1")).toEqual({ on: false, more: null });
    expect(await moreCounts(ann.id)).toEqual({});
    expect(await exportMore(ann.id)).toEqual([]);
    await countMore("guest", "p1", "1.1.1.1").catch(() => {});
    await expect(saveMore(ann.id, "p1", { notes: "x" })).rejects.toThrow(/switched on/);
    expect((await reelsPage(ann.id, { tab: "reels", filters: NO_FILTERS, city: "london" })).items.length).toBeGreaterThan(0);
    await deletePost(ann.id, "p1");
  });
});
