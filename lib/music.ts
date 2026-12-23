// New music by genre, straight from Apple Music's public charts and catalogue. Free, no account or key,
// and it keeps itself up to date. Apple lets sites show cover art to point people to its store, so every
// release links there and nothing is copied: we keep only the text answers for a few hours.
// https://performance-partners.apple.com/search-api
import { addDays, cityToday } from "./dates";
import { ARTISTS, genreOf, NEW_DAYS, type GenreId, type GenreMusic, type Release } from "./musicKinds";

const HOURS = 6;
type Json = Record<string, any>;

async function get(url: string): Promise<Json> {
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000), next: { revalidate: HOURS * 3600 } } as RequestInit);
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

const kindOf = (title: string): Release["kind"] => (/ - Single$/.test(title) ? "Single" : / - EP$/.test(title) ? "EP" : "Album");
const nameOf = (title: string) => title.replace(/ - (Single|EP)$/, "");
/** Only Apple's own addresses, so nothing else can ever be linked or framed. */
const onApple = (v: unknown, host: RegExp) => { try { const u = new URL(String(v)); return u.protocol === "https:" && host.test(u.hostname) ? u.toString() : ""; } catch { return ""; } };
const art = (v: unknown) => onApple(v, /\.mzstatic\.com$/).replace(/\/\d+x\d+bb\.(png|jpg)$/, "/400x400bb.jpg");
const page = (v: unknown) => onApple(v, /^(music|itunes)\.apple\.com$/);

function release(x: { id: unknown; title: unknown; artist: unknown; art: unknown; date: unknown; url: unknown }): Release | null {
  const id = Number(x.id), title = String(x.title ?? ""), date = String(x.date ?? "").slice(0, 10), url = page(x.url);
  if (!Number.isSafeInteger(id) || id <= 0 || !title || !x.artist || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !url) return null;
  return { id, title: nameOf(title), kind: kindOf(title), artist: String(x.artist), art: art(x.art), date, url };
}

export function readChart(json: Json): Release[] {
  const e = json?.feed?.entry;
  return (Array.isArray(e) ? e : e ? [e] : []).flatMap((x: Json) => release({
    id: x.id?.attributes?.["im:id"], title: x["im:name"]?.label, artist: x["im:artist"]?.label, art: x["im:image"]?.at?.(-1)?.label,
    date: x["im:releaseDate"]?.label, url: x.id?.label,
  }) ?? []);
}

/** Each artist's newest release that's out, keyed by our slug. */
export function readNewest(json: Json, today: string): Record<string, Release> {
  const out: Record<string, Release> = {};
  for (const x of (json?.results ?? []) as Json[]) {
    if (x.wrapperType !== "collection") continue;
    const who = ARTISTS.find((a) => a.apple === x.artistId);
    const r = who && release({ id: x.collectionId, title: x.collectionName, artist: x.artistName, art: x.artworkUrl100, date: x.releaseDate, url: x.collectionViewUrl });
    if (who && r && r.date <= today && (!out[who.slug] || r.date > out[who.slug].date)) out[who.slug] = r;
  }
  return out;
}

/** Songs selling well, as the single or album each one is on. */
export function readSongs(json: Json): Release[] {
  const e = json?.feed?.entry;
  return (Array.isArray(e) ? e : e ? [e] : []).flatMap((x: Json) => {
    const album = String(x.id?.label ?? "").match(/\/album\/[^/]+\/(\d+)/)?.[1];
    const r = release({ id: album, title: x["im:name"]?.label, artist: x["im:artist"]?.label, art: x["im:image"]?.at?.(-1)?.label, date: x["im:releaseDate"]?.label, url: x.id?.label });
    return r ? [{ ...r, kind: "Song" as const }] : [];
  });
}

/**
 * The newest release from every artist we suggest, in one question: Apple answers about 20 a minute, so
 * asking artist by artist (or even genre by genre) would run out on a busy evening.
 */
export async function newestReleases(today = cityToday()): Promise<Record<string, Release>> {
  const known = ARTISTS.flatMap((a) => (a.apple ? [a.apple] : []));
  return known.length ? readNewest(await get(`https://itunes.apple.com/lookup?id=${known.join(",")}&entity=album&limit=4&sort=recent&country=ca`), today) : {};
}

const same = (r: Release) => `${r.artist}|${r.title}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, "");

/** What's new, popular and coming up in a genre: the charts, plus anything recent from the artists we suggest. */
export async function genreMusic(id: GenreId, today = cityToday()): Promise<GenreMusic> {
  const feed = (kind: "albums" | "songs") => get(`https://itunes.apple.com/ca/rss/top${kind}/limit=100/genre=${genreOf(id)!.apple}/json`);
  // The albums are the page. The rest only adds to it, so one of those failing is fine.
  const [albums, songs, newest] = await Promise.all([feed("albums").then(readChart), feed("songs").then(readSongs).catch(() => []), newestReleases(today).catch((): Record<string, Release> => ({}))]);
  const ours = ARTISTS.filter((a) => a.genre === id).flatMap((a) => newest[a.slug] ?? []);
  const since = addDays(today, -NEW_DAYS);
  const all = [...new Map([...songs.slice(0, 50), ...albums, ...ours].map((r) => [same(r), r])).values()];
  const fresh = [...new Map(all.filter((r) => r.date <= today && r.date >= since).map((r) => [r.id, r])).values()];
  return {
    fresh: fresh.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30),
    soon: all.filter((r) => r.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12),
    popular: albums.filter((r) => r.date <= today).slice(0, 12),
  };
}
