// Website photos for real places.
// For a place with its own website, we show the "link preview" image the site picked for
// sharing (its og:image), credited and linked back to the site. Admins can hide any of them
// (for example when a business asks), and the place falls back to its usual photo.
import { lookup } from "node:dns/promises";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { flagOn } from "./flags";
import type { Activity } from "./types";
import { fetchWikiPhotos, WIKI_TITLES } from "./wikiphotos";
import { WRONG_STOCK_PHOTO } from "./stockFixes";
import { eateryPhoto } from "./eateryPhotos";
import { hasListingPhoto, withListingPhoto } from "./listingPhotos";
import { LOST_WEBSITES, NO_WEBSITE_PHOTO, notAPhoto } from "./photoFilter";

const STALE_DAYS = 30;
const FETCH_TIMEOUT_MS = 10_000; // the page, then the start of its pictures
/** Sites where we found nothing before this moment are looked at again: until then we only read their sharing picture. */
const BETTER_FINDER = "2026-12-25T00:00:00Z";
const DUE = `(s.activity_id is null or s.fetched_at < now() - interval '${STALE_DAYS} days' or (s.status = 'none' and s.fetched_at < '${BETTER_FINDER}'))`
const MAX_HTML_BYTES = 400_000;

export interface SitePhoto { activityId: string; image: string; hidden: boolean }

/** The site's own host name, for the credit line ("Photo: goodlifefitness.com"). */
export const siteLabel = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
};

// City, government and social sites share one generic preview across many places, so skip them.
const GENERIC_HOSTS = /(^|\.)(london\.ca|ontario\.ca|canada\.ca|gc\.ca|facebook\.com|instagram\.com|linktr\.ee|google\.com)$/i;
// Listings with a website nobody else uses: chains and city pages would show the same photo everywhere.
// A window count is one pass over the table. Counting per row took 25 seconds and froze the app on every restart.
const UNIQUE_SITES = `(select id, title, website from (
    select id, title, website, status, count(*) over (partition by website) as same_site from activities where website is not null and website <> ''
  ) w where same_site = 1 and status = 'published')`;

/** Only fetch ordinary public https/http sites, never local or raw-IP addresses. */
export function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (GENERIC_HOSTS.test(h)) return null;
    if (u.port || u.username || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
    return u;
  } catch {
    return null;
  }
}

/** A picture's full https address, or null when it's plainly a logo, an icon or not a web picture. */
function pictureUrl(raw: string | undefined, pageUrl: string): string | null {
  if (!raw) return null;
  try {
    const abs = new URL(raw.trim().replace(/&amp;/g, "&").replace(/&#0?38;/g, "&"), pageUrl);
    if (abs.protocol === "http:") abs.protocol = "https:"; // the app is served over https
    if (abs.protocol !== "https:") return null;
    if (notAPhoto(abs.toString()) || /icon/i.test(abs.pathname.split("/").pop() ?? "")) return null; // logos look bad as a cover photo
    return abs.toString();
  } catch {
    return null;
  }
}
const attr = (tag: string, name: string) => new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag)?.slice(1).find((x) => x !== undefined);

/** Pull og:image (or twitter:image) out of a page's <head>. */
export function extractPreviewImage(html: string, pageUrl: string): string | null {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const found: Record<string, string> = {};
  for (const m of metas) {
    const key = (attr(m, "property") ?? attr(m, "name"))?.toLowerCase();
    const content = attr(m, "content");
    if (key && content && !found[key]) found[key] = content.trim();
  }
  return pictureUrl(found["og:image:secure_url"] || found["og:image"] || found["og:image:url"] || found["twitter:image"] || found["twitter:image:src"], pageUrl);
}

/** Widgets and shop badges that sit on many websites and show someone else's picture. */
const OTHER_PEOPLES = /tripadvisor|doordash|ubereats|skipthedishes|opentable|yelp|google|gstatic|facebook|fbcdn|instagram|gravatar|paypal|visa|mastercard|youtube|ytimg|vimeo|unsplash|shutterstock|istock|pexels|pixabay|adobe-?stock|gettyimages/i;
const NOT_THE_PLACE = /banner|button|(^|[^a-z])(btn|bg|pattern|texture|sprite|avatar|headshot|award|partner|sponsor|coupon|flyer|poster|menu|map|arrow|spacer|blank|loading|loader|gift-?card|app-?store|staff|team)([^a-z]|$)/i;
const THE_PLACE = /outside|exterior|store-?front|building|facade|inside|interior|dining|patio|front|location|studio|shop|room|bar/i;

/**
 * Photos on a business's own page, best first, for the many small sites that never set a sharing picture:
 * what the page tells search engines is its picture, then the photos on the page itself.
 */
export function pagePhotos(html: string, pageUrl: string): string[] {
  const said: string[] = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const things = [data].flat().flatMap((d) => (d && Array.isArray(d["@graph"]) ? d["@graph"] : [d]));
      for (const t of things) if (t && !/^(WebSite|WebPage|Person|Product|Article|ImageObject)$/.test(String(t["@type"]))) for (const p of [t.image].flat()) said.push(typeof p === "string" ? p : p?.url);
    } catch { /* many sites have broken data here */ }
  }
  for (const m of html.match(/<link\b[^>]*>/gi) ?? []) if (/image_src/i.test(attr(m, "rel") ?? "")) said.push(attr(m, "href") ?? "");
  const seen: { src: string; score: number }[] = [];
  const add = (src: string | undefined, words = "", at = 0) => {
    if (!src || !/\.(jpe?g|webp)(?![a-z])/i.test(src)) return; // photos are JPEG or WebP; PNGs on small sites are drawings and logos
    if (OTHER_PEOPLES.test(src) || NOT_THE_PLACE.test(`${src.split("/").pop()} ${words}`)) return;
    const small = /[-_](\d{2,4})x(\d{2,4})\.(jpe?g|webp)/i.exec(src);
    if (small && Number(small[1]) < 500) return;
    seen.push({ src, score: (THE_PLACE.test(`${src.split("/").pop()} ${words}`) ? 100 : 0) - at });
  };
  let at = 0;
  for (const m of html.match(/<img\b[^>]*>/gi) ?? []) {
    at++;
    const w = Number(attr(m, "width"));
    if (w && w < 300) continue;
    const biggest = (attr(m, "srcset") ?? attr(m, "data-srcset"))?.split(/,\s+/).map((x) => x.trim().split(/\s+/)).filter((x) => parseInt(x[1]) <= 1600).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0]?.[0];
    add(biggest ?? attr(m, "data-src") ?? attr(m, "data-lazy-src") ?? attr(m, "src"), attr(m, "alt"), at);
  }
  for (const m of html.matchAll(/background(?:-image)?\s*:[^;"'}]*url\((?:&quot;|["'])?([^)"']+?)(?:&quot;|["'])?\)/gi)) add(m[1], "", ++at);
  const all = [...said, ...seen.sort((a, b) => b.score - a.score).map((x) => x.src)];
  return [...new Set(all.map((x) => pictureUrl(x, pageUrl)).filter((x): x is string => !!x))];
}

/** Words that say what a business is, not which one it is. */
const COMMON = new Set("the and restaurant cafe coffee bar grill pizza kitchen house shop store bakery sushi thai indian chinese food foods family gym fitness studio club centre center toronto london ontario canada".split(" "));
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&#0?39;|&rsquo;|&#8217;|['’]/g, "");
/** Is this still the business's own site? Old web addresses get taken over by gambling pages and domain sellers. */
export function isTheirSite(html: string, name: string): boolean {
  const title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  if (/casino|betting|togel|gacor|jackpot|judi|domain (is )?for sale|buy this domain|parked|coming soon|account suspended|under construction/.test(title)) return false;
  const text = plain(html.replace(/https?:\/\/[^\s"'<>]+/g, " "));
  const words = plain(name).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const own = words.filter((w) => !COMMON.has(w));
  const need = own.length ? own : words;
  return !need.length || need.some((w) => text.includes(w));
}

/** Addresses inside a private network or on this machine, which a public web address should never point to. */
export function isPrivateIp(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, "");
  if (v.includes(":")) return v === "::" || v === "::1" || /^(fc|fd|fe[89ab]|ff)/.test(v);
  const [a, b] = v.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168);
}

/** Fetch a page a member or business linked to. Every hop is checked, so a redirect can't lead inside our own network. */
export async function fetchPublic(start: URL, init: RequestInit, hops = 4): Promise<Response | null> {
  let u: URL | null = start;
  for (let i = 0; i <= hops && u; i++) {
    const ips = await lookup(u.hostname, { all: true });
    if (!ips.length || ips.some((x) => isPrivateIp(x.address))) return null;
    const res: Response = await fetch(u, { ...init, redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const to = res.headers.get("location");
    await res.body?.cancel().catch(() => {});
    u = to ? safeUrl(new URL(to, u).toString()) : null;
  }
  return null;
}

const UA = "Mozilla/5.0 (compatible; LivelyLinkPreview/1.0)";

/** Read the start of a response, up to a limit. */
async function readStart(res: Response, max: number): Promise<Buffer> {
  const reader = res.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return Buffer.concat(chunks);
}

/**
 * The best photo on a place's own website: the picture it picked for sharing, else a real photo from its home page.
 * Without a name (an event's page), only the sharing picture counts, since other photos there could be of anything.
 */
export async function fetchPreviewImage(website: string, name = ""): Promise<string | null> {
  const u = safeUrl(website);
  if (!u) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchPublic(u, { signal: ctl.signal, headers: { "user-agent": UA, accept: "text/html" } });
    if (!res?.ok || !(res.headers.get("content-type") ?? "").includes("html") || !res.body) return null;
    const html = (await readStart(res, MAX_HTML_BYTES)).toString("utf8");
    if (name && !isTheirSite(html, name)) return null;
    const page = res.url || u.toString();
    const shared = extractPreviewImage(html, page);
    if (shared && (await looksLikeAPhoto(shared, ctl.signal))) return shared;
    if (name) for (const image of pagePhotos(html, page).filter((x) => x !== shared).slice(0, 4)) if (await looksLikeAPhoto(image, ctl.signal, 600)) return image;
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Width, height and "has see-through parts" from the first bytes of a PNG, or null for anything else. */
export function pngInfo(b: Uint8Array): { width: number; height: number; clear: boolean } | null {
  if (b.length < 26 || b[0] !== 0x89 || b[1] !== 0x50 || b[2] !== 0x4e || b[3] !== 0x47) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { width: v.getUint32(16), height: v.getUint32(20), clear: b[25] === 4 || b[25] === 6 || b[25] === 3 };
}

/** Width and height from the first bytes of a JPEG or WebP, or null when they aren't there. */
export function photoSize(b: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length && b[i] === 0xff) {
      const kind = b[i + 1];
      if (kind >= 0xc0 && kind <= 0xcf && kind !== 0xc4 && kind !== 0xc8 && kind !== 0xcc) return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
      i += 2 + v.getUint16(i + 2);
    }
    return null;
  }
  if (b.length > 30 && Buffer.from(b.subarray(8, 12)).toString() === "WEBP") {
    const kind = Buffer.from(b.subarray(12, 16)).toString();
    if (kind === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (kind === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") { const n = v.getUint32(21, true); return { width: 1 + (n & 0x3fff), height: 1 + ((n >> 14) & 0x3fff) }; }
  }
  return null;
}

/**
 * Look at the start of the picture: a small, very wide or see-through PNG is a logo or a banner, not a photo.
 * With minWidth, it must also be a JPEG or WebP we can measure that is at least that wide.
 */
async function looksLikeAPhoto(image: string, signal: AbortSignal, minWidth = 0): Promise<boolean> {
  const u = safeUrl(image);
  if (!u) return false;
  const res = await fetchPublic(u, { signal, headers: { "user-agent": UA, accept: "image/*" } });
  if (!res?.ok || !res.body || !(res.headers.get("content-type") ?? "").startsWith("image/")) { await res?.body?.cancel().catch(() => {}); return false; }
  const start = await readStart(res, minWidth ? 64_000 : 1000);
  const png = pngInfo(start);
  const odd = (p: { width: number; height: number }) => p.width / p.height > 3 || p.height / p.width > 2;
  if (!minWidth) return !png || !(png.clear || png.width < 400 || odd(png));
  const size = photoSize(start);
  return !!size && size.width >= minWidth && size.height >= 350 && !odd(size);
}

async function save(tx: Tx, activityId: string, image: string | null) {
  await tx.query(
    `insert into site_photos (activity_id, image, status, fetched_at) values ($1,$2,$3,now())
     on conflict (activity_id) do update set image = excluded.image, status = excluded.status, fetched_at = excluded.fetched_at`,
    [activityId, image, image ? "ok" : "none"],
  );
}

/** Admin switch: may we show the preview photos businesses and venues put on their own websites? */
export async function websitePhotosOn(): Promise<boolean> {
  return !(await flagOn("hide_website_photos"));
}
export const forgetPhotoCache = () => { cache = null; };

// ---------- reading ----------
let cache: { at: number; map: Map<string, string>; credits: Map<string, { label: string; url: string }> } | null = null;

/** Visible website (and Wikimedia) photos by activity id (cached for a minute). */
export async function sitePhotoMap(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.at < 60_000) return cache.map;
  return (reading ??= readPhotoMap().finally(() => { reading = null; }));
}
/** The photos already read, for code inside a database transaction, which must not wait for another query. */
export const photosInMemory = (): Map<string, string> => cache?.map ?? new Map();
let reading: Promise<Map<string, string>> | null = null;

async function readPhotoMap(): Promise<Map<string, string>> {
  const d = await db();
  // credit columns arrive with supabase/012; before that, only website photos exist.
  const rows = await d.query("select activity_id, image, credit, credit_url from site_photos where status = 'ok' and not hidden")
    .catch(() => d.query("select activity_id, image from site_photos where status = 'ok' and not hidden"))
    .catch(() => []);
  const credits = new Map<string, { label: string; url: string }>();
  for (const r of rows) if (r.credit) credits.set(r.activity_id as string, { label: r.credit as string, url: (r.credit_url as string) || "https://commons.wikimedia.org" });
  // Businesses' own photos can be switched off everywhere in Admin; free Wikimedia photos stay.
  const show = await websitePhotosOn();
  cache = { at: Date.now(), map: new Map(rows.filter((r) => (show || r.credit) && !NO_WEBSITE_PHOTO.has(r.activity_id) && !LOST_WEBSITES.has(r.activity_id) && !notAPhoto(r.image)).map((r) => [r.activity_id as string, r.image as string])), credits };
  // An owner who claimed the place and posted a photo of it knows best, so theirs goes first.
  const own = await d.query(
    `select distinct on (p.activity_id) p.id, p.activity_id, p.media_url, u.username from posts p
     join listing_claims c on c.activity_id = p.activity_id and c.user_id = p.user_id and c.status = 'approved'
     join users u on u.id = p.user_id
     where p.media_kind = 'image' and p.status = 'published' and not p.archived and not p.is_demo and u.username is not null and u.suspended_at is null and p.media_url like 'https://%'
     order by p.activity_id, p.created_at desc`,
  ).catch(() => []);
  for (const p of own) {
    cache.map.set(p.activity_id as string, p.media_url as string);
    credits.set(p.activity_id as string, { label: `@${p.username}`, url: `/p/${p.id}` });
  }
  return cache.map;
}

/** The stock photo picked for this listing. Set when read, so rows stored with an older photo get it too. */
function withStockPhoto(a: Activity): Activity {
  if (a.placeKind !== "eatery") return withListingPhoto(a);
  const cuisine = a.tags[2] ?? "";
  return { ...a, media: { ...a.media, ...eateryPhoto({ id: a.id, name: a.title, cuisine }) } };
}

/** Hand-picked Unsplash photos that really are of the place itself, checked by eye. */
const PHOTO_OF_THE_PLACE = new Set(["ldn_kensington-market", "ldn_st-lawrence-market", "ldn_casa-loma", "ldn_rom", "ldn_ago", "ldn_blue-jays"]);

/** A place you can walk into, as opposed to an idea, a guide or a festival. Its photo has to be of that place. */
export const isRealPlace = (a: Pick<Activity, "id" | "permission" | "isDemo">) => a.permission === "listing" && !a.isDemo && !/^(tor_)?(idea|fest|gd)_/.test(a.id);

/**
 * Media with the real photo of the place in front. A real place never shows a stock photo, because people
 * take it for the place itself: without a real photo it shows a map of the spot, or a plain tile with its name.
 */
export function withSitePhoto(listing: Activity, map: Map<string, string>): Activity {
  const stock = withStockPhoto(listing);
  if (/^(tor_)?idea_/.test(stock.id) && hasListingPhoto(stock.id)) return stock;
  const a = isRealPlace(stock) && !PHOTO_OF_THE_PLACE.has(stock.id) ? withoutStockPhoto(stock) : stock;
  const image = map.get(a.id);
  const credit = cache?.credits.get(a.id);
  if (image && credit) return { ...a, media: { ...a.media, site: { image, label: credit.label, url: credit.url } } };
  if (image && a.website) return { ...a, media: { ...a.media, site: { image, label: siteLabel(a.website), url: a.website } } };
  return !isRealPlace(a) && !hasListingPhoto(a.id) && WRONG_STOCK_PHOTO.has(a.id) ? withoutStockPhoto(a) : a;
}

// ---------- fetching ----------
/** Fetch one place's preview image if we never have, or it's over a month old. */
export async function ensureSitePhoto(a: Pick<Activity, "id" | "website" | "title">) {
  if (!a.website || WIKI_TITLES[a.id]) return; // public places use their Wikimedia photo
  if (!(await websitePhotosOn())) return;
  const d = await db();
  const [row] = await d.query("select fetched_at, status from site_photos where activity_id = $1", [a.id]);
  const [{ n }] = await d.query("select count(*)::int as n from activities where website = $1", [a.website]);
  if (n > 1) return;
  if (row && Date.now() - new Date(row.fetched_at).getTime() < STALE_DAYS * 864e5 && !(row.status === "none" && new Date(row.fetched_at) < new Date(BETTER_FINDER))) return;
  const image = await fetchPreviewImage(a.website, a.title);
  await d.transaction((tx) => save(tx, a.id, image));
  cache = null;
}

async function requireAdmin(userId: string) {
  const [row] = await (await db()).query("select role from users where id = $1", [userId]);
  if (!row || row.role !== "admin") throw new AppError(403, "Admins only.");
}

/** Admin: fetch preview images for places that don't have one checked yet, a batch at a time. */
export async function adminRefreshSitePhotos(adminId: string, batch = 40) {
  await requireAdmin(adminId);
  await refreshBatch(batch);
  return adminSitePhotos(adminId);
}

let lastWarm = 0;
/** Quietly check a few more websites in the background (at most every 5 minutes per server). */
export async function warmSitePhotos(batch = 15) {
  if (Date.now() - lastWarm < 5 * 60_000) return;
  lastWarm = Date.now();
  await refreshBatch(batch).catch(() => {});
}

async function refreshBatch(batch: number, forMs = Infinity): Promise<number> {
  const until = Date.now() + forMs;
  const d = await db();
  const todo = !(await websitePhotosOn()) ? [] : await d.query(
    `select a.id, a.title, a.website from ${UNIQUE_SITES} a left join site_photos s on s.activity_id = a.id
     where ${DUE} and not (a.id = any($2::text[]))
     order by s.fetched_at nulls first, a.id limit $1`,
    [batch, Object.keys(WIKI_TITLES)],
  );
  let i = 0;
  const worker = async () => {
    while (i < todo.length && Date.now() < until) {
      const r = todo[i++];
      const image = await fetchPreviewImage(r.website, r.title);
      await d.transaction((tx) => save(tx, r.id, image));
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  await refreshWikiPhotos().catch(() => {});
  cache = null;
  return i;
}

/** The scheduled check: as many websites as fit in the time, and how many are still waiting. */
export async function checkSitePhotos(forMs: number): Promise<{ checked: number; left: number }> {
  const checked = await refreshBatch(400, forMs);
  const [{ n }] = await (await db()).query(`select count(*)::int as n from ${UNIQUE_SITES} a left join site_photos s on s.activity_id = a.id where s.activity_id is null or s.fetched_at < now() - interval '${STALE_DAYS} days'`);
  return { checked, left: (await websitePhotosOn()) ? n : 0 };
}

/** Fetch one public place's Wikimedia photo when its page is viewed (if never checked, or stale). */
export async function ensureWikiPhoto(id: string) {
  if (!WIKI_TITLES[id]) return;
  await refreshWikiPhotos([id]);
  cache = null;
}

/** Public places with a Wikipedia article: their free lead photo from Commons, with credit. */
async function refreshWikiPhotos(only?: string[]) {
  const d = await db();
  const ids = only ?? Object.keys(WIKI_TITLES);
  const due = await d.query(
    `select a.id from activities a left join site_photos s on s.activity_id = a.id
     where a.id = any($1::text[]) and (s.activity_id is null or s.fetched_at < now() - interval '${STALE_DAYS} days'
       -- a place added to WIKI_TITLES after its website photo was stored: switch it to the Wikimedia photo
       or (s.status = 'ok' and s.credit_url is null))`,
    [ids],
  );
  if (!due.length) return;
  // Wikimedia answers 40 titles per request; do up to 400 a run so the hobby ideas fill in quickly.
  const dueIds = due.map((r) => r.id as string).slice(0, 400);
  const found = [];
  for (let i = 0; i < dueIds.length; i += 40) found.push(...(await fetchWikiPhotos(dueIds.slice(i, i + 40))));
  for (const p of found) {
    await d.query(
      `insert into site_photos (activity_id, image, status, credit, credit_url, fetched_at) values ($1,$2,$3,$4,$5,now())
       on conflict (activity_id) do update set image = excluded.image, status = excluded.status, credit = excluded.credit, credit_url = excluded.credit_url, fetched_at = excluded.fetched_at`,
      [p.activityId, p.image, p.image ? "ok" : "none", p.credit ?? null, p.creditUrl ?? null],
    );
  }
}

/** Admin: every website photo found, with on/off state, plus how many places are left to check. */
export async function adminSitePhotos(adminId: string) {
  await requireAdmin(adminId);
  const d = await db();
  const photos = await d.query(
    `select s.activity_id, s.image, s.hidden, a.title, a.website from site_photos s join activities a on a.id = s.activity_id
     where s.status = 'ok' order by s.hidden desc, a.title`,
  );
  const [{ left }] = await d.query(
    `select count(*)::int as left from ${UNIQUE_SITES} a left join site_photos s on s.activity_id = a.id
     where s.activity_id is null`,
  );
  const [{ none }] = await d.query("select count(*)::int as none from site_photos where status = 'none'");
  return {
    left, none,
    photos: photos.map((r) => ({ activityId: r.activity_id, title: r.title, image: r.image, hidden: r.hidden, site: siteLabel(r.website ?? "") })),
  };
}

/** Admin: hide a website photo (e.g. the business asked) or show it again. */
export async function adminSetSitePhotoHidden(adminId: string, activityId: string, hidden: boolean) {
  await requireAdmin(adminId);
  await (await db()).query("update site_photos set hidden = $2 where activity_id = $1", [activityId, hidden]);
  cache = null;
  return { ok: true };
}

/** OpenStreetMap tile (z16) that contains a point: https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames */
export function osmTile(lat: number, lng: number, z = 16) {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/** A map of where the place is, or a plain tile with its name when we don't know exactly. */
function withoutStockPhoto(a: Activity): Activity {
  const tile = a.lat != null && a.lng != null && !a.isDemo ? osmTile(a.lat, a.lng) : undefined;
  if (!tile && a.isDemo) return a;
  return { ...a, media: { ...a.media, url: tile, large: tile, mapTile: !!tile || undefined } };
}
