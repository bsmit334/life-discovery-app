import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { createPost, updateProfile } from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";
import { applyCreatorId, cleanEarningIds, cleanLinks, creatorDisclosure } from "@/lib/creatorEarn";
import { creatorIdsFor, creatorLinkTarget, creatorReach, recordPageVisit, saveCreatorLinks } from "@/lib/creators";
import { recordClick, referralStats } from "@/lib/affiliateServer";
import { getEarningIds } from "@/lib/creators";
import { login } from "@/lib/services";

describe("creator earning rules", () => {
  it("accepts plain ID parameters only, never link templates or other sites", () => {
    expect(cleanEarningIds({ viator: "?pid=P001&mcid=42", amazon: "tag=me-20", lego: "x=1", nope: "a=b" })).toEqual({ viator: "pid=P001&mcid=42", amazon: "tag=me-20" });
    expect(() => cleanEarningIds({ booking: "https://evil.example/{url}" })).toThrow(/Booking.com/);
    expect(() => cleanEarningIds({ getyourguide: "partner_id=<script>" })).toThrow();
  });

  it("adds the creator's ID only to that program's links", () => {
    const ids = { viator: "pid=P001&mcid=42" };
    expect(applyCreatorId("https://www.viator.com/tours/x?lang=en", ids)).toMatchObject({ url: "https://www.viator.com/tours/x?lang=en&pid=P001&mcid=42", affiliated: true, program: "viator" });
    expect(applyCreatorId("https://www.booking.com/hotel/x", ids)).toMatchObject({ url: "https://www.booking.com/hotel/x", affiliated: false });
    expect(applyCreatorId("https://instagram.com/me", ids)).toMatchObject({ url: "https://instagram.com/me", affiliated: false });
  });

  it("cleans links and writes the disclosure", () => {
    expect(cleanLinks([{ label: "", url: "https://www.tiktok.com/@me" }, { label: "", url: "" }])).toEqual([{ label: "tiktok.com", url: "https://www.tiktok.com/@me" }]);
    expect(() => cleanLinks([{ label: "x", url: "javascript:alert(1)" }])).toThrow(/https/);
    expect(() => cleanLinks(Array.from({ length: 9 }, (_, i) => ({ label: `l${i}`, url: `https://a.ca/${i}` })))).toThrow(/8/);
    expect(creatorDisclosure("me", ["https://instagram.com/me"])).toEqual([]);
    const d = creatorDisclosure("me", ["https://www.amazon.ca/dp/1"]);
    expect(d.join(" ")).toMatch(/may earn/);
    expect(d.join(" ")).toMatch(/Amazon Associate, @me earns/);
  });
});

describe("creator pages", () => {
  beforeEach(freshDB);

  it("only creators and businesses get a link list, and only creators get earning IDs", async () => {
    const p = await signup({ email: "p@test.dev", name: "Pat", password: "test-pass-1" });
    await expect(saveCreatorLinks(p.id, { links: [{ label: "Me", url: "https://me.ca" }] })).rejects.toThrow(/Creator or Business/);
    await updateProfile(p.id, { accountType: "business" });
    await expect(saveCreatorLinks(p.id, { earningIds: { amazon: "tag=x-20" } })).rejects.toThrow(/Creator accounts/);
    await updateProfile(p.id, { accountType: "creator", username: "pat.eats" });
    const out = await saveCreatorLinks(p.id, { links: [{ label: "TikTok", url: "https://www.tiktok.com/@pat" }, { label: "Tour I love", url: "https://www.viator.com/tours/abc" }], earningIds: { viator: "pid=P9" } });
    expect(out.links).toHaveLength(2);
    expect(await getEarningIds(p.id)).toEqual({ viator: "pid=P9" });
    expect((await creatorLinkTarget("pat.eats", 1))!.url).toBe("https://www.viator.com/tours/abc?pid=P9");
    expect((await creatorLinkTarget("pat.eats", 0))!.url).toBe("https://www.tiktok.com/@pat");
    expect(await creatorLinkTarget("pat.eats", 5)).toBeNull();
    expect((await creatorIdsFor("pat.eats"))!.ids).toEqual({ viator: "pid=P9" });
    // back to personal: the page goes private and links stop working
    await updateProfile(p.id, { accountType: "person" });
    expect(await creatorLinkTarget("pat.eats", 0)).toBeNull();
    expect(await creatorIdsFor("pat.eats")).toBeNull();
  });

  it("counts visits and taps as totals, and keeps creator taps out of Lively's referral numbers", async () => {
    const c = await signup({ email: "c@test.dev", name: "Cee", password: "test-pass-1" });
    const v = await signup({ email: "v@test.dev", name: "Vee", password: "test-pass-1" });
    await updateProfile(c.id, { accountType: "creator", username: "cee" });
    await saveCreatorLinks(c.id, { links: [{ label: "Stay", url: "https://www.booking.com/hotel/x" }], earningIds: { booking: "aid=777" } });
    await recordPageVisit("profile", c.id, c.id, null);
    await recordPageVisit("profile", c.id, c.id, null);
    await recordPageVisit("profile", c.id, c.id, v.id);
    await recordPageVisit("profile", c.id, c.id, c.id); // own visit
    const t = (await creatorLinkTarget("cee", 0))!;
    await recordClick({ url: t.url, program: "booking", affiliated: t.affiliated, src: "bio", creatorId: c.id, linkIndex: 0 });

    const t2 = await createUpload(c.id, "image/jpeg", 10);
    await writeLocal(t2.path, new Uint8Array([1, 2, 3]));
    const post = await createPost(c.id, { path: t2.path, caption: "Ramen", rightsConfirmed: true });
    await recordPageVisit("post", post.id, c.id, null);

    const r = await creatorReach(c.id, [{ label: "Stay", url: "https://www.booking.com/hotel/x" }]);
    expect(r.available).toBe(true);
    expect(r.pageVisits30).toEqual({ guests: 2, members: 1 });
    expect(r.linkClicks[0].clicks).toBe(1);
    expect(r.earningClicks).toEqual([{ program: "booking", clicks: 1 }]);
    expect(r.postGuests[post.id]).toBe(1);
    expect(JSON.stringify(r)).not.toContain(v.id);

    const { user: admin } = await login("admin@demo.local", "admin-test-pass");
    const stats = await referralStats(admin.id);
    expect(stats.programs.find((p) => p.id === "booking")!.clicks).toBe(0);
  });
});
