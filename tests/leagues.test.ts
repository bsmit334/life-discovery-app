import { beforeEach, describe, expect, it } from "vitest";
import { cityOfId } from "@/lib/cities";
import { db } from "@/lib/db";
import { LEAGUES, LEAGUE_SPORTS, NEW_LEAGUES, filterLeagues, leagueCity, leaguesIn, leaguesLink, refineLeague, seedLeagues } from "@/lib/leagues";
import { allPublished, getActivity } from "@/lib/services";
import { WRONG_STOCK_PHOTO } from "@/lib/stockFixes";
import { freshDB } from "./helpers";

describe("rec leagues", () => {
  beforeEach(freshDB);

  it("has complete entries: one per league, a secure sign-up link, a sport and an area", () => {
    expect(new Set(LEAGUES.map((l) => l.id)).size).toBe(LEAGUES.length);
    expect(new Set(LEAGUES.map((l) => l.signup)).size).toBe(LEAGUES.length);
    for (const l of LEAGUES) {
      expect(l.signup, l.id).toMatch(/^https:\/\//);
      expect(l.sports.length, l.id).toBeGreaterThan(0);
      expect(l.areas.length, l.id).toBeGreaterThan(0);
      expect(cityOfId(l.id), l.id).toBe(leagueCity(l));
      expect(WRONG_STOCK_PHOTO.has(l.id), l.id).toBe(false);
      // Fees change every season: we link to them and never state one.
      expect(`${l.summary} ${l.where ?? ""} ${l.begin ?? ""}`, l.id).not.toMatch(/\$|—/);
    }
    for (const s of LEAGUE_SPORTS) expect(LEAGUES.some((l) => l.sports.includes(s.id)), s.id).toBe(true);
  });

  it("covers what people asked for, close to home", () => {
    const names = (sport: string, area: string) => filterLeagues(leaguesIn("toronto"), { sport, area, solo: true }).map((l) => l.name).join("|");
    expect(names("basketball", "Mississauga")).toMatch(/Brodie/);
    expect(names("hockey", "Mississauga")).toMatch(/LUG/);
    expect(names("hockey", "Mississauga")).toMatch(/Canlan/);
    expect(filterLeagues(leaguesIn("london"), { solo: true }).length).toBeGreaterThan(5);
  });

  it("shows every league in its own city only, with its checked photo and link", async () => {
    const tor = await allPublished("toronto");
    const ldn = await allPublished("london");
    for (const l of LEAGUES) {
      const [here, there] = leagueCity(l) === "toronto" ? [tor, ldn] : [ldn, tor];
      const a = here.find((x) => x.id === l.id);
      expect(a, l.id).toBeTruthy();
      expect(there.some((x) => x.id === l.id), l.id).toBe(false);
      expect(a!.title).toBe(l.name);
      expect(a!.website).toBe(l.signup);
      expect(a!.media.url).toContain(l.photo);
      expect(a!.media.mapTile).toBeFalsy();
      expect(a!.tags).toContain("rec-league");
    }
  });

  it("retires the old Toronto Sport & Social Club link, even on a database that has it", async () => {
    const d = await db();
    await d.query("update activities set website = 'https://www.tssc.ca', booking_url = 'https://www.tssc.ca' where id = 'tor_tssc'");
    expect(await seedLeagues(d)).toBe(true);
    const [row] = await d.query("select website, booking_url, source_url from activities where id = 'tor_tssc'");
    expect(JSON.stringify(row)).not.toContain("tssc.ca");
    expect((await getActivity("tor_tssc"))!.title).toMatch(/JAM Sports/);
    const [{ n }] = await d.query("select count(*)::int as n from activities where id like '%lg\\_%' and (id like 'lg\\_%' or id like 'tor\\_lg\\_%')");
    expect(n).toBe(NEW_LEAGUES.length); // seeding twice adds nothing
  });

  it("links idea pages to the right sport, and leaves other listings alone", () => {
    expect(leaguesLink("tor_idea_curling")?.href).toBe("/leagues?sport=curling");
    expect(leaguesLink("idea_rec-sports-leagues-soccer-volleyball-dodgeball-s")?.href).toBe("/leagues");
    expect(leaguesLink("lg_jffhl")?.href).toBe("/leagues");
    expect(leaguesLink("idea_knitting")).toBeNull();
    const other = { id: "ldn_boler", title: "Boler" } as never;
    expect(refineLeague(other)).toBe(other);
  });
});
