// Proving a business claim. Three free checks, all tied to details Lively already had for the place,
// never to details the claimant typed in:
//  1. Website: put a code on the website in the listing, and we look for it.
//  2. Work email: a code sent to an address at that same website's domain (only once email is set up).
//  3. Phone: an admin calls the number in the listing and hears the code read back.
// A passed check never approves anything by itself. An admin still does that.
import crypto from "node:crypto";
import { adminReviewClaim, tellAdmins, toClaim, type Claim } from "./business";
import { db } from "./db";
import { emailConfigured, sendEmail } from "./email";
import { AppError, missingTable } from "./errors";
import { limit } from "./rateLimit";
import { getActivity } from "./services";
import { fetchPublic, safeUrl, siteLabel } from "./sitephoto";
import type { Activity } from "./types";

const EMAIL_CODE_MINUTES = 30;
const EMAIL_CODE_TRIES = 5;
const MAX_PAGE_BYTES = 2_000_000;
const PAGE_TIMEOUT_MS = 8000;

/** Which checks this listing allows, from the details on the listing. */
export interface ProofOptions {
  /** Website in the listing, when it's the business's own (not a Facebook page or a city site). */
  website?: string;
  host?: string;
  /** The contact email is at the website's domain, and Lively can send email. */
  canEmail: boolean;
  /** The claimant wrote this listing themselves, so matching its details proves nothing. */
  ownDetails: boolean;
}
export type MyClaim = Claim & { options: ProofOptions };
export interface AdminClaim extends MyClaim {
  proven: boolean;
  /** Phone number on the listing: the one to call, not the one the claimant gave. */
  listingPhone?: string;
  /** Another member typed in the listing's details, so look them up before trusting them. */
  memberAdded: boolean;
  /** Listings that share this website, for example branches of a chain. */
  sameSite: number;
  emailMatches: boolean;
}

export const emailAtSite = (email: string, website?: string) => !!website && !!safeUrl(website) && email.toLowerCase().split("@").pop() === siteLabel(website).toLowerCase();

function optionsFor(c: Claim, a: Activity | null): ProofOptions {
  const website = a?.website && safeUrl(a.website) ? a.website : undefined;
  return { website, host: website && siteLabel(website), canEmail: emailConfigured() && emailAtSite(c.contactEmail, website), ownDetails: !!a?.submittedBy && a.submittedBy === c.userId };
}

/** Has any check passed that counts? */
export const provenBy = (c: Claim, o: ProofOptions) => !o.ownDetails && (c.siteVerified || c.emailVerified || c.phoneVerified);

const withOptions = async (c: Claim): Promise<MyClaim> => ({ ...c, options: optionsFor(c, await getActivity(c.activityId)) });
export const withProof = (claims: Claim[]) => Promise.all(claims.map(withOptions));

async function pendingClaim(claimId: string, userId?: string): Promise<{ row: Record<string, any>; claim: MyClaim }> {
  const [row] = await (await db()).query(
    "select c.*, a.title as activity_title from listing_claims c join activities a on a.id = c.activity_id where c.id = $1 and c.status = 'pending' and ($2::text is null or c.user_id = $2)",
    [claimId, userId ?? null],
  );
  if (!row) throw new AppError(404, "Claim not found.");
  return { row, claim: await withOptions(toClaim(row)) };
}

const passed = (c: Claim, how: string) => tellAdmins(`${c.businessName} proved their claim to ${c.activityTitle}`, `${how} Approve it in Admin if it looks right.`, `claim-proof:${c.id}`);

// ---------- 1. website ----------

/** Where the code is on a page, strongest first. Words on a page count, but could be a comment someone left. */
export function findCode(html: string, code: string): "tag" | "text" | null {
  const tag = (html.match(/<meta\b[^>]*>/gi) ?? []).some((m) => /\bname\s*=\s*["']?lively-verify["'\s]/i.test(m) && m.includes(code));
  return tag ? "tag" : html.includes(code) ? "text" : null;
}

type Get = (u: URL, init: RequestInit) => Promise<Response | null>;

async function read(get: Get, url: URL): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PAGE_TIMEOUT_MS);
  try {
    const res = await get(url, { signal: ctl.signal, cache: "no-store", headers: { "user-agent": "Mozilla/5.0 (compatible; LivelyClaimCheck/1.0)", accept: "text/html,text/plain" } });
    if (!res?.ok || !res.body) return "";
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    for (let size = 0; size < MAX_PAGE_BYTES; ) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
    }
    reader.cancel().catch(() => {});
    return Buffer.concat(chunks).toString("utf8");
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

/** Look for the claim's code on the listing's website: the linked page, the home page, or /lively-verify.txt. */
export async function checkWebsite(userId: string, claimId: string, get: Get = fetchPublic): Promise<MyClaim> {
  const { claim } = await pendingClaim(claimId, userId);
  const u = claim.options.website ? safeUrl(claim.options.website) : null;
  if (!u) throw new AppError(400, "This listing doesn't have its own website to check. We'll call the business instead.");
  if (claim.siteVerified) return claim;
  await limit("claim-site", userId, 10, 10);
  const [page, home, file] = await Promise.all([read(get, u), u.pathname === "/" ? "" : read(get, new URL("/", u)), read(get, new URL("/lively-verify.txt", u))]);
  const code = claim.siteCode;
  if (!code) throw new AppError(400, "This claim has no code. Cancel it and claim the listing again.");
  const found = [findCode(page, code), findCode(home, code)];
  const method = found.includes("tag") ? "tag" : file.trim() === code ? "file" : found.includes("text") ? "text" : null;
  if (!method) {
    throw new AppError(400, page || home
      ? `We opened ${claim.options.host} but couldn't find the code yet. Check that the change is published, then try again.`
      : `We couldn't open ${claim.options.host} just now. Try again in a few minutes.`);
  }
  await (await db()).query("update listing_claims set site_verified_at = now(), site_method = $2 where id = $1 and status = 'pending'", [claimId, method]);
  await passed(claim, `Their code is on ${claim.options.host}.`);
  return (await pendingClaim(claimId, userId)).claim;
}

// ---------- 2. work email ----------

const hashCode = (claimId: string, code: string) => crypto.createHash("sha256").update(`${claimId}|${code}`).digest("hex");

export async function sendClaimEmail(userId: string, claimId: string, send: typeof sendEmail = sendEmail): Promise<{ ok: true }> {
  const { claim } = await pendingClaim(claimId, userId);
  if (!claim.options.canEmail) throw new AppError(400, "We can only send a code to an address at the website on the listing.");
  await limit("claim-email", userId, 5, 60, "You've asked for a few codes already. Wait an hour and try again.");
  const code = String(crypto.randomInt(1_000_000)).padStart(6, "0");
  await (await db()).query(
    "update listing_claims set email_code_hash = $2, email_code_tries = 0, email_code_expires_at = now() + $3 * interval '1 minute' where id = $1 and status = 'pending'",
    [claimId, hashCode(claimId, code), EMAIL_CODE_MINUTES],
  );
  const sent = await send({
    to: claim.contactEmail,
    subject: `${code} is your Lively code for ${claim.activityTitle}`,
    text: `@${claim.username ?? (await username(userId))} on Lively says they run ${claim.activityTitle}, and gave this address to prove it.\n\nIf that's you, enter this code on your business dashboard: ${code}\n\nIt works for ${EMAIL_CODE_MINUTES} minutes. If it isn't you, don't share the code. Without it, nothing changes.`,
  });
  if (!sent) throw new AppError(502, "The email didn't go out. Try again later, or use your website instead.");
  return { ok: true };
}
const username = async (id: string) => (await (await db()).query("select username from users where id = $1", [id]))[0]?.username ?? "someone";

export async function checkClaimEmail(userId: string, claimId: string, codeRaw: string): Promise<MyClaim> {
  const { claim } = await pendingClaim(claimId, userId);
  if (claim.emailVerified) return claim;
  // Counting the try and reading the code happen together, so guesses can't be raced past the limit.
  const [r] = await (await db()).query(
    `update listing_claims set email_code_tries = email_code_tries + 1
      where id = $1 and status = 'pending' and email_code_hash is not null and email_code_expires_at > now() and email_code_tries < $2 returning email_code_hash`,
    [claimId, EMAIL_CODE_TRIES],
  );
  if (!r) throw new AppError(400, "That code has run out. Ask for a new one.");
  if (r.email_code_hash !== hashCode(claimId, String(codeRaw ?? "").replace(/\D/g, ""))) throw new AppError(400, "That isn't the code we sent.");
  await (await db()).query("update listing_claims set email_verified_at = now(), email_code_hash = null where id = $1", [claimId]);
  await passed(claim, `They have an email address at ${claim.options.host}.`);
  return (await pendingClaim(claimId, userId)).claim;
}

// ---------- 3. phone, and the admin's side ----------

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

/** Admin called the number on the listing and heard the right code. */
export async function adminPhoneChecked(adminId: string, claimId: string) {
  await requireAdmin(adminId);
  await pendingClaim(claimId);
  await (await db()).query("update listing_claims set phone_verified_at = now() where id = $1 and status = 'pending'", [claimId]);
}

export async function adminDecide(adminId: string, claimId: string, approve: boolean, note = "") {
  await requireAdmin(adminId);
  const { claim } = await pendingClaim(claimId);
  await adminReviewClaim(adminId, claimId, approve, note, provenBy(claim, claim.options));
}

/** Claims waiting for an admin, with everything needed to judge them. Null before the tables exist. */
export async function adminClaims(adminId: string): Promise<AdminClaim[] | null> {
  await requireAdmin(adminId);
  const d = await db();
  let rows;
  try {
    rows = await d.query(
      `select c.*, a.title as activity_title, u.username, u.email from listing_claims c join activities a on a.id = c.activity_id join users u on u.id = c.user_id
        where c.status = 'pending' order by (c.site_verified_at is null and c.email_verified_at is null and c.phone_verified_at is null), c.created_at limit 200`,
    );
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
  return Promise.all(rows.map(async (r) => {
    const c = toClaim(r);
    const a = await getActivity(c.activityId);
    const options = optionsFor(c, a);
    const [{ n }] = options.host
      ? await d.query("select count(*)::int as n from activities where status = 'published' and split_part(regexp_replace(lower(website), '^https?://(www\\.)?', ''), '/', 1) = $1", [options.host.toLowerCase()])
      : [{ n: 0 }];
    return { ...c, options, proven: provenBy(c, options), listingPhone: a?.phone, memberAdded: !!a?.submittedBy && a.submittedBy !== c.userId, sameSite: n, emailMatches: emailAtSite(c.contactEmail, options.website) };
  }));
}
