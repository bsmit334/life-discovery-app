// Texting a plan to a phone number. The text is written here and opens in the person's own Messages app, so it
// comes from them. The number stays on their phone: it's never sent to Lively, saved, or matched to an account.
import type { Who } from "./planInvites";

/** Everyone picked in the invite list. phones never leave the browser: see forServer. */
export interface Invitees extends Who { phones?: string[] }

/** What may go to the server. */
export const forServer = ({ people, groups }: Invitees): Who => ({ people, groups });

const digits = (s: string) => s.replace(/\D/g, "");
/** Someone typing a number rather than a name. */
export const looksLikePhone = (s: string) => /^[+\d\s().-]+$/.test(s.trim()) && digits(s).length >= 4;

/** A number ready to text, like +15195550123. Without a country code it's a Canadian or US number. */
export function readPhone(s: string): string | null {
  if (!/^[+\d\s().-]+$/.test(s.trim())) return null;
  const d = digits(s);
  if (s.trim().startsWith("+")) return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  if (d.length === 10) return `+1${d}`;
  return d.length === 11 && d[0] === "1" ? `+${d}` : null;
}

export const showPhone = (p: string) => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

/** The text itself: what, when, and where to answer. */
export function inviteText(plan: { title: string; planDate?: string; timeText?: string }, url: string): string {
  const day = plan.planDate && new Date(`${plan.planDate}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const when = [day, plan.timeText].filter(Boolean).join(", ");
  const what = `${plan.title}${when ? `: ${when}` : ""}`;
  return `${what}${/[.!?]$/.test(what) ? "" : "."} Are you in? Details and answer here, no account needed: ${url}`;
}

/** "?&body=" is the form both iPhones and Android phones read. */
export const smsHref = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`;
