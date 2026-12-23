// Several accounts on one device, like Instagram. The account in use stays in the usual login cookie. The
// others wait in a second cookie the page's own code can't read, each with its own login, so switching
// needs no password and logging one out leaves the rest alone. Nothing records that the accounts belong together.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AppError } from "./errors";
import { pauseAlerts } from "./push";
import { logout, userFromSession, type PublicUser } from "./services";
import { cookieOptions, SESSION_COOKIE } from "./session";

export const ACCOUNTS_COOKIE = "ldp_accounts";
export const MAX_ACCOUNTS = 5;

interface Signed { token: string; user: PublicUser }
export interface Here { current: Signed | null; others: Signed[] }
/** What the browser may know about an account signed in on it. */
export interface DeviceAccount { id: string; name: string; username: string; avatarUrl?: string; current: boolean }
/** Who was using the app and who is now, so the browser can keep what it stores for each apart. */
export interface Changed { ok: true; next: string; from: string | null; to: string | null; username?: string }

/** Everyone signed in on this device. Expired, suspended and repeated logins drop out. */
export async function accountsFrom(session: string | undefined, waiting: string | undefined): Promise<Here> {
  const tokens = [...new Set((waiting ?? "").split(".").filter((t) => /^[0-9a-f]{64}$/.test(t)))].filter((t) => t !== session).slice(0, MAX_ACCOUNTS);
  const [me, ...rest] = await Promise.all([session, ...tokens].map((t) => userFromSession(t)));
  const seen = new Set(me ? [me.id] : []);
  const others = rest.flatMap((user, i) => (user && !seen.has(user.id) && seen.add(user.id) ? [{ token: tokens[i], user }] : []));
  return { current: me && session ? { token: session, user: me } : null, others };
}

export async function accountsHere(): Promise<Here> {
  const jar = await cookies();
  return accountsFrom(jar.get(SESSION_COOKIE)?.value, jar.get(ACCOUNTS_COOKIE)?.value);
}

export function listAccounts({ current, others }: Here): DeviceAccount[] {
  const show = (u: PublicUser, now: boolean): DeviceAccount => ({ id: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl, current: now });
  return [...(current ? [show(current.user, true)] : []), ...others.map((o) => show(o.user, false))];
}

const everyone = (h: Here) => (h.current ? [h.current, ...h.others] : h.others);

export function assertRoom(h: Here) {
  if (everyone(h).length >= MAX_ACCOUNTS) throw new AppError(400, `You can stay signed in to ${MAX_ACCOUNTS} accounts on one device. Log out of one first.`);
}

/** After a password was accepted (or an account made): whoever was using the app stays signed in and waits. */
export async function addAccount(h: Here, added: Signed): Promise<Here> {
  const same = everyone(h).filter((a) => a.user.id === added.user.id);
  const keep = everyone(h).filter((a) => a.user.id !== added.user.id);
  if (keep.length >= MAX_ACCOUNTS) {
    await logout(added.token);
    assertRoom(h);
  }
  // Signing in again replaces the older login on this device.
  for (const s of same) await logout(s.token);
  if (h.current && h.current.user.id !== added.user.id) await pauseAlerts(h.current.token);
  return { current: added, others: keep };
}

/** Only ever to an account already signed in here. */
export async function switchAccount(h: Here, id: string): Promise<Here> {
  if (h.current?.user.id === id) return h;
  const to = h.others.find((o) => o.user.id === id);
  if (!to) throw new AppError(404, "That account was signed out on this device. Log in to it again.");
  // This phone's alerts belong to the account in use. They come back when you switch back.
  if (h.current) await pauseAlerts(h.current.token);
  return { current: to, others: everyone(h).filter((a) => a !== to) };
}

/** Log the current account out here. The next one signed in takes over, if there is one. */
export async function leaveAccount(h: Here): Promise<Here> {
  if (h.current) await logout(h.current.token);
  const [next, ...others] = h.others;
  return { current: next ?? null, others };
}

export async function leaveAll(h: Here): Promise<Here> {
  for (const a of everyone(h)) await logout(a.token);
  return { current: null, others: [] };
}

/** The answer to the browser, with both cookies set to match. */
export function answer(req: Request, was: Here, is: Here, next = is.current ? "/home" : "/") {
  const out: Changed = { ok: true, next, from: was.current?.user.id ?? null, to: is.current?.user.id ?? null, username: is.current?.user.username };
  const res = NextResponse.json(out);
  if (is.current) res.cookies.set(SESSION_COOKIE, is.current.token, cookieOptions(req));
  else res.cookies.delete(SESSION_COOKIE);
  if (is.others.length) res.cookies.set(ACCOUNTS_COOKIE, is.others.map((o) => o.token).join("."), cookieOptions(req));
  else res.cookies.delete(ACCOUNTS_COOKIE);
  return res;
}
