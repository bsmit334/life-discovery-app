import { afterEach, expect, it, vi } from "vitest";
import { call } from "@/lib/client";

const at = { href: "", pathname: "/login", search: "" };
afterEach(() => { vi.unstubAllGlobals(); at.href = ""; });
const refuse = (error: string) => {
  vi.stubGlobal("window", { location: at });
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error }), { status: 401 }));
};

it("a wrong password stays on the log in page and says so", async () => {
  refuse("Email or password is incorrect.");
  await expect(call("/api/auth/login", { email: "a@example.com", password: "nope" })).rejects.toThrow("Email or password is incorrect.");
  expect(at.href).toBe("");
});

it("saving while signed out still goes to sign up", async () => {
  refuse("Please log in.");
  await expect(call("/api/board", { activityId: "x" })).rejects.toThrow("Sign up or log in");
  expect(at.href).toContain("/signup?next=");
});
