import crypto from "node:crypto";
import { AppError } from "./errors";

export const MIN_PASSWORD = 8;
/** Very long passwords only make the server work harder, so they're refused. */
export const MAX_PASSWORD = 200;

// The passwords attackers try first (8+ characters, lower case).
const COMMON = new Set((
  "12345678 123456789 1234567890 11111111 00000000 87654321 88888888 12341234 11223344 password password1 password12 password123 passw0rd p@ssw0rd " +
  "qwertyui qwertyuiop qwerty12 qwerty123 1q2w3e4r 1q2w3e4r5t 1qaz2wsx abcd1234 abc12345 abcdefgh iloveyou iloveyou1 sunshine princess football " +
  "baseball superman trustno1 letmein1 welcome1 welcome123 whatever starwars computer michelle jennifer asdfghjk asdfasdf changeme changeme1 london123 toronto1 toronto123"
).split(" "));

export function checkPassword(password: string) {
  const p = String(password || "");
  if (p.length < MIN_PASSWORD) throw new AppError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  if (p.length > MAX_PASSWORD) throw new AppError(400, `Password can be up to ${MAX_PASSWORD} characters.`);
  if (COMMON.has(p.toLowerCase())) throw new AppError(400, "That password is one of the first ones people guess. Pick something else.");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate);
}

/** Compared against when nobody has that email. Matches no password. */
export const NO_ACCOUNT_HASH = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

// ---------- sessions ----------
// The database keeps only a hash of each login cookie, so a leaked copy of it can't be used to sign in.
export const hashSession = (token: string) => `h:${crypto.createHash("sha256").update(token).digest("hex")}`;

/** Where a cookie's session may be stored: hashed, or as-is for logins made before hashing (they expire
 * within 30 days). A stolen hash starts with "h:", so it never passes for one of those older cookies. */
export const sessionKeys = (token: string): string[] => (/^[0-9a-f]{64}$/.test(token) ? [hashSession(token), token] : []);
