// Referral (affiliate) programs. Safe to import in the browser: no IDs or secrets live here.
//
// How it works: any link to a site that runs a referral program goes through /go, which adds
// our referral ID (from a Vercel environment variable, see lib/affiliateServer.ts), counts the
// tap (day, program, site, page; never who) and sends the person on. If no ID is set for that
// program yet, /go still forwards to the plain link, so nothing breaks before sign-up.
// /go only ever forwards to the program sites listed here, so it can't be used as an open redirect.

export type ProgramId = "ticketmaster" | "getyourguide" | "viator" | "booking" | "amazon" | "lego" | "indigo" | "udemy" | "coursera";

export interface Program {
  id: ProgramId;
  name: string;
  /** Sites this program pays on (a host matches the domain or any subdomain of it). */
  domains: string[];
  /** Vercel environment variable that holds our ID or tracking-link template. */
  env: string;
  network: string;
  /** Where Brenden applies. */
  signup: string;
  /** What to paste into the environment variable once approved. */
  setup: string;
  /** Typical terms, for the Admin page. Always check the contract in the network. */
  terms: string;
  /** Rough estimated earnings per tap, in cents (CAD), used only for the Admin estimate. */
  estCentsPerClick: number;
}

export const PROGRAMS: Program[] = [
  {
    id: "ticketmaster", name: "Ticketmaster", domains: ["ticketmaster.ca", "ticketmaster.com"], env: "AFFILIATE_TICKETMASTER", network: "Impact",
    signup: "https://developer.ticketmaster.com/partners/distribution-partners/affiliate-sign-up",
    setup: "In Impact, open Ticketmaster > Create a link, copy the tracking link and replace the page address at the end with {url}. Example: https://ticketmaster.evyy.net/c/1234567/264167/4272?u={url}",
    terms: "Commission set per market in the Impact contract (Canada included).", estCentsPerClick: 4,
  },
  {
    id: "getyourguide", name: "GetYourGuide", domains: ["getyourguide.com", "getyourguide.ca"], env: "AFFILIATE_GETYOURGUIDE", network: "GetYourGuide Partner Program",
    signup: "https://partner.getyourguide.com",
    setup: "Paste your partner ID as: partner_id=ABC123",
    terms: "Typically 8% of each booking, 31-day cookie.", estCentsPerClick: 8,
  },
  {
    id: "viator", name: "Viator", domains: ["viator.com"], env: "AFFILIATE_VIATOR", network: "Viator Partner Program",
    signup: "https://partnerresources.viator.com",
    setup: "Paste the parameters from one of your Viator links as: pid=P00123456&mcid=42383&medium=link",
    terms: "Typically 8% of each booking, 30-day attribution.", estCentsPerClick: 6,
  },
  {
    id: "booking", name: "Booking.com", domains: ["booking.com"], env: "AFFILIATE_BOOKING", network: "Booking.com Affiliate Partner Program (or Awin)",
    signup: "https://www.booking.com/affiliate-program/v2/index.html",
    setup: "Direct program: paste your affiliate ID as aid=1234567. Through Awin: paste the Awin deep link with {url} where the page address goes.",
    terms: "A share of Booking.com's commission on completed stays (tiered, about 25 to 40%).", estCentsPerClick: 5,
  },
  {
    id: "amazon", name: "Amazon.ca", domains: ["amazon.ca"], env: "AFFILIATE_AMAZON", network: "Amazon.ca Associates",
    signup: "https://associates.amazon.ca",
    setup: "Paste your store ID as: tag=lively0c-20",
    terms: "1 to 10% by category, 24-hour cookie. Needs sales within the first 180 days to stay approved.", estCentsPerClick: 2,
  },
  {
    id: "lego", name: "LEGO.com (Canada)", domains: ["lego.com"], env: "AFFILIATE_LEGO", network: "Rakuten Advertising",
    signup: "https://www.lego.com/en-ca/page/affiliate-program",
    setup: "In Rakuten, open LEGO Brand Retail (CA) > Links > Deep link, make a link for https://www.lego.com/en-ca and replace that address in it with {url}.",
    terms: "Commission on LEGO.com orders (excludes shipping and tax), set in the Rakuten contract.", estCentsPerClick: 4,
  },
  {
    id: "indigo", name: "Indigo", domains: ["indigo.ca"], env: "AFFILIATE_INDIGO", network: "CJ Affiliate",
    signup: "https://www.cj.com",
    setup: "Join CJ as a publisher, apply to Indigo in the CJ marketplace, then use the Deep Link generator and replace the page address with {url}.",
    terms: "About 5% of sales, 7-day cookie.", estCentsPerClick: 2,
  },
  {
    id: "udemy", name: "Udemy", domains: ["udemy.com"], env: "AFFILIATE_UDEMY", network: "Impact",
    signup: "https://www.udemy.com/affiliate/",
    setup: "In Impact, create a Udemy link and replace the page address at the end with {url}.",
    terms: "Commission per course sale, set in the Impact contract.", estCentsPerClick: 3,
  },
  {
    id: "coursera", name: "Coursera", domains: ["coursera.org"], env: "AFFILIATE_COURSERA", network: "Impact",
    signup: "https://www.coursera.org/about/affiliates",
    setup: "In Impact, create a Coursera link and replace the page address at the end with {url}.",
    terms: "Commission on paid courses and certificates, set in the Impact contract.", estCentsPerClick: 4,
  },
];

const BY_ID = new Map(PROGRAMS.map((p) => [p.id, p]));
export const programById = (id: string | null | undefined) => (id ? BY_ID.get(id as ProgramId) : undefined);

export function parseHttpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

/** The referral program a link belongs to, if any. */
export function programFor(raw: string): Program | undefined {
  const u = parseHttpUrl(raw);
  if (!u) return undefined;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  return PROGRAMS.find((p) => p.domains.some((d) => host === d || host.endsWith("." + d)));
}

/**
 * The href to put on an outbound link. Links to referral-program sites go through /go (so the
 * referral ID is added and the tap is counted); every other link is returned unchanged.
 * src says where the link was (e.g. "event", "activity"); a is the activity id, if any.
 */
export function outHref(raw: string, ctx: { src?: string; a?: string; creator?: string; post?: string } = {}): string {
  if (!raw || !programFor(raw)) return raw;
  const q = new URLSearchParams({ u: raw });
  if (ctx.src) q.set("s", ctx.src.slice(0, 24));
  if (ctx.a) q.set("a", ctx.a.slice(0, 64));
  if (ctx.creator) q.set("c", ctx.creator.slice(0, 24));
  if (ctx.post) q.set("p", ctx.post.slice(0, 64));
  return `/go?${q}`;
}

/** rel for an outbound link: referral links are marked sponsored, as search engines ask. */
export const outRel = (raw: string) => (programFor(raw) ? "sponsored noopener noreferrer" : "noopener noreferrer");

/** One short line shown next to referral links (Competition Bureau: disclose the connection). */
export const DISCLOSURE = "Lively may earn a small commission if you book or buy through these links. It doesn't change your price.";
export const AMAZON_DISCLOSURE = "As an Amazon Associate, Lively earns from qualifying purchases.";

// ---------- helpful search links (only shown once a program is switched on) ----------

export type LinkKind = "stays" | "tours" | "tickets" | "courses" | "books" | "gear";

const enc = encodeURIComponent;
const SEARCH: Record<LinkKind, { program: ProgramId; label: (q: string) => string; url: (q: string) => string }[]> = {
  stays: [{ program: "booking", label: () => "Places to stay (Booking.com)", url: (q) => `https://www.booking.com/searchresults.html?ss=${enc(q)}` }],
  tours: [
    { program: "getyourguide", label: () => "Tours & tickets (GetYourGuide)", url: (q) => `https://www.getyourguide.com/s/?q=${enc(q)}` },
    { program: "viator", label: () => "Tours & experiences (Viator)", url: (q) => `https://www.viator.com/searchResults/all?text=${enc(q)}` },
  ],
  tickets: [{ program: "ticketmaster", label: () => "Find tickets (Ticketmaster)", url: (q) => `https://www.ticketmaster.ca/search?q=${enc(q)}` }],
  courses: [
    { program: "coursera", label: () => "Courses on Coursera", url: (q) => `https://www.coursera.org/search?query=${enc(q)}` },
    { program: "udemy", label: () => "Courses on Udemy", url: (q) => `https://www.udemy.com/courses/search/?q=${enc(q)}` },
  ],
  books: [{ program: "indigo", label: () => "Books (Indigo)", url: (q) => `https://www.indigo.ca/search?q=${enc(q)}` }],
  gear: [{ program: "amazon", label: () => "Starter gear (Amazon.ca)", url: (q) => `https://www.amazon.ca/s?k=${enc(q)}` }],
};

const STORE_SEARCH: Record<"amazon" | "lego" | "indigo", (q: string) => string> = {
  amazon: (q) => `https://www.amazon.ca/s?k=${enc(q)}`,
  lego: (q) => `https://www.lego.com/en-ca/search?q=${enc(q)}`,
  indigo: (q) => `https://www.indigo.ca/search?q=${enc(q)}`,
};

/** Starter-kit items as store search links, limited to stores whose program is switched on. */
export function kitLinks(items: { label: string; query: string; store: "amazon" | "lego" | "indigo" }[], active: ProgramId[]) {
  const on = new Set(active);
  return items.filter((i) => on.has(i.store)).map((i) => ({ program: i.store as ProgramId, label: i.label, url: STORE_SEARCH[i.store](i.query) }));
}

/** Search links (kind -> what to search for), limited to programs that are switched on. */
export function searchLinks(queries: Partial<Record<LinkKind, string>>, active: ProgramId[]): { program: ProgramId; label: string; url: string }[] {
  const on = new Set(active);
  return (Object.entries(queries) as [LinkKind, string][])
    .filter(([, q]) => q && q.trim())
    .flatMap(([k, q]) => SEARCH[k].filter((s) => on.has(s.program)).map((s) => ({ program: s.program, label: s.label(q), url: s.url(q.trim()) })));
}
