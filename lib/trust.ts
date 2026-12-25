// Trust basics: 18+ check, terms acceptance, email verification and password reset.
// Online these tables arrive with supabase/009_trust_survey.sql. Until it runs, signup and
// login keep working and the reset/verify screens say they aren't switched on yet.
import crypto from "node:crypto";
import { db } from "./db";
import { AppError } from "./errors";
import { FIRST_BIRTH_YEAR } from "./birthDate";
import { checkPassword, hashPassword } from "./password";
import { appUrl, emailConfigured, sendEmail } from "./email";

/** Bump when the privacy policy or terms change in a way people should re-accept. */
export const TERMS_VERSION = "2026-12-23.4"; // a date, then .2 for a second change the same day
export const MIN_AGE = 18;

const RESET_MINUTES = 60;
const VERIFY_DAYS = 7;
const MAX_LINKS_PER_HOUR = 3;

export const missingTable = (e: unknown) =>
  /does not exist|undefined_table|42P01/i.test(String((e as { message?: string })?.message ?? "") + String((e as { code?: string })?.code ?? ""));

/** Whole years between a YYYY-MM-DD birth date and today. */
export function ageOn(birthDate: string, today = new Date()): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return NaN;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return NaN;
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < mo || (today.getUTCMonth() + 1 === mo && today.getUTCDate() < d)) age--;
  return age;
}

/** Signup check. The birth date is only used here and never stored. */
export function checkSignupConsent(input: { birthDate?: unknown; acceptTerms?: unknown }, today = new Date()) {
  const birthDate = String(input.birthDate ?? "");
  const age = ageOn(birthDate, today);
  if (!Number.isFinite(age) || age < 0) throw new AppError(400, "Please enter your date of birth.");
  if (Number(birthDate.slice(0, 4)) < FIRST_BIRTH_YEAR) throw new AppError(400, `Please enter a birth year from ${FIRST_BIRTH_YEAR} onward.`);
  if (age < MIN_AGE) throw new AppError(403, `Lively is for adults ${MIN_AGE} and over.`);
  if (input.acceptTerms !== true) throw new AppError(400, "Please agree to the Terms and Privacy Policy to continue.");
}

const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

/** Record the 18+ confirmation and terms acceptance for a new account. Never throws on a missing table. */
export async function recordSignupConsent(userId: string) {
  try {
    await (await db()).query(
      `insert into user_trust (user_id, adult_confirmed_at, terms_version, terms_accepted_at) values ($1, now(), $2, now())
       on conflict (user_id) do update set adult_confirmed_at = now(), terms_version = $2, terms_accepted_at = now(), updated_at = now()`,
      [userId, TERMS_VERSION],
    );
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** True when a member signed up under an older version of the terms and should be shown the new one. */
export async function termsNoticeDue(userId: string): Promise<boolean> {
  const t = await trustStatus(userId);
  return t.available && t.termsVersion !== TERMS_VERSION;
}

/** "I agree" on the notice about updated terms. */
export async function acceptTerms(userId: string) {
  await (await db()).query(
    `insert into user_trust (user_id, terms_version, terms_accepted_at) values ($1, $2, now())
     on conflict (user_id) do update set terms_version = $2, terms_accepted_at = now(), updated_at = now()`,
    [userId, TERMS_VERSION],
  );
}

export interface TrustStatus {
  available: boolean;
  emailConfigured: boolean;
  emailVerified: boolean;
  adultConfirmed: boolean;
  termsVersion: string | null;
}

export async function trustStatus(userId: string): Promise<TrustStatus> {
  try {
    const [r] = await (await db()).query("select * from user_trust where user_id = $1", [userId]);
    return { available: true, emailConfigured: emailConfigured(), emailVerified: !!r?.email_verified_at, adultConfirmed: !!r?.adult_confirmed_at, termsVersion: r?.terms_version ?? null };
  } catch (e) {
    if (missingTable(e)) return { available: false, emailConfigured: emailConfigured(), emailVerified: false, adultConfirmed: false, termsVersion: null };
    throw e;
  }
}

async function issueToken(userId: string, kind: "verify" | "reset"): Promise<string | null> {
  const d = await db();
  const [{ n }] = await d.query("select count(*)::int n from auth_tokens where user_id = $1 and kind = $2 and created_at > now() - interval '1 hour'", [userId, kind]);
  if (n >= MAX_LINKS_PER_HOUR) return null;
  await d.query("delete from auth_tokens where expires_at < now() - interval '1 day'");
  const token = crypto.randomBytes(32).toString("base64url");
  const ms = kind === "reset" ? RESET_MINUTES * 60e3 : VERIFY_DAYS * 864e5;
  await d.query("insert into auth_tokens (token_hash, user_id, kind, expires_at) values ($1,$2,$3,$4)", [hashToken(token), userId, kind, new Date(Date.now() + ms).toISOString()]);
  return token;
}

/** Find an unused, unexpired token and mark it used. Returns the user id or null. */
async function redeemToken(token: string, kind: "verify" | "reset"): Promise<string | null> {
  if (!token || token.length < 20) return null;
  const rows = await (await db()).query(
    "update auth_tokens set used_at = now() where token_hash = $1 and kind = $2 and used_at is null and expires_at > now() returning user_id",
    [hashToken(token), kind],
  );
  return rows[0]?.user_id ?? null;
}

/** Send (or resend) the verification email. Returns what happened, for the UI. */
export async function sendVerificationEmail(userId: string): Promise<"sent" | "verified" | "not_configured" | "unavailable" | "too_many"> {
  const status = await trustStatus(userId);
  if (!status.available) return "unavailable";
  if (status.emailVerified) return "verified";
  if (!emailConfigured() && process.env.NODE_ENV === "production") return "not_configured";
  const [u] = await (await db()).query("select email, name from users where id = $1", [userId]);
  if (!u) throw new AppError(404, "Not found.");
  const token = await issueToken(userId, "verify");
  if (!token) return "too_many";
  const link = appUrl(`/verify-email?token=${token}`);
  const sent = await sendEmail({
    to: u.email,
    subject: "Confirm your email for Lively",
    text: `Hi ${u.name},\n\nTap the link below to confirm this is your email address. It works for ${VERIFY_DAYS} days.\n\n${link}\n\nIf you didn't sign up for Lively, you can ignore this email.`,
  });
  return sent || !emailConfigured() ? "sent" : "not_configured";
}

export async function verifyEmail(token: string): Promise<boolean> {
  try {
    const userId = await redeemToken(token, "verify");
    if (!userId) return false;
    await (await db()).query(
      `insert into user_trust (user_id, email_verified_at) values ($1, now())
       on conflict (user_id) do update set email_verified_at = coalesce(user_trust.email_verified_at, now()), updated_at = now()`,
      [userId],
    );
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** Always resolves the same way whether or not the email has an account, so the form can't be
 * used to find out who is signed up. */
export async function requestPasswordReset(emailRaw: string): Promise<{ ok: true; available: boolean }> {
  const email = String(emailRaw || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, "Please enter a valid email.");
  try {
    const d = await db();
    const [u] = await d.query("select id, name, email from users where email = $1", [email]);
    if (!u) return { ok: true, available: true };
    const token = await issueToken(u.id, "reset");
    if (!token) return { ok: true, available: true };
    const link = appUrl(`/reset-password?token=${token}`);
    await sendEmail({
      to: u.email,
      subject: "Reset your Lively password",
      text: `Hi ${u.name},\n\nSomeone (hopefully you) asked to reset your Lively password. Tap the link below to choose a new one. It works for ${RESET_MINUTES} minutes and only once.\n\n${link}\n\nIf you didn't ask for this, you can ignore this email. Your password stays the same.`,
    });
    return { ok: true, available: true };
  } catch (e) {
    if (missingTable(e)) return { ok: true, available: false };
    throw e;
  }
}

/** Set a new password from a reset link. Signs the person out everywhere else. */
export async function resetPassword(token: string, password: string): Promise<{ userId: string }> {
  checkPassword(password);
  let userId: string | null = null;
  try {
    userId = await redeemToken(String(token || ""), "reset");
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  if (!userId) throw new AppError(400, "This reset link has expired or was already used. Ask for a new one.");
  const d = await db();
  await d.transaction(async (tx) => {
    await tx.query("update users set password_hash = $2 where id = $1", [userId, hashPassword(password)]);
    await tx.query("delete from sessions where user_id = $1", [userId]);
    await tx.query("update auth_tokens set used_at = now() where user_id = $1 and kind = 'reset' and used_at is null", [userId]);
    // Getting the reset email proves they own the address.
    await tx.query(
      `insert into user_trust (user_id, email_verified_at) values ($1, now())
       on conflict (user_id) do update set email_verified_at = coalesce(user_trust.email_verified_at, now()), updated_at = now()`,
      [userId],
    );
  });
  return { userId };
}

export async function exportTrust(userId: string) {
  try {
    const d = await db();
    const [t] = await d.query("select adult_confirmed_at, terms_version, terms_accepted_at, email_verified_at from user_trust where user_id = $1", [userId]);
    const surveys = await d.query("select miss, usefulness, tried_new, main_benefit, improve, created_at from pilot_surveys where user_id = $1 order by created_at", [userId]);
    return { consent: t ?? null, pilotSurveys: surveys };
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}
