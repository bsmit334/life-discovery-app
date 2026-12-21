// Creators' own referral IDs. Safe to import in the browser: holds no IDs, only the rules.
//
// A creator pastes the IDs they already have with Viator, GetYourGuide, Booking.com or Amazon.ca.
// Links on their page and posts then carry the creator's ID, so the program pays the creator
// directly. Lively takes nothing and never adds its own ID to a creator's links.
import { parseHttpUrl, programFor, type ProgramId } from "./affiliate";
import type { ProfileLink } from "./types";

export interface CreatorProgram {
  id: ProgramId;
  name: string;
  signup: string;
  /** What to paste, with an example. */
  hint: string;
  example: string;
}

/** Programs that take plain link parameters, so a creator's ID can be added to any link. */
export const CREATOR_PROGRAMS: CreatorProgram[] = [
  { id: "viator", name: "Viator", signup: "https://partnerresources.viator.com/creator/", hint: "The pid and mcid from one of your Viator links.", example: "pid=P00123456&mcid=42383&medium=link" },
  { id: "getyourguide", name: "GetYourGuide", signup: "https://partner.getyourguide.com", hint: "Your partner ID.", example: "partner_id=ABC123" },
  { id: "booking", name: "Booking.com", signup: "https://www.booking.com/affiliate-program/v2/index.html", hint: "Your affiliate ID.", example: "aid=1234567" },
  { id: "amazon", name: "Amazon.ca", signup: "https://associates.amazon.ca", hint: "Your Amazon.ca store ID.", example: "tag=yourname-20" },
];
const CREATOR_IDS = new Set(CREATOR_PROGRAMS.map((p) => p.id));
export const isCreatorProgram = (id: string | undefined): id is ProgramId => !!id && CREATOR_IDS.has(id as ProgramId);

export type EarningIds = Partial<Record<ProgramId, string>>;

const PARAM = /^[A-Za-z0-9_]{1,24}=[A-Za-z0-9_.\-]{1,64}$/;

/** Clean what a creator typed: "pid=P1&mcid=2" style parameters only (no link templates). */
export function cleanEarningIds(input: unknown): EarningIds {
  const out: EarningIds = {};
  if (!input || typeof input !== "object") return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!isCreatorProgram(k)) continue;
    const raw = String(v ?? "").trim().replace(/^[?&]+/, "");
    if (!raw) continue;
    const parts = raw.split("&").filter(Boolean);
    if (parts.length > 4 || raw.length > 200 || !parts.every((x) => PARAM.test(x))) {
      const name = CREATOR_PROGRAMS.find((p) => p.id === k)!.name;
      throw new Error(`${name}: paste it like ${CREATOR_PROGRAMS.find((p) => p.id === k)!.example}`);
    }
    out[k] = parts.join("&");
  }
  return out;
}

/** Add a creator's ID to a link. Links to other sites, or programs they haven't set, come back unchanged. */
export function applyCreatorId(raw: string, ids: EarningIds): { url: string; program?: ProgramId; affiliated: boolean } {
  const p = programFor(raw);
  const u = parseHttpUrl(raw);
  if (!p || !u) return { url: raw, affiliated: false };
  const value = isCreatorProgram(p.id) ? ids[p.id] : undefined;
  if (!value) return { url: raw, program: p.id, affiliated: false };
  for (const part of value.split("&")) {
    const [k, v] = part.split("=");
    if (k && v) u.searchParams.set(k, v);
  }
  return { url: u.toString(), program: p.id, affiliated: true };
}

export const MAX_LINKS = 8;

/** Clean a creator's link-in-bio list: up to 8, https only, short labels. */
export function cleanLinks(input: unknown): ProfileLink[] {
  if (!Array.isArray(input)) return [];
  const out: ProfileLink[] = [];
  for (const x of input) {
    const url = String((x as ProfileLink)?.url ?? "").trim();
    const label = String((x as ProfileLink)?.label ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!url && !label) continue;
    if (!/^https:\/\/[^\s]+$/.test(url) || url.length > 500 || !parseHttpUrl(url)) throw new Error(`"${label || url}" needs a full link starting with https://`);
    out.push({ label: label || parseHttpUrl(url)!.hostname.replace(/^www\./, ""), url });
  }
  if (out.length > MAX_LINKS) throw new Error(`Up to ${MAX_LINKS} links.`);
  return out;
}

/** The disclosure line for a creator's links (Ad Standards: clear and next to the links). */
export function creatorDisclosure(username: string, links: string[], ids: EarningIds = {}): string[] {
  const programs = new Set(links.map((l) => programFor(l)?.id).filter(Boolean));
  const lines: string[] = [];
  if (programs.size || Object.keys(ids).length) lines.push(`Some links may be affiliate links: @${username} may earn if you book or buy. It doesn't change your price.`);
  if (programs.has("amazon") || ids.amazon) lines.push(`As an Amazon Associate, @${username} earns from qualifying purchases.`);
  return lines;
}
