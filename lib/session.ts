import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { AppError, userFromSession, type PublicUser, type SessionUser } from "./services";

export const SESSION_COOKIE = "ldp_session";

/** Cookie options: Secure whenever the site is served over https (always, online). */
export function cookieOptions(req: Request) {
  return cookieOptionsFor(req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:");
}
/** The same where there's no request to look at (server actions). */
export function cookieOptionsFor(https: boolean) {
  return { httpOnly: true, sameSite: "lax" as const, secure: https, path: "/", maxAge: 30 * 86400 };
}

/** Looked up once per page load, however many parts of the page ask. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  return await userFromSession(jar.get(SESSION_COOKIE)?.value);
});

/** For pages: send logged-out users to /login and un-onboarded users to /onboarding. */
export async function requirePageUser(opts: { allowUnonboarded?: boolean; admin?: boolean; next?: string } = {}): Promise<PublicUser> {
  const u = await currentUser();
  if (!u) redirect(loginUrl(opts.next));
  if (opts.admin && u.role !== "admin") redirect("/home");
  if (!opts.allowUnonboarded && u.role !== "admin" && !u.onboarded) redirect("/onboarding");
  return u;
}

/** The login page, coming back to `next` (a path on this site) afterwards. */
export function loginUrl(next?: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** Who is looking at a public page. Signed-out visitors browse as a guest: they see the
 * same listings with default recommendations, and are asked to sign up only to save or post. */
export const GUEST_ID = "guest";
export async function pageViewer(): Promise<{ user: PublicUser | null; id: string }> {
  const u = await currentUser();
  if (u && u.role !== "admin" && !u.onboarded) redirect("/onboarding");
  return { user: u, id: u?.id ?? GUEST_ID };
}

export function sameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = req.headers.get("origin");
  if (!origin) return true; // not a browser: there are no cookies to abuse
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

/** Wrap an API handler: resolves the user (401 if missing) and maps AppErrors to JSON. */
export function api<C = unknown>(fn: (user: PublicUser, req: Request, ctx: C) => Promise<unknown> | unknown, opts: { public?: boolean } = {}) {
  return async (req: Request, ctx: C) => {
    try {
      // Browsers say where a request came from: refuse changes sent by any other website.
      if (!["GET", "HEAD"].includes(req.method) && !sameOrigin(req)) return NextResponse.json({ error: "That request came from another site." }, { status: 403 });
      const user = await currentUser();
      if (!user && !opts.public) return NextResponse.json({ error: "Please log in." }, { status: 401 });
      const out = await fn(user as PublicUser, req, ctx);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
    }
  };
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new AppError(400, "Invalid request body.");
  }
}
