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

/** What's popular, new and coming up in a genre, with the newest release from each artist we suggest. */
export async function genreMusic(id: GenreId, today = cityToday()): Promise<GenreMusic> {
  const g = genreOf(id)!;
  const known = ARTISTS.filter((a) => a.genre === id && a.apple).map((a) => a.apple);
  const [chart, newest] = await Promise.all([
    get(`https://itunes.apple.com/ca/rss/topalbums/limit=100/genre=${g.apple}/json`).then(readChart),
    known.length ? get(`https://itunes.apple.com/lookup?id=${known.join(",")}&entity=album&limit=8&sort=recent&country=ca`).then((j) => readNewest(j, today)).catch(() => ({})) : {},
  ]);
  const since = addDays(today, -NEW_DAYS);
  const byNewest = (a: Release, b: Release) => b.date.localeCompare(a.date);
  return {
    fresh: chart.filter((r) => r.date <= today && r.date >= since).sort(byNewest).slice(0, 30),
    soon: chart.filter((r) => r.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12),
    popular: chart.filter((r) => r.date <= today).slice(0, 12),
    newest,
  };
}
