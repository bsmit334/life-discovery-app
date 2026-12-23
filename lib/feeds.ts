// Automatic updates for What's on. Runs every 12 hours (Vercel Cron -> /api/cron/refresh-events)
// and when an admin taps "Refresh now". Only official, machine-readable sources are used:
//  - ticketmaster: the Ticketmaster Discovery API (free key: TICKETMASTER_API_KEY)
//  - eventbrite:   an organizer's events via the Eventbrite API (free token: EVENTBRITE_TOKEN)
//  - ics:          a calendar feed an organization publishes (.ics / webcal)
//  - rss:          a news or deals feed an organization publishes (items become promotions)
//  - jsonld:       schema.org Event data an organization publishes on its own events page,
//                  read only when that site's robots.txt allows it
// No social media, no paid services, and nothing behind a login.
import crypto from "node:crypto";
import { db } from "./db";
import { CITIES } from "./cities";
import { guessCategory, shortDescription, todayInLondon, upsertEvent, type CityEvent } from "./cityEvents";
import type { Category } from "./types";

const UA = "LivelyEventsBot/1.0 (+https://life-discovery-app.vercel.app)";
// Sources whose id starts "src_tor_" are Toronto's: their events get "tor_" ids and Toronto's centre.
const isToronto = (sourceId: string) => sourceId.startsWith("src_tor_");
const centreFor = (sourceId: string) => CITIES[isToronto(sourceId) ? "toronto" : "london"].center;
const HORIZON_DAYS = 180;

export interface Source { id: string; name: string; kind: string; url: string; category?: string | null }
type Draft = Omit<CityEvent, "id" | "source" | "sourceId" | "status" | "createdAt" | "verification" | "category" | "tags" | "kind" | "priceText" | "timeText" | "summary" | "venue"> &
  Partial<Pick<CityEvent, "kind" | "priceText" | "timeText" | "summary" | "venue" | "category" | "tags">>;

async function get(url: string, accept = "*/*"): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept }, signal: AbortSignal.timeout(20000), redirect: "follow" });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  const text = await res.text();
  if (text.length > 5_000_000) throw new Error("Feed is too large");
  return text;
}

const clip = (s: string | undefined, n: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
// Feeds often escape their HTML, so decode, drop tags, then decode what's left. React escapes the result again on display.
const strip = (html: string | undefined) => clip(decode(decode(html ?? "").replace(/<[^>]*>/g, " ")).replace(/<[^>]*>/g, " "), 600);
const safeUrl = (u: unknown) => { try { const x = new URL(String(u)); return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : undefined; } catch { return undefined; } };
const dayOf = (d: Date) => todayInLondon(d);
const timeOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" }).format(d);

// ---------- iCalendar ----------
function icsDate(v: string): { day: string; time?: string } | null {
  const m = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  if (!m[4]) return { day: `${m[1]}-${m[2]}-${m[3]}` };
  if (m[7]) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return { day: dayOf(d), time: timeOf(d) }; }
  // Floating or TZID time: treat as local London time.
  const h = +m[4], min = m[5];
  return { day: `${m[1]}-${m[2]}-${m[3]}`, time: `${((h + 11) % 12) + 1}:${min} ${h < 12 ? "a.m." : "p.m."}` };
}
const icsText = (s = "") => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

export function parseIcs(text: string): Draft[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out: Draft[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT" && cur) {
      const s = icsDate(cur.DTSTART ?? "");
      if (s && cur.SUMMARY) {
        const e = icsDate(cur.DTEND ?? "");
        // All-day DTEND is exclusive: an event ending "the 21st" ends on the 20th.
        let endDay = e?.day;
        if (e && !e.time && endDay) { const d = new Date(endDay + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); endDay = d.toISOString().slice(0, 10); }
        out.push({
          externalId: cur.UID || `${s.day}-${cur.SUMMARY}`, title: clip(icsText(cur.SUMMARY), 120), summary: clip(icsText(cur.DESCRIPTION), 600),
          startsOn: s.day, endsOn: endDay && endDay > s.day ? endDay : undefined, timeText: s.time ?? "", venue: clip(icsText(cur.LOCATION).split(",")[0], 120),
          address: clip(icsText(cur.LOCATION), 160) || undefined, url: safeUrl(cur.URL),
        });
      }
      cur = null;
    } else if (cur) {
      const i = line.indexOf(":");
      if (i > 0) cur[line.slice(0, i).split(";")[0].toUpperCase()] = line.slice(i + 1);
    }
  }
  return out;
}

// ---------- RSS / Atom (items become promotions for 30 days) ----------
const tag = (xml: string, t: string) => xml.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i"))?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
export function parseRss(text: string): Draft[] {
  const items = text.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) ?? [];
  return items.slice(0, 50).map((it) => {
    const link = tag(it, "link") || it.match(/<link[^>]*href="([^"]+)"/i)?.[1];
    const when = new Date(tag(it, "pubDate") || tag(it, "updated") || tag(it, "published") || Date.now());
    const d = Number.isNaN(when.getTime()) ? new Date() : when;
    const end = new Date(d.getTime() + 30 * 86400e3);
    return {
      externalId: tag(it, "guid") || tag(it, "id") || link || tag(it, "title") || "", title: clip(strip(tag(it, "title")), 120), summary: strip(tag(it, "description") || tag(it, "summary") || tag(it, "content")),
      startsOn: dayOf(d), endsOn: dayOf(end), url: safeUrl(link), kind: "promotion" as const,
    };
  }).filter((d) => d.title && d.externalId);
}

// ---------- schema.org Event (JSON-LD) on an organization's own page ----------
async function robotsAllows(pageUrl: string): Promise<boolean> {
  const u = new URL(pageUrl);
  let txt = "";
  try { txt = await get(`${u.origin}/robots.txt`, "text/plain"); } catch { return true; } // no robots.txt = no restrictions
  let applies = false; const disallow: string[] = []; const allow: string[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const [k, ...rest] = line.split(":"); const v = rest.join(":").trim();
    if (/^user-agent$/i.test(k)) applies = v === "*" || /lively/i.test(v);
    else if (applies && /^disallow$/i.test(k) && v) disallow.push(v);
    else if (applies && /^allow$/i.test(k) && v) allow.push(v);
  }
  const longest = (list: string[]) => Math.max(-1, ...list.filter((p) => u.pathname.startsWith(p.replace(/\*.*$/, ""))).map((p) => p.length));
  return longest(allow) >= longest(disallow);
}

export function parseJsonLd(html: string, base: string): Draft[] {
  const out: Draft[] = [];
  const blocks = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  const visit = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(visit);
    if (n["@graph"]) visit(n["@graph"]);
    const types = ([] as string[]).concat(n["@type"] ?? []);
    if (types.some((t) => /Event$/.test(t)) && n.name && n.startDate) {
      const s = new Date(n.startDate); if (Number.isNaN(s.getTime())) return;
      const e = n.endDate ? new Date(n.endDate) : undefined;
      const loc = Array.isArray(n.location) ? n.location[0] : n.location;
      const addr = loc?.address; const street = typeof addr === "string" ? addr : addr ? [addr.streetAddress, addr.addressLocality].filter(Boolean).join(", ") : "";
      const offer = Array.isArray(n.offers) ? n.offers[0] : n.offers;
      out.push({
        externalId: n["@id"] || n.url || `${n.startDate}-${n.name}`, title: clip(strip(n.name), 120), summary: strip(n.description), startsOn: dayOf(s),
        endsOn: e && !Number.isNaN(e.getTime()) && dayOf(e) > dayOf(s) ? dayOf(e) : undefined, timeText: /T\d/.test(n.startDate) ? timeOf(s) : "",
        venue: clip(loc?.name, 120), address: clip(street, 160) || undefined, url: safeUrl(n.url ? new URL(n.url, base) : base),
        imageUrl: undefined, priceText: offer?.price ? `$${offer.price}` : "",
      });
    }
  };
  for (const b of blocks) { try { visit(JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/gi, ""))); } catch { /* skip bad block */ } }
  return out;
}

// ---------- APIs ----------
async function ticketmaster(centre: { lat: number; lng: number }): Promise<Draft[]> {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) throw new Error("Add TICKETMASTER_API_KEY in Vercel to turn this on (free key from developer.ticketmaster.com)");
  const end = new Date(Date.now() + HORIZON_DAYS * 86400e3).toISOString().replace(/\.\d+Z$/, "Z");
  const out: Draft[] = [];
  for (let page = 0; page < 3; page++) {
    const url = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${encodeURIComponent(key)}&latlong=${centre.lat},${centre.lng}&radius=${centre.lat > 43.3 ? 25 : 40}&unit=km&countryCode=CA&size=200&page=${page}&sort=date,asc&endDateTime=${end}`;
    const j = JSON.parse(await get(url, "application/json"));
    for (const e of j?._embedded?.events ?? []) {
      const v = e._embedded?.venues?.[0];
      const local = e.dates?.start?.localDate; if (!local) continue;
      const t = e.dates?.start?.localTime as string | undefined;
      const price = e.priceRanges?.[0];
      const img = (e.images ?? []).filter((i: any) => i.ratio === "16_9").sort((a: any, b: any) => a.width - b.width).find((i: any) => i.width >= 600);
      out.push({
        externalId: e.id, title: clip(e.name, 120), summary: clip(e.info || e.pleaseNote, 600), startsOn: local, timeText: t ? `${((+t.slice(0, 2) + 11) % 12) + 1}:${t.slice(3, 5)} ${+t.slice(0, 2) < 12 ? "a.m." : "p.m."}` : "",
        venue: clip(v?.name, 120), address: clip([v?.address?.line1, v?.city?.name].filter(Boolean).join(", "), 160) || undefined,
        lat: v?.location ? Number(v.location.latitude) : undefined, lng: v?.location ? Number(v.location.longitude) : undefined,
        url: safeUrl(e.url), imageUrl: safeUrl(img?.url), priceText: price ? `$${Math.round(price.min)}${price.max > price.min ? `–$${Math.round(price.max)}` : ""}` : "",
        category: guessCategory(`${e.classifications?.[0]?.segment?.name ?? ""} ${e.classifications?.[0]?.genre?.name ?? ""} ${e.name}`),
      });
    }
    if ((j?.page?.totalPages ?? 1) <= page + 1) break;
  }
  return out;
}

async function eventbrite(organizerId: string): Promise<Draft[]> {
  const token = process.env.EVENTBRITE_TOKEN;
  if (!token) throw new Error("Add EVENTBRITE_TOKEN in Vercel to turn this on (free private token from eventbrite.com/platform)");
  const j = JSON.parse(await get(`https://www.eventbriteapi.com/v3/organizers/${encodeURIComponent(organizerId)}/events/?status=live&expand=venue&order_by=start_asc&token=${encodeURIComponent(token)}`, "application/json"));
  return (j.events ?? []).map((e: any) => {
    const s = new Date(e.start?.utc ?? e.start?.local);
    return {
      externalId: e.id, title: clip(e.name?.text, 120), summary: clip(e.summary || e.description?.text, 600), startsOn: dayOf(s), timeText: timeOf(s),
      endsOn: e.end?.utc && dayOf(new Date(e.end.utc)) > dayOf(s) ? dayOf(new Date(e.end.utc)) : undefined,
      venue: clip(e.venue?.name ?? (e.online_event ? "Online" : ""), 120), address: clip(e.venue?.address?.localized_address_display, 160) || undefined,
      lat: e.venue?.latitude ? Number(e.venue.latitude) : undefined, lng: e.venue?.longitude ? Number(e.venue.longitude) : undefined,
      url: safeUrl(e.url), imageUrl: safeUrl(e.logo?.url), priceText: e.is_free ? "Free" : "",
    };
  });
}

export async function fetchSource(s: Source): Promise<Draft[]> {
  switch (s.kind) {
    case "ticketmaster": return ticketmaster(centreFor(s.id));
    case "eventbrite": return eventbrite(s.url);
    case "ics": return parseIcs(await get(s.url.replace(/^webcal:/i, "https:"), "text/calendar"));
    case "rss": return parseRss(await get(s.url, "application/rss+xml, application/atom+xml, text/xml"));
    case "jsonld":
      if (!(await robotsAllows(s.url))) throw new Error("This site's robots.txt doesn't allow automated reading of that page");
      return parseJsonLd(await get(s.url, "text/html"), s.url);
    default: throw new Error(`Unknown feed type ${s.kind}`);
  }
}

const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);

/** Fetch every enabled source (or just one) and add or refresh its upcoming events. */
export async function refreshSources(onlyId?: string) {
  const d = await db();
  const sources = await d.query<Source & { enabled: boolean }>("select * from event_sources where enabled" + (onlyId ? " and id = $1" : ""), onlyId ? [onlyId] : []);
  const today = todayInLondon();
  const horizon = todayInLondon(new Date(Date.now() + HORIZON_DAYS * 86400e3));
  // Titles already listed for each day, so the same show from two sources appears once.
  const existing = new Set((await d.query("select starts_on, title from city_events where starts_on >= $1", [today])).map((r) => `${String(r.starts_on instanceof Date ? r.starts_on.toISOString() : r.starts_on).slice(0, 10)}|${normTitle(r.title)}`));
  const results: { id: string; name: string; status: string; added: number; updated: number }[] = [];
  for (const s of sources) {
    let added = 0, updated = 0, status = "ok";
    try {
      const drafts = (await fetchSource(s)).filter((x) => x.title && x.startsOn && (x.endsOn ?? x.startsOn) >= today && x.startsOn <= horizon);
      await d.transaction(async (tx) => {
        for (const x of drafts.slice(0, 500)) {
          const key = `${x.startsOn}|${normTitle(x.title)}`;
          const ev: CityEvent = {
            id: (isToronto(s.id) ? "tor_cev_" : "cev_") + crypto.createHash("sha1").update(`${s.id}|${x.externalId}`).digest("hex").slice(0, 16),
            kind: x.kind ?? "event", category: x.category ?? (s.category as Category) ?? guessCategory(`${x.title} ${x.summary ?? ""} ${x.venue ?? ""}`),
            tags: ["feed"], summary: shortDescription(x.summary), timeText: x.timeText ?? "", venue: x.venue ?? "", priceText: x.priceText ?? "",
            ...x, source: "feed", sourceId: s.id, verification: `From ${s.name}`, status: "published", createdAt: new Date().toISOString(),
          } as CityEvent;
          const r = await upsertEvent(tx, ev, true);
          if (r === "new") {
            if (existing.has(key)) { await tx.query("update city_events set status = 'hidden' where id = $1", [ev.id]); continue; } // already listed from another source
            existing.add(key); added++;
          } else if (r === "updated") updated++;
        }
      });
      status = `ok: ${drafts.length} found`;
    } catch (e) {
      status = `error: ${(e as Error).message}`.slice(0, 300);
    }
    await d.query("update event_sources set last_run_at = now(), last_status = $2, last_count = $3 where id = $1", [s.id, status, added]);
    results.push({ id: s.id, name: s.name, status, added, updated });
  }
  return results;
}
