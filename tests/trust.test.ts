import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: { to: string; subject: string; text: string }[] = [];
vi.mock("@/lib/email", async (orig) => {
  const real = await orig<typeof import("@/lib/email")>();
  return { ...real, emailConfigured: () => true, sendEmail: async (m: { to: string; subject: string; text: string }) => (sent.push(m), true) };
});

import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { exportMyData, login, signup, userFromSession } from "@/lib/services";
import {
  ageOn, checkSignupConsent, recordSignupConsent, requestPasswordReset, resetPassword, sendVerificationEmail, trustStatus, verifyEmail, TERMS_VERSION,
} from "@/lib/trust";
import { submitSurvey, surveyResults, surveyStatus } from "@/lib/survey";
import { adminAnalytics } from "@/lib/analytics";

const tokenFrom = (text: string) => /token=([A-Za-z0-9_-]+)/.exec(text)?.[1] ?? "";

describe("18+ and terms at signup", () => {
  const today = new Date("2026-12-20T12:00:00Z");
  it("computes age correctly around birthdays", () => {
    expect(ageOn("2008-12-20", today)).toBe(18);
    expect(ageOn("2008-12-21", today)).toBe(17);
    expect(ageOn("2008-02-30", today)).toBeNaN();
  });
  it("takes birth dates from 1900 onward only", () => {
    expect(() => checkSignupConsent({ birthDate: "1899-12-31", acceptTerms: true }, today)).toThrow(/1900 onward/);
    expect(() => checkSignupConsent({ birthDate: "0001-01-01", acceptTerms: true }, today)).toThrow();
    expect(() => checkSignupConsent({ birthDate: "1900-01-01", acceptTerms: true }, today)).not.toThrow();
  });
  it("blocks under-18s, missing dates and unticked terms", () => {
    expect(() => checkSignupConsent({ birthDate: "2008-12-21", acceptTerms: true }, today)).toThrow(/18 and over/);
    expect(() => checkSignupConsent({ birthDate: "", acceptTerms: true }, today)).toThrow(/date of birth/);
    expect(() => checkSignupConsent({ birthDate: "2000-01-01", acceptTerms: false }, today)).toThrow(/Terms/);
    expect(() => checkSignupConsent({ birthDate: "2000-01-01", acceptTerms: true }, today)).not.toThrow();
  });
});

describe("email verification and password reset", () => {
  beforeEach(async () => {
    sent.length = 0;
    await freshDB();
  });

  it("records consent without a birth date, and verifies email with a one-time link", async () => {
    const u = await signup({ email: "amy@test.dev", name: "Amy", password: "test-pass-1" });
    await recordSignupConsent(u.id);
    let t = await trustStatus(u.id);
    expect(t).toMatchObject({ available: true, adultConfirmed: true, emailVerified: false, termsVersion: TERMS_VERSION });
    expect(await sendVerificationEmail(u.id)).toBe("sent");
    const token = tokenFrom(sent[0].text);
    expect(sent[0].to).toBe("amy@test.dev");
    const [stored] = await (await db()).query("select token_hash from auth_tokens");
    expect(stored.token_hash).not.toContain(token); // only a hash is stored
    expect(await verifyEmail(token)).toBe(true);
    expect(await verifyEmail(token)).toBe(false); // single use
    t = await trustStatus(u.id);
    expect(t.emailVerified).toBe(true);
    expect(await sendVerificationEmail(u.id)).toBe("verified");
    const cols = await (await db()).query("select column_name from information_schema.columns where table_name in ('users','user_trust')");
    expect(cols.map((c) => c.column_name).join(",")).not.toMatch(/birth|dob/);
  });

  it("resets a password once, signs out other sessions, and doesn't reveal unknown emails", async () => {
    const u = await signup({ email: "ben@test.dev", name: "Ben", password: "test-pass-1" });
    const { token: session } = await login("ben@test.dev", "test-pass-1");
    expect(await requestPasswordReset("nobody@test.dev")).toEqual({ ok: true, available: true });
    expect(sent).toHaveLength(0);
    expect(await requestPasswordReset("BEN@test.dev")).toEqual({ ok: true, available: true });
    const token = tokenFrom(sent[0].text);
    await expect(resetPassword(token, "short")).rejects.toThrow(/8 characters/);
    await resetPassword(token, "newpassword2");
    expect(await userFromSession(session)).toBeNull();
    await expect(login("ben@test.dev", "test-pass-1")).rejects.toThrow();
    expect((await login("ben@test.dev", "newpassword2")).user.id).toBe(u.id);
    await expect(resetPassword(token, "another-pass3")).rejects.toThrow(/expired|already used/);
    await expect(resetPassword("x".repeat(43), "another-pass3")).rejects.toThrow(/expired|already used/);
    expect((await trustStatus(u.id)).emailVerified).toBe(true);
  });

  it("expired reset links don't work and link requests are rate limited", async () => {
    await signup({ email: "cat@test.dev", name: "Cat", password: "test-pass-1" });
    await requestPasswordReset("cat@test.dev");
    await (await db()).query("update auth_tokens set expires_at = now() - interval '1 minute'");
    await expect(resetPassword(tokenFrom(sent[0].text), "newpassword2")).rejects.toThrow(/expired/);
    for (let i = 0; i < 5; i++) await requestPasswordReset("cat@test.dev");
    expect(sent.length).toBe(3); // max 3 links an hour
  });
});

describe("pilot survey", () => {
  beforeEach(freshDB);

  it("is due after a few days, validates answers, and shows anonymous totals to admins only", async () => {
    const d = await db();
    const u = await signup({ email: "dee@test.dev", name: "Dee", password: "test-pass-1" });
    expect((await surveyStatus(u.id)).due).toBe(false);
    await d.query("update users set created_at = now() - interval '4 days' where id = $1", [u.id]);
    expect((await surveyStatus(u.id)).due).toBe(true);
    await expect(submitSurvey(u.id, { miss: "maybe", usefulness: 3, triedNew: "yes" })).rejects.toThrow();
    await expect(submitSurvey(u.id, { miss: "very", usefulness: 9, triedNew: "yes" })).rejects.toThrow();
    await submitSurvey(u.id, { miss: "very", usefulness: 4, triedNew: "yes", mainBenefit: "Found a climbing gym", improve: "More weekend ideas" });
    expect((await surveyStatus(u.id)).due).toBe(false);
    await expect(submitSurvey(u.id, { miss: "not", usefulness: 1, triedNew: "no" })).rejects.toThrow(/already/);

    const r = await surveyResults(28);
    if (!r.ready) throw new Error("not ready");
    expect(r.responses).toBe(1);
    expect(r.veryDisappointedPct).toBe(100);
    expect(r.avgUsefulness).toBe(4);
    expect(JSON.stringify(r.comments)).not.toMatch(/dee|Dee|usr_/);

    const [admin] = await d.query("select id from users where role = 'admin'");
    const a = await adminAnalytics(admin.id, 28);
    expect(a.ready && a.survey.ready && a.survey.responses).toBe(1);
    await expect(adminAnalytics(u.id, 28)).rejects.toThrow(/Admins only/);

    const exported = await exportMyData(u.id);
    expect((exported as { pilotSurveys?: unknown[] }).pilotSurveys).toHaveLength(1);
  });
});
