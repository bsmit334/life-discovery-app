import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { login, signup } from "@/lib/services";
import { addDeal, adminOfficial, adminRevokeClaim, claimListing, claimableSearch, liveDeals, myClaims, myListings, officialAccount, officialPlacesOf, withdrawClaim } from "@/lib/business";
import { adminClaims, adminDecide, adminPhoneChecked, checkClaimEmail, checkWebsite, emailAtSite, findCode, sendClaimEmail } from "@/lib/claimProof";
import { listNotifications } from "@/lib/notifications";

const SITE = "https://claimtest-gym.ca/london";
async function setup() {
  const owner = await signup({ email: "owner@test.dev", name: "Iron Gym", password: "test-pass-1" });
  const other = await signup({ email: "other@test.dev", name: "Other", password: "test-pass-1" });
  const { user: admin } = await login("admin@demo.local", "admin-test-pass");
  const [place] = await (await db()).query("select id, title from activities where status = 'published' and address is not null and submitted_by is null order by id limit 1");
  await (await db()).query("update activities set website = $2 where id = $1", [place.id, SITE]);
  const claim = (userId: string, contactEmail = "sam@claimtest-gym.ca") => claimListing(userId, { activityId: place.id, businessName: "Iron Gym", contactEmail, confirm: true });
  return { owner, other, admin, place, claim };
}
/** A pretend website: path -> page. Anything else is a 404. */
const site = (pages: Record<string, string>) => async (u: URL) => new Response(pages[u.pathname] ?? "", { status: u.pathname in pages ? 200 : 404 });

describe("proving a business claim", () => {
  beforeEach(freshDB);

  it("finds the code in a header tag or on the page, and knows which", () => {
    expect(findCode(`<meta name="lively-verify" content="lively-verify-1">`, "lively-verify-1")).toBe("tag");
    expect(findCode(`<meta name="description" content="lively-verify-1">`, "lively-verify-1")).toBe("text");
    expect(findCode("<p>nothing</p>", "lively-verify-1")).toBeNull();
    expect(emailAtSite("a@gym.ca", "https://www.gym.ca/x")).toBe(true);
    expect(emailAtSite("a@notgym.ca", "https://gym.ca")).toBe(false);
    expect(emailAtSite("a@facebook.com", "https://facebook.com/gym")).toBe(false);
  });

  it("the website code goes from claim to official account on the location", async () => {
    const { owner, other, admin, place, claim } = await setup();
    const c = await claim(owner.id);
    expect((await listNotifications(admin.id)).items[0].title).toMatch(/wants to claim/);
    await expect(checkWebsite(owner.id, c.id, site({ "/london": "<p>Hi</p>" }))).rejects.toThrow(/couldn't find the code/);
    await expect(checkWebsite(owner.id, c.id, site({}))).rejects.toThrow(/couldn't open/);
    await expect(checkWebsite(other.id, c.id, site({ "/london": c.siteCode }))).rejects.toThrow(/not found/i);
    expect((await adminClaims(admin.id))![0].proven).toBe(false);

    const ok = await checkWebsite(owner.id, c.id, site({ "/": `<footer>${c.siteCode}</footer>` }));
    expect([ok.siteVerified, ok.siteMethod]).toEqual([true, "text"]);
    expect((await adminClaims(admin.id))![0].proven).toBe(true);
    // Proof alone changes nothing until an admin approves.
    expect(await officialAccount(place.id, "guest")).toBeNull();

    const rival = await claim(other.id);
    const review = async () => (await (await db()).query("select review_status from users where id = $1", [owner.id]))[0].review_status;
    expect(await review()).toBe("new");
    await adminDecide(admin.id, c.id, true);
    expect(await review()).toBe("ok"); // a verified business skips the new-account check
    expect((await officialAccount(place.id, "guest"))!.username).toBe(owner.username);
    expect((await officialAccount(place.id, "guest"))!.accountType).toBe("business");
    expect((await officialPlacesOf(owner.id)).map((p) => p.id)).toEqual([place.id]);
    expect((await myClaims(other.id)).find((x) => x.id === rival.id)!.status).toBe("rejected");
    expect((await listNotifications(other.id)).items[0].title).toMatch(/couldn't confirm/);
    await expect(claim(other.id)).rejects.toThrow(/already managed/);
    expect((await claimableSearch(place.title)).some((x) => x.id === place.id)).toBe(false);
  });

  it("a code file must hold exactly the code", async () => {
    const { owner, claim } = await setup();
    const c = await claim(owner.id);
    await expect(checkWebsite(owner.id, c.id, site({ "/london": "x", "/lively-verify.txt": `not found: ${c.siteCode}` }))).rejects.toThrow();
    expect((await checkWebsite(owner.id, c.id, site({ "/lively-verify.txt": `${c.siteCode}\n` }))).siteMethod).toBe("file");
  });

  it("the work email code only goes to the listing's domain, and guesses run out", async () => {
    const { owner, other, claim } = await setup();
    process.env.BREVO_API_KEY = "x";
    process.env.EMAIL_FROM = "hi@lively.test";
    try {
      let mail = { to: "", subject: "" };
      const send = async (m: { to: string; subject: string }) => { mail = m; return true; };
      const outsider = await claim(other.id, "someone@gmail.com");
      await expect(sendClaimEmail(other.id, outsider.id, send)).rejects.toThrow(/address at the website/);
      const c = await claim(owner.id);
      await sendClaimEmail(owner.id, c.id, send);
      const code = mail.subject.slice(0, 6);
      expect(mail.to).toBe("sam@claimtest-gym.ca");
      const wrong = code === "000000" ? "111111" : "000000";
      for (let i = 0; i < 5; i++) await expect(checkClaimEmail(owner.id, c.id, wrong)).rejects.toThrow(/isn't the code/);
      await expect(checkClaimEmail(owner.id, c.id, code)).rejects.toThrow(/run out/);
      await sendClaimEmail(owner.id, c.id, send);
      expect((await checkClaimEmail(owner.id, c.id, mail.subject.slice(0, 6))).emailVerified).toBe(true);
    } finally {
      delete process.env.BREVO_API_KEY;
      delete process.env.EMAIL_FROM;
    }
  });

  it("only admins record a phone check, and nothing counts on a listing the claimant wrote", async () => {
    const { owner, admin, place, claim } = await setup();
    const c = await claim(owner.id);
    await expect(adminPhoneChecked(owner.id, c.id)).rejects.toThrow(/Admins only/);
    await expect(adminClaims(owner.id)).rejects.toThrow(/Admins only/);
    await adminPhoneChecked(admin.id, c.id);
    expect((await adminClaims(admin.id))![0].proven).toBe(true);
    await (await db()).query("update activities set submitted_by = $2 where id = $1", [place.id, owner.id]);
    expect((await adminClaims(admin.id))![0].proven).toBe(false);
    await expect(adminDecide(admin.id, c.id, true)).rejects.toThrow(/No check has passed/);
  });

  it("an official account can be removed or step down, and the location can be claimed again", async () => {
    const { owner, other, admin, place, claim } = await setup();
    const c = await claim(owner.id);
    await adminDecide(admin.id, c.id, true, "Met the owner");
    await addDeal(owner.id, place.id, { title: "Free first class" });
    const [row] = await adminOfficial(admin.id);
    await expect(adminRevokeClaim(other.id, row.claimId)).rejects.toThrow(/Admins only/);
    await adminRevokeClaim(admin.id, row.claimId, "Wrong location");
    expect(await officialAccount(place.id, "guest")).toBeNull();
    expect(await liveDeals(place.id)).toEqual([]);
    expect(await myListings(owner.id)).toEqual([]);

    const again = await claim(other.id);
    await adminDecide(admin.id, again.id, true, "Called them");
    await expect(withdrawClaim(owner.id, again.id)).rejects.toThrow(/not found/i);
    await withdrawClaim(other.id, again.id);
    expect(await officialAccount(place.id, "guest")).toBeNull();
    const waiting = await claim(owner.id);
    await withdrawClaim(owner.id, waiting.id);
    expect((await myClaims(owner.id)).some((x) => x.id === waiting.id)).toBe(false);
  });

  it("suspended accounts and blocks hide the official account", async () => {
    const { owner, other, admin, place, claim } = await setup();
    await adminDecide(admin.id, (await claim(owner.id)).id, true, "Known");
    const d = await db();
    await d.query("insert into user_blocks (blocker_id, blocked_id) values ($1,$2)", [other.id, owner.id]);
    expect(await officialAccount(place.id, other.id)).toBeNull();
    expect(await officialAccount(place.id, "guest")).not.toBeNull();
    await d.query("update users set suspended_at = now() where id = $1", [owner.id]);
    expect(await officialAccount(place.id, "guest")).toBeNull();
  });

  it("adding a place as a member doesn't make you its business", async () => {
    const { owner, place } = await setup();
    await (await db()).query("update activities set submitted_by = $2 where id = $1", [place.id, owner.id]);
    expect(await myListings(owner.id)).toEqual([]);
    await expect(addDeal(owner.id, place.id, { title: "Fake deal" })).rejects.toThrow(/listings you manage/);
  });
});
