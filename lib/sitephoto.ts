// Website photos for real places.
// For a place with its own website, we show the "link preview" image the site picked for
// sharing (its og:image), credited and linked back to the site. Admins can hide any of them
// (for example when a business asks), and the place falls back to its usual photo.
import { lookup } from "node:dns/promises";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { flagOn } from "./flags";
import type { Activity, Media } from "./types";
import { fetchWikiPhotos, WIKI_TITLES } from "./wikiphotos";
import { WRONG_STOCK_PHOTO } from "./stockFixes";
import { isMapListing } from "./placeInfo";
import { eateryPhoto } from "./eateryPhotos";
import { hasListingPhoto, withListingPhoto } from "./listingPhotos";
import { LOST_WEBSITES, NO_WEBSITE_PHOTO, notAPhoto } from "./photoFilter";

const STALE_DAYS = 30;
const FETCH_TIMEOUT_MS = 8000; // the page, then the start of its picture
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

/** Pull og:image (or twitter:image) out of a page's <head>. */
export function extractPreviewImage(html: string, pageUrl: string): string | null {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const found: Record<string, string> = {};
  for (const m of metas) {
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(m)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*["']([^"']+)["']/i.exec(m)?.[1];
    if (key && content && !found[key]) found[key] = content.trim();
  }
  const raw = found["og:image:secure_url"] || found["og:image"] || found["og:image:url"] || found["twitter:image"] || found["twitter:image:src"];
  if (!raw) return null;
  try {
    const abs = new URL(raw.replace(/&amp;/g, "&"), pageUrl);
    if (abs.protocol === "http:") abs.protocol = "https:"; // the app is served over https
    if (abs.protocol !== "https:") return null;
    if (notAPhoto(abs.toString()) || /icon/i.test(abs.pathname.split("/").pop() ?? "")) return null; // logos look bad as a cover photo
    return abs.toString();
  } catch {
    return null;
  }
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

export async function fetchPreviewImage(website: string): Promise<string | null> {
  const u = safeUrl(website);
  if (!u) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchPublic(u, { signal: ctl.signal, headers: { "user-agent": "Mozilla/5.0 (compatible; LivelyLinkPreview/1.0)", accept: "text/html" } });
    if (!res?.ok || !(res.headers.get("content-type") ?? "").includes("html") || !res.body) return null;
    // Read only the start of the page; the preview tags live in <head>.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
      if (new TextDecoder().decode(value).includes("</head>")) break;
    }
    reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const image = extractPreviewImage(html, res.url || u.toString());
    return image && (await looksLikeAPhoto(image, ctl.signal)) ? image : null;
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

/** Look at the start of the picture: a small, very wide or see-through PNG is a logo or a banner, not a photo. */
async function looksLikeAPhoto(image: string, signal: AbortSignal): Promise<boolean> {
  const u = safeUrl(image);
  if (!u) return false;
  const res = await fetchPublic(u, { signal, headers: { "user-agent": "Mozilla/5.0 (compatible; LivelyLinkPreview/1.0)", accept: "image/*" } });
  if (!res?.ok || !res.body || !(res.headers.get("content-type") ?? "").startsWith("image/")) { await res?.body?.cancel().catch(() => {}); return false; }
  const reader = res.body.getReader();
  const { value } = await reader.read();
  reader.cancel().catch(() => {});
  const png = value ? pngInfo(value) : null;
  return !png || !(png.clear || png.width < 400 || png.width / png.height > 3 || png.height / png.width > 2);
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
  return cache.map;
}

/** The stock photo picked for this listing. Set when read, so rows stored with an older photo get it too. */
function withStockPhoto(a: Activity): Activity {
  if (a.placeKind !== "eatery") return withListingPhoto(a);
  const cuisine = a.tags[2] ?? "";
  return { ...a, media: { ...a.media, ...eateryPhoto({ id: a.id, name: a.title, cuisine }) } };
}

/** Media with the real photo of the place in front; the usual photo stays as the fallback. */
export function withSitePhoto(listing: Activity, map: Map<string, string>): Activity {
  const a = withStockPhoto(listing);
  if (/^(tor_)?idea_/.test(a.id) && hasListingPhoto(a.id)) return a;
  const credit = cache?.credits.get(a.id);
  const wiki = credit ? map.get(a.id) : undefined;
  if (wiki && credit) return { ...a, media: { ...a.media, site: { image: wiki, label: credit.label, url: credit.url } } };
  const image = a.website ? map.get(a.id) : undefined;
  if (!image || !a.website) return !hasListingPhoto(a.id) && (a.placeKind === "park" || isMapListing(a) || WRONG_STOCK_PHOTO.has(a.id) || a.id.startsWith("mst_")) ? withMapTile(a) : a;
  const media: Media = { ...a.media, site: { image, label: siteLabel(a.website), url: a.website } };
  return { ...a, media };
}

// ---------- fetching ----------
/** Fetch one place's preview image if we never have, or it's over a month old. */
export async function ensureSitePhoto(a: Pick<Activity, "id" | "website">) {
  if (!a.website || WIKI_TITLES[a.id]) return; // public places use their Wikimedia photo
  if (!(await websitePhotosOn())) return;
  const d = await db();
  const [row] = await d.query("select fetched_at from site_photos where activity_id = $1", [a.id]);
  const [{ n }] = await d.query("select count(*)::int as n from activities where website = $1", [a.website]);
  if (n > 1) return;
  if (row && Date.now() - new Date(row.fetched_at).getTime() < STALE_DAYS * 864e5) return;
  const image = await fetchPreviewImage(a.website);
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

async function refreshBatch(batch: number) {
  const d = await db();
  const todo = !(await websitePhotosOn()) ? [] : await d.query(
    `select a.id, a.website from ${UNIQUE_SITES} a left join site_photos s on s.activity_id = a.id
     where (s.activity_id is null or s.fetched_at < now() - interval '${STALE_DAYS} days')
       and not (a.id = any($2::text[]))
     order by a.id limit $1`,
    [batch, Object.keys(WIKI_TITLES)],
  );
  let i = 0;
  const worker = async () => {
    while (i < todo.length) {
      const r = todo[i++];
      const image = await fetchPreviewImage(r.website);
      await d.transaction((tx) => save(tx, r.id, image));
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  await refreshWikiPhotos().catch(() => {});
  cache = null;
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

/** A park or map-data listing with no real photo shows a map of where it is, not a scenic stock photo of somewhere else. */
function withMapTile(a: Activity): Activity {
  if (a.lat == null || a.lng == null || a.isDemo) return a;
  const tile = osmTile(a.lat, a.lng);
  return { ...a, media: { ...a.media, url: tile, large: tile, mapTile: true } };
}
