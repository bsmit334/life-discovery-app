// New music by genre, straight from Apple Music's public charts and catalogue. Free, no account or key,
// and it keeps itself up to date. Apple lets sites show cover art to point people to its store, so every
// release links there and nothing is copied: we keep only the text answers for a few hours.
// https://performance-partners.apple.com/search-api
import { addDays, cityToday } from "./dates";
import { FOLLOWED, genreOf, knownArtist, NEW_DAYS, type GenreId, type GenreMusic, type Release } from "./musicKinds";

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

/** Remixes, live takes and alternate versions only stand in when there's nothing else. */
const EXTRA = /\b(remix|remixes|live|version|unplugged|acoustic|instrumental|sped up|slowed|slowed down|edit|dj mix|remaster|remastered|extended)\b/i;

/** Each artist's newest release that's out, keyed by our slug. */
export function readNewest(json: Json, today: string): Record<string, Release> {
  const out: Record<string, Release> = {};
  for (const x of (json?.results ?? []) as Json[]) {
    if (x.wrapperType !== "collection") continue;
    const who = FOLLOWED.find((a) => a.apple === x.artistId);
    const r = who && release({ id: x.collectionId, title: x.collectionName, artist: x.artistName, art: x.artworkUrl100, date: x.releaseDate, url: x.collectionViewUrl });
    if (!who || !r || r.date > today) continue;
    const old = out[who.slug];
    const better = !old || (EXTRA.test(old.title) === EXTRA.test(r.title) ? r.date > old.date : EXTRA.test(old.title));
    if (better) out[who.slug] = r;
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
 * The newest release from everyone we follow, in a question or two: Apple answers about 20 a minute, so
 * asking artist by artist (or even genre by genre) would run out on a busy evening.
 */
export async function newestReleases(today = cityToday()): Promise<Record<string, Release>> {
  const known = FOLLOWED.flatMap((a) => (a.apple ? [a.apple] : []));
  const groups = Array.from({ length: Math.ceil(known.length / 130) }, (_, i) => known.slice(i * 130, (i + 1) * 130)); // Next keeps answers under 2 MB
  const lists = await Promise.allSettled(groups.map((g) => get(`https://itunes.apple.com/lookup?id=${g.join(",")}&entity=album&limit=8&sort=recent&country=ca`)));
  if (lists.every((x) => x.status === "rejected")) throw new Error("Apple Music didn't answer");
  return Object.assign({}, ...lists.map((x) => (x.status === "fulfilled" ? readNewest(x.value, today) : {})));
}

const same = (r: Release) => `${r.artist}|${r.title}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, "");

/** What's new, popular and coming up in a genre: the charts, plus anything recent from the artists we suggest. */
export async function genreMusic(id: GenreId, today = cityToday()): Promise<GenreMusic> {
  const feed = (kind: "albums" | "songs") => get(`https://itunes.apple.com/ca/rss/top${kind}/limit=100/genre=${genreOf(id)!.apple}/json`);
  // Apple turns some questions away when it's busy, so whichever lists do come back are shown.
  const none = () => [] as Release[];
  const [albums, songs, newest] = await Promise.all([feed("albums").then(readChart).catch(none), feed("songs").then(readSongs).catch(none), newestReleases(today).catch((): Record<string, Release> => ({}))]);
  const ours = FOLLOWED.filter((a) => a.genre === id).flatMap((a) => newest[a.slug] ?? []);
  if (!albums.length && !songs.length && !ours.length) throw new Error("Apple Music didn't answer");
  const since = addDays(today, -NEW_DAYS);
  // Song sales are a small chart, so an odd one-off can reach it. Artists we know and albums come first.
  const tunes = songs.filter((r) => !/karaoke|tribute|orchestra\]|lullab/i.test(`${r.title} ${r.artist}`)).slice(0, 50);
  const later = (r: Release) => (r.kind === "Song" && !knownArtist(r.artist) ? 1 : 0);
  const all = [...new Map([...tunes, ...albums, ...ours].map((r) => [same(r), r])).values()];
  const fresh = [...new Map(all.filter((r) => r.date <= today && r.date >= since).map((r) => [r.id, r])).values()];
  return {
    fresh: fresh.sort((a, b) => later(a) - later(b) || b.date.localeCompare(a.date)).slice(0, 30),
    soon: all.filter((r) => r.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12),
    popular: albums.filter((r) => r.date <= today).slice(0, 12),
  };
}
