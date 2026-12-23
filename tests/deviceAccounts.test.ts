import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined) }) }));
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: (f: unknown) => f }));

import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup, storedSession, userFromSession } from "@/lib/services";
import { getPushState, subscribe } from "@/lib/push";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { POST as deleteRoute } from "@/app/api/me/delete/route";
import { GET as listRoute, POST as switchRoute } from "@/app/api/accounts/route";

type Route = (req: Request, ctx: unknown) => Promise<Response>;
/** Calls a route the way a browser would, keeping its cookies. */
async function hit(route: Route, data?: unknown, headers: Record<string, string> = {}) {
  const res = await route(new Request("https://lively.test/api", { method: route === (listRoute as Route) ? "GET" : "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers }, body: data ? JSON.stringify(data) : undefined }), {});
  for (const c of res.headers.getSetCookie()) {
    const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)!;
    if (v) { expect(c).toContain("HttpOnly"); expect(c).toContain("Secure"); jar.set(k, v); } else jar.delete(k);
  }
  return { status: res.status, ...(await res.json()) };
}
const email = (n: string) => `${n.toLowerCase()}@test.dev`;
const make = (n: string) => signup({ email: email(n), name: n, password: "test-pass-1" });
const logIn = (n: string) => hit(loginRoute as Route, { email: email(n), password: "test-pass-1" });
const names = async () => ((await hit(listRoute as Route)).accounts as { name: string }[]).map((a) => a.name);
const sessions = async () => (await (await db()).query("select 1 from sessions")).length;

beforeEach(async () => { jar.clear(); await freshDB(); });

describe("several accounts on one device", () => {
  it("keeps the first account signed in when another is added, and switches both ways", async () => {
    const a = await make("Ann"), b = await make("Bo");
    expect(await logIn("Ann")).toMatchObject({ from: null, to: a.id });
    expect(await logIn("Bo")).toMatchObject({ from: a.id, to: b.id });
    expect(await names()).toEqual(["Bo", "Ann"]);
    expect(await hit(switchRoute as Route, { action: "switch", id: a.id })).toMatchObject({ status: 200, from: b.id, to: a.id });
    expect((await userFromSession(jar.get("ldp_session")))?.id).toBe(a.id);
    expect(await names()).toEqual(["Ann", "Bo"]);
    expect(JSON.stringify(await hit(listRoute as Route))).not.toContain("@test.dev");
  });

  it("only switches to accounts signed in here, and refuses other websites", async () => {
    const b = await make("Bo");
    await make("Ann");
    await logIn("Ann");
    expect((await hit(switchRoute as Route, { action: "switch", id: b.id })).status).toBe(404);
    await logIn("Bo");
    expect((await hit(switchRoute as Route, { action: "switch", id: b.id }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await hit(logoutRoute as Route, {}, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(await names()).toEqual(["Bo", "Ann"]);
  });

  it("logs out one account and moves to the next, or all of them", async () => {
    const a = await make("Ann");
    await make("Bo");
    await logIn("Ann"); await logIn("Bo");
    const gone = jar.get("ldp_session");
    expect(await hit(logoutRoute as Route)).toMatchObject({ next: "/home", to: a.id });
    expect(await userFromSession(gone)).toBeNull();
    expect(await names()).toEqual(["Ann"]);
    await logIn("Bo");
    expect(await hit(logoutRoute as Route, { all: true })).toMatchObject({ next: "/", to: null });
    expect(jar.size).toBe(0);
    expect(await sessions()).toBe(0);
  });

  it("doesn't list an account twice or leave its old login behind", async () => {
    await make("Ann"); await make("Bo");
    await logIn("Ann"); await logIn("Bo"); await logIn("Ann"); await logIn("Ann");
    expect(await names()).toEqual(["Ann", "Bo"]);
    expect(await sessions()).toBe(2);
  });

  it("holds five, and says so before making a sixth", async () => {
    for (const n of ["A1", "A2", "A3", "A4", "A5", "A6"]) await make(n);
    for (const n of ["A1", "A2", "A3", "A4", "A5"]) await logIn(n);
    expect(await logIn("A6")).toMatchObject({ status: 400 });
    expect(await sessions()).toBe(5);
    expect((await logIn("A1")).status).toBe(200);
    expect(await hit(signupRoute as Route, { email: "new@test.dev", name: "New", password: "test-pass-1", birthDate: "1995-01-01", acceptTerms: true })).toMatchObject({ status: 400 });
    expect(await (await db()).query("select 1 from users where email = 'new@test.dev'")).toEqual([]);
  });

  it("adds a brand-new account next to the current one", async () => {
    await make("Ann");
    await logIn("Ann");
    expect(await hit(signupRoute as Route, { email: "new@test.dev", name: "New", password: "test-pass-1", birthDate: "1995-01-01", acceptTerms: true })).toMatchObject({ status: 200, next: "/onboarding" });
    expect(await names()).toEqual(["New", "Ann"]);
  });

  it("drops expired logins and made-up cookies, and deleting an account moves to the next", async () => {
    const a = await make("Ann"); await make("Bo"); await make("Cy");
    await logIn("Ann"); await logIn("Bo"); await logIn("Cy");
    await (await db()).query("update sessions set expires_at = now() - interval '1 day' where user_id = $1", [a.id]);
    jar.set("ldp_accounts", `${jar.get("ldp_accounts")}.${"0".repeat(64)}.' or 1=1`);
    expect(await names()).toEqual(["Cy", "Bo"]);
    expect(await hit(deleteRoute as Route)).toMatchObject({ next: "/home", to: expect.any(String) });
    expect(await names()).toEqual(["Bo"]);
  });

  it("stops the old account's phone alerts when another takes over", async () => {
    const a = await make("Ann"); await make("Bo");
    await logIn("Ann");
    const s = await storedSession(jar.get("ldp_session")!);
    const e = crypto.createECDH("prime256v1");
    const sub = () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/1", keys: { p256dh: e.generateKeys().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } });
    await subscribe(a.id, s, sub());
    await logIn("Bo");
    expect((await getPushState(a.id, s)).on).toBe(false);
    await hit(switchRoute as Route, { action: "switch", id: a.id });
    await subscribe(a.id, s, sub()); // what the browser does by itself on the next page
    expect((await getPushState(a.id, s)).on).toBe(true);
    await hit(switchRoute as Route, { action: "switch", id: (await hit(listRoute as Route)).accounts[1].id });
    expect((await getPushState(a.id, s)).on).toBe(false);
  });
});
