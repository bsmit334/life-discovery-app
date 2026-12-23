import { afterEach, describe, expect, it, vi } from "vitest";
import { freshDB } from "./helpers";
import { cityToday } from "@/lib/dates";
import { genreMusic, newestReleases, readChart, readNewest, readSongs } from "@/lib/music";
import { ARTISTS, cleanTaste, FOLLOWED, GENRES, knownArtist, NO_TASTE, playsIn, releaseLine, suggestArtists } from "@/lib/musicKinds";
import { addCustomBoardItem, listBoard, signup } from "@/lib/services";
import { sectionPhoto } from "@/lib/photos";
import { GET } from "@/app/api/music/route";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
afterEach(() => vi.unstubAllGlobals());

const TODAY = "2026-12-23";
const entry = (id: number, title: string, date: string, o: { url?: string; art?: string } = {}) => ({
  "im:name": { label: title }, "im:artist": { label: "Someone" }, "im:releaseDate": { label: `${date}T00:00:00-07:00` },
  "im:image": [{ label: "https://is1-ssl.mzstatic.com/a/55x55bb.png" }, { label: o.art ?? "https://is1-ssl.mzstatic.com/a/170x170bb.png" }],
  id: { label: o.url ?? `https://music.apple.com/ca/album/x/${id}`, attributes: { "im:id": String(id) } },
});

describe("artists to try", () => {
  it("has a clear line, comparisons and one page each", () => {
    expect(new Set(ARTISTS.map((a) => a.slug)).size).toBe(ARTISTS.length);
    for (const g of GENRES) expect(ARTISTS.filter((a) => a.genre === g.id).length, g.id).toBeGreaterThanOrEqual(8);
    for (const a of ARTISTS) {
      expect(a.slug && a.name && a.why, a.name).toBeTruthy();
      expect(a.why, a.name).not.toMatch(/\.$/);
      expect(a.like.length, a.name).toBeGreaterThanOrEqual(2);
      expect(["", "London", "Toronto", "Ontario", "Canada"], a.name).toContain(a.from);
    }
  });
  it("puts artists close to the ones you love first, then your genres, then one surprise", () => {
    const s = suggestArtists({ genres: ["jazz"], loves: ["Frank Ocean"] }, TODAY);
    expect(s).toHaveLength(9);
    expect(s[0].reason).toContain("Because you like Frank Ocean");
    expect(s[0].artist.like).toContain("Frank Ocean");
    expect(s.at(-1)!.reason).toContain("Something different");
    expect(new Set(s.map((x) => x.artist.slug)).size).toBe(9);
    const jazz = suggestArtists({ genres: ["jazz", "metal"], loves: [] }, TODAY);
    expect(jazz.slice(0, -1).every((x) => ["jazz", "metal"].includes(x.artist.genre))).toBe(true);
    expect(["jazz", "metal"]).not.toContain(jazz.at(-1)!.artist.genre);
  });
  it("mixes genres before you pick, changes each day, and never suggests someone you already love", () => {
    const a = suggestArtists(NO_TASTE, TODAY), b = suggestArtists(NO_TASTE, "2026-12-24");
    expect(new Set(a.map((x) => x.artist.genre)).size).toBe(9);
    expect(a).toEqual(suggestArtists(NO_TASTE, TODAY));
    expect(a.map((x) => x.artist.slug)).not.toEqual(b.map((x) => x.artist.slug));
    for (let d = 10; d < 30; d++) expect(suggestArtists({ genres: ["indie"], loves: ["Big Thief"] }, `2026-12-${d}`).some((x) => x.artist.name === "Big Thief")).toBe(false);
    expect(suggestArtists({ genres: GENRES.map((g) => g.id), loves: [] }, TODAY)).toHaveLength(9);
  });
  it("uses a bigger name you love to pick your genres", () => {
    const s = suggestArtists({ genres: [], loves: ["Metallica", "Slipknot", "Iron Maiden"] }, TODAY);
    expect(s.filter((x) => x.artist.genre === "metal").length).toBeGreaterThanOrEqual(5);
    expect(knownArtist("drake")).toBe("Drake");
  });
  it("knows artists however they're typed, and drops anything odd a browser kept", () => {
    expect(knownArtist("frank ocean")).toBe("Frank Ocean");
    expect(knownArtist("Bjork")).toBe("Björk");
    expect(knownArtist("the beaches")).toBe("The Beaches");
    expect(knownArtist("nobody at all")).toBeUndefined();
    expect(cleanTaste({ genres: ["jazz", "jazz", "nope", 4], loves: [" SZA ", {}, ""] })).toEqual({ genres: ["jazz"], loves: ["SZA"] });
    expect(cleanTaste("junk")).toEqual(NO_TASTE);
  });
  it("only matches whole names to concerts", () => {
    expect(playsIn("Arkells: New Year's Eve", "Arkells")).toBe(true);
    expect(playsIn("Mongeese Night", "Geese")).toBe(false);
    expect(playsIn("PUP crawl", "PUP")).toBe(false);
  });
});

describe("releases from Apple Music", () => {
  it("reads the chart and only ever links to Apple", () => {
    const list = readChart({ feed: { entry: [entry(1, "Hello - EP", "2026-12-18"), entry(2, "Bad link", "2026-12-18", { url: "https://evil.test/album/2" }), entry(3, "Bad art", "2026-12-18", { art: "https://evil.test/a.png" })] } });
    expect(list.map((r) => r.id)).toEqual([1, 3]);
    expect(list[0]).toMatchObject({ title: "Hello", kind: "EP", date: "2026-12-18", art: "https://is1-ssl.mzstatic.com/a/400x400bb.jpg" });
    expect(list[1].art).toBe("");
    expect(readChart({ feed: { entry: entry(9, "Only one", "2026-12-18") } })).toHaveLength(1);
    expect(readChart({ feed: {} })).toEqual([]);
    expect(readChart(null as never)).toEqual([]);
  });
  it("sorts a genre into new, coming soon and popular", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => { asked.push(u); if (u.includes("topsongs")) throw new Error("busy"); return Response.json({ feed: { entry: [entry(1, "Old", "1987-08-03"), entry(2, "New", "2026-12-04"), entry(3, "Newer", "2026-12-18"), entry(4, "Later", "2027-02-19")] }, results: [] }); });
    const m = await genreMusic("rock", TODAY);
    expect(asked[0]).toContain("genre=21/");
    expect(m.fresh.map((r) => r.title)).toEqual(["Newer", "New"]);
    expect(m.soon.map((r) => r.title)).toEqual(["Later"]);
    expect(m.popular.map((r) => r.title)).toEqual(["Old", "New", "Newer"]);
    expect(releaseLine(m.soon[0], TODAY)).toMatch(/^Album · Out Feb\.? 19, 2027$/);
  });
  it("keeps each artist's newest release that's already out", () => {
    const a = ARTISTS.find((x) => x.apple)!;
    const row = (id: number, d: string, name = `R${id}`) => ({ wrapperType: "collection", artistId: a.apple, collectionId: id, collectionName: name, artistName: a.name, artworkUrl100: "https://is1-ssl.mzstatic.com/x/100x100bb.jpg", releaseDate: `${d}T07:00:00Z`, collectionViewUrl: `https://music.apple.com/ca/album/r/${id}` });
    expect(readNewest({ results: [{ wrapperType: "artist", artistId: a.apple }, row(1, "2024-01-01"), row(2, "2026-11-01"), row(3, "2027-05-01"), row(4, "2026-12-01", "R2 (Someone Remix) - Single")] }, TODAY)[a.slug].id).toBe(2);
    expect(readNewest({ results: [row(4, "2026-12-01", "Only (Live)")] }, TODAY)[a.slug].id).toBe(4);
  });
  it("points a song at the single or album it's on", () => {
    const song = { ...entry(77, "Tune", "2026-12-18", { url: "https://music.apple.com/ca/album/tune/500?i=77" }) };
    expect(readSongs({ feed: { entry: [song, { ...song, "im:releaseDate": undefined }] } })).toEqual([expect.objectContaining({ id: 500, title: "Tune", kind: "Song" })]);
  });
  it("asks about every artist at once, and knows nearly all of them", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => { asked.push(u); return Response.json({ results: [] }); });
    await newestReleases(TODAY);
    expect(asked.length).toBeLessThanOrEqual(3);
    expect(ARTISTS.filter((a) => !a.apple)).toEqual([]);
    expect(new Set(FOLLOWED.map((a) => a.slug)).size).toBe(FOLLOWED.length);
    const nums = FOLLOWED.flatMap((a) => a.apple ?? []);
    expect(new Set(nums).size).toBe(nums.length);
  });
  it("lets anyone ask, refuses unknown genres, and says so when Apple can't be reached", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    const ask = (g: string) => GET(new Request(`http://localhost/api/music?genre=${g}`), undefined);
    expect((await ask("polka")).status).toBe(404);
    const res = await ask("rock");
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain("Apple Music");
  });
});

it("saves music to the Life Board with its link", async () => {
  await freshDB();
  const u = await signup({ email: "m@test.dev", name: "M", password: "test-pass-1" });
  await addCustomBoardItem(u.id, { title: "Listen to PUP", theme: "music", links: ["https://music.apple.com/ca/album/x/1"] });
  await addCustomBoardItem(u.id, { title: "Odd", theme: "music", links: ["javascript:alert(1)"] });
  const board = await listBoard(u.id);
  expect(board.find((b) => b.title === "Listen to PUP")).toMatchObject({ theme: "music", isPrivate: true, links: ["https://music.apple.com/ca/album/x/1"] });
  expect(board.find((b) => b.title === "Odd")!.links).toEqual([]);
  expect(sectionPhoto("music", "Music")).toBeTruthy();
  expect(cityToday()).toMatch(/^\d{4}/);
});
