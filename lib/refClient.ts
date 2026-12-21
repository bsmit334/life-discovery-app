// Browser-only helpers: remember the invite a visitor arrived through (for 30 days, on this
// device only), and where to send a brand-new member after the three onboarding questions.
import { INVITE_CODE_RE } from "./communities";

const REF_KEY = "lively_ref";
const AFTER_KEY = "lively_after_onboarding";
const DAYS = 30;

export function rememberRef(code: string | null | undefined, source?: string) {
  if (typeof window === "undefined" || !code || !INVITE_CODE_RE.test(code)) return;
  try {
    localStorage.setItem(REF_KEY, JSON.stringify({ code, source: source ?? "invite", at: Date.now() }));
  } catch {}
}

export function readRef(): { code: string; source: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ref");
    if (fromUrl && INVITE_CODE_RE.test(fromUrl)) return { code: fromUrl, source: "invite" };
    const v = JSON.parse(localStorage.getItem(REF_KEY) ?? "null");
    if (v && INVITE_CODE_RE.test(v.code) && Date.now() - Number(v.at) < DAYS * 864e5) return { code: v.code, source: String(v.source ?? "invite") };
  } catch {}
  return null;
}

export function clearRef() {
  try { localStorage.removeItem(REF_KEY); } catch {}
}

/** Pages a new member can be sent back to after onboarding (only these, only same-site). */
export const RETURN_PATH_RE = /^\/(plan\/[A-Za-z0-9_]+(\?code=[A-Za-z0-9_-]+)?|shared\/[A-Za-z0-9_]+(\?code=[A-Za-z0-9_-]+)?|s\/[a-z2-9]+|events\/[A-Za-z0-9_]+|activity\/[A-Za-z0-9_-]+|c\/[a-z-]+|invite)$/;

export function rememberAfterOnboarding(path: string) {
  if (!RETURN_PATH_RE.test(path)) return;
  try { localStorage.setItem(AFTER_KEY, path); } catch {}
}

export function takeAfterOnboarding(): string | null {
  try {
    const v = localStorage.getItem(AFTER_KEY);
    localStorage.removeItem(AFTER_KEY);
    return v && RETURN_PATH_RE.test(v) ? v : null;
  } catch {
    return null;
  }
}
