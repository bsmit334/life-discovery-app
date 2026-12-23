import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup, allPublished } from "@/lib/services";
import { addNote, adminEvents, adminResolveEventReport, createEvent, deleteNote, deleteOwnEvent, eventNotes, getEvent, guessCategory, listEvents, reportEvent, setRsvp, todayInLondon } from "@/lib/cityEvents";
import { parseIcs, parseJsonLd, parseRss } from "@/lib/feeds";
import { MASTER_COUNT } from "@/lib/master";

const soon = (n: number) => { const d = new Date(`${todayInLondon()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

describe("feed parsers", () => {
  it("reads an iCalendar feed, with folded lines and exclusive all-day end dates", () => {
    const ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:abc-1\r\nSUMMARY:Jazz night at the\r\n  Tavern\r\nDTSTART:20270115T000000Z\r\nLOCATION:Richmond Tavern\\, Richmond St\r\nURL:https://example.org/jazz\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:abc-2\r\nSUMMARY:Craft fair\r\nDTSTART;VALUE=DATE:20270120\r\nDTEND;VALUE=DATE:20270122\r\nEND:VEVENT\r\nEND:VCALENDAR";
    const [a, b] = parseIcs(ics);
    expect(a.title).toBe("Jazz night at the Tavern");
    expect(a.startsOn).toBe("2027-01-14"); // midnight UTC is the evening before in London
    expect(a.venue).toBe("Richmond Tavern");
    expect(a.url).toBe("https://example.org/jazz");
    expect(b.startsOn).toBe("2027-01-20");
    expect(b.endsOn).toBe("2027-01-21");
  });
  it("reads RSS items as 30-day promotions", () => {
    const rss = `<rss><channel><item><title><![CDATA[Half-price wings]]></title><link>https://example.org/wings</link><guid>w1</guid><pubDate>Mon, 21 Dec 2026 15:00:00 GMT</pubDate><description>&lt;b&gt;Tuesdays&lt;/b&gt;</description></item></channel></rss>`;
    const [p] = parseRss(rss);
    expect(p).toMatchObject({ title: "Half-price wings", kind: "promotion", startsOn: "2026-12-21", endsOn: "2027-01-20", summary: "Tuesdays" });
  });
  it("reads schema.org events from JSON-LD", () => {
    const html = `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"MusicEvent","name":"Band &amp; Friends","startDate":"2027-02-05T20:00:00-05:00","url":"/e/1","location":{"@type":"Place","name":"Aeolian Hall","address":{"streetAddress":"795 Dundas St E","addressLocality":"London"}},"offers":{"price":"25"}}]}</script>`;
    const [e] = parseJsonLd(html, "https://example.org/events");
    expect(e).toMatchObject({ title: "Band & Friends", startsOn: "2027-02-05", venue: "Aeolian Hall", address: "795 Dundas St E, London", url: "https://example.org/e/1", priceText: "$25" });
  });
  it("guesses a sensible category", () => {
    expect(guessCategory("Yuk Yuk's stand-up comedy")).toBe("nightlife");
    expect(guessCategory("London Knights vs. Erie Otters")).toBe("movement");
    expect(guessCategory("London Collectibles Expo")).toBe("collecting");
  });
});

describe("What's on", () => {
  beforeEach(freshDB);

  it("seeds the researched events and the master list", async () => {
    const d = await db();
    const [{ n }] = await d.query<{ n: number }>("select count(*)::int as n from city_events where source = 'curated'");
    expect(n).toBeGreaterThan(100);
    const [{ m }] = await d.query<{ m: number }>("select count(*)::int as m from activities where id like 'mst\\_%' or id like 'osm\\_%' or id like 'idea\\_%' or id like 'fest\\_%'");
    expect(m).toBe(MASTER_COUNT);
    expect((await allPublished()).some((a) => a.category === "nightlife")).toBe(true);
  });

  it("members post events that go live, RSVP, add notes, and report", async () => {
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const bob = await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" });
    const e = await createEvent(alice.id, { title: "Pokémon league night", venue: "Mana Lounge", startsOn: soon(3), url: "manalounge.ca" });
    expect(e.status).toBe("published");
    expect(e.category).toBe("collecting");
    expect(e.url).toBe("https://manalounge.ca/");
    expect((await listEvents(bob.id)).some((x) => x.id === e.id)).toBe(true);
    expect((await getEvent(e.id, bob.id))!.going).toBe(0); // only the poster is going, and one person isn't shown as a number
    expect((await getEvent(e.id, alice.id))!.going).toBe(1);

    expect((await setRsvp(bob.id, e.id, "interested"))!.myRsvp).toBe("interested");
    expect((await listEvents(bob.id, { mine: true })).map((x) => x.id)).toContain(e.id);

    const notes = await addNote(bob.id, e.id, { kind: "meetup", text: "Anyone want to go together? Meet at 6:45 out front." });
    expect(notes).toHaveLength(1);
    await expect(deleteNote(alice.id, notes[0].id)).rejects.toThrow(/Not found/);
    await reportEvent(alice.id, e.id, "spam", notes[0].id);

    // Bob can't delete Alice's event
    await expect(deleteOwnEvent(bob.id, e.id)).rejects.toThrow(/Not found/);
    await expect(createEvent(alice.id, { title: "Old", venue: "x", startsOn: "2020-01-01" })).rejects.toThrow(/passed/);
    await expect(createEvent(alice.id, { title: "Bad link", venue: "x", startsOn: soon(1), url: "javascript:alert(1)" })).rejects.toThrow(/web address/);
  });

  it("admins resolve reports by hiding the note or event", async () => {
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const [admin] = await (await db()).query("select id from users where role = 'admin'");
    const e = await createEvent(alice.id, { title: "Sketchy party", venue: "Somewhere", startsOn: soon(2) });
    await reportEvent(alice.id, e.id, "unsafe");
    await expect(adminEvents(alice.id)).rejects.toThrow(/Admins only/);
    const { reports } = await adminEvents(admin.id);
    expect(reports).toHaveLength(1);
    await adminResolveEventReport(admin.id, reports[0].id, true);
    expect((await listEvents(alice.id)).some((x) => x.id === e.id)).toBe(false);
    expect(await eventNotes(e.id, alice.id)).toHaveLength(0);
  });
});
