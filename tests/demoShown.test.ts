import { expect, it, vi } from "vitest";
vi.hoisted(() => { process.env.SHOW_DEMO_ACCOUNTS = "1"; });
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { getPost, getProfile, reelsFeed, searchAccounts } from "@/lib/social";

it("SHOW_DEMO_ACCOUNTS=1 brings the sample accounts back", async () => {
  await freshDB();
  const me = await signup({ email: "real@test.dev", name: "Real Person", password: "test-pass-1" });
  expect((await reelsFeed(me.id)).filter((p) => p.author.isDemo).length).toBeGreaterThan(20);
  expect((await searchAccounts("clay", me.id))[0].username).toBe("forestcityclay");
  expect((await getProfile("maya.makes", "guest"))!.stats.posts).toBeGreaterThan(0);
  expect(await getPost("pst_demo_7", me.id)).not.toBeNull();
});
