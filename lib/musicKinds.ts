// Music in words the server and the browser share: genres, artists to try, and how suggestions are picked.
// No database and no network here.
import { ARTIST_LIST, BIG_NAMES } from "./musicArtists";
import ids from "./data/music-artists.json";

export type GenreId = keyof typeof ARTIST_LIST;
/** `apple` is the genre's number in Apple Music's public charts. */
export const GENRES: { id: GenreId; label: string; apple: number; color: string }[] = [
  { id: "indie", label: "Indie", apple: 20, color: "#d9e6a2" },
  { id: "pop", label: "Pop", apple: 14, color: "#f7c1d0" },
  { id: "hiphop", label: "Hip-hop", apple: 18, color: "#f4d35e" },
  { id: "rnb", label: "R&B and soul", apple: 15, color: "#cdbcf0" },
  { id: "country", label: "Country", apple: 6, color: "#e9c79b" },
  { id: "electronic", label: "Electronic", apple: 7, color: "#9ec5e8" },
  { id: "rock", label: "Rock", apple: 21, color: "#f1b5a0" },
  { id: "folk", label: "Folk and songwriters", apple: 10, color: "#d9c7b8" },
  { id: "jazz", label: "Jazz", apple: 11, color: "#a9d5c8" },
  { id: "afro", label: "Afrobeats and amapiano", apple: 1203, color: "#ffcf8a" },
  { id: "latin", label: "Latin", apple: 12, color: "#f5a98c" },
  { id: "kpop", label: "K-pop", apple: 51, color: "#bfe3f5" },
  { id: "metal", label: "Metal", apple: 1153, color: "#c9c9ce" },
  { id: "classical", label: "Classical", apple: 5, color: "#efe3c2" },
];
export const genreOf = (id: unknown) => GENRES.find((g) => g.id === id);

export interface Artist {
  slug: string; name: string; genre: GenreId;
  why: string; like: string[];
  /** "London", "Toronto", "Ontario", "Canada" or "". */ from: string;
  /** Their number at Apple Music, or null when we haven't matched them. */ apple: number | null;
}
const slugOf = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const ARTISTS: Artist[] = GENRES.flatMap(({ id: genre }) => ARTIST_LIST[genre].trim().split("\n").map((line) => {
  const [name, why, like, from = ""] = line.split("|").map((x) => x.trim());
  const slug = slugOf(name);
  return { slug, name, genre, why, like: like.split(",").map((x) => x.trim()), from, apple: (ids as Record<string, number>)[slug] ?? null };
}));

/** Everyone whose new releases we follow: the artists to try, and bigger names. */
export const FOLLOWED: Pick<Artist, "slug" | "name" | "genre" | "apple">[] = [...ARTISTS, ...GENRES.flatMap(({ id: genre }) => BIG_NAMES[genre].split(",").map((x) => {
  const name = x.trim(), slug = slugOf(name);
  return { slug, name, genre, apple: (ids as Record<string, number>)[slug] ?? null };
}))];

export interface Release {
  id: number; title: string; artist: string;
  kind: "Album" | "EP" | "Single" | "Song";
  /** Cover art, shown from Apple's own servers and never copied. "" when there is none. */ art: string;
  /** YYYY-MM-DD */ date: string;
  /** Its page on Apple Music. */ url: string;
}
export interface GenreMusic { popular: Release[]; fresh: Release[]; soon: Release[] }

/** Out in the last ten weeks counts as new. */
export const NEW_DAYS = 70;

export const releaseLine = (r: Release, today: string) => {
  const d = new Date(`${r.date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", ...(r.date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
  return `${r.kind} · ${r.date > today ? "Out" : ""} ${d}`.replace(/ +/g, " ");
};
export const playerUrl = (r: Pick<Release, "id">) => `https://embed.music.apple.com/ca/album/${r.id}`;
export const spotifySearch = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`;
export const youtubeSearch = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

// ---------- suggestions ----------

export interface Taste { genres: GenreId[]; loves: string[] }
export const NO_TASTE: Taste = { genres: [], loves: [] };
export const MAX_LOVES = 20;

/** What a browser remembered, checked before it's used. */
export function cleanTaste(v: unknown): Taste {
  const t = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
  return {
    genres: [...new Set(list(t.genres))].filter((g): g is GenreId => !!genreOf(g)),
    loves: [...new Set(list(t.loves).map((x) => x.trim().slice(0, 60)).filter(Boolean))].slice(0, MAX_LOVES),
  };
}

const plain = (s: string) => slugOf(s).replace(/^the-/, "");
/** Everyone a person can say they love: artists to try, the ones they're compared to, and bigger names. */
export const KNOWN_ARTISTS: string[] = [...new Map([...ARTISTS.flatMap((a) => [...a.like, a.name]), ...FOLLOWED.map((a) => a.name)].map((n) => [plain(n), n])).values()].sort((a, b) => a.localeCompare(b));
/** The page in our list for a name, however it's written. */
export const followed = (name: string) => FOLLOWED.find((a) => plain(a.name) === plain(name));
export const knownArtist = (typed: string) => KNOWN_ARTISTS.find((n) => plain(n) === plain(typed));

/** The same order all day for everyone, and a different one tomorrow. */
const shuffleKey = (slug: string, day: string) => { let h = 2166136261; for (const c of day + slug) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export interface Suggestion { artist: Artist; reason: string }
/**
 * Who to try next. Artists close to the ones you love come first, then your genres taken in turns so one
 * genre never fills the list. The last one is from a genre you didn't pick, so there's always a surprise.
 */
export function suggestArtists(taste: Taste, day: string, n = 9): Suggestion[] {
  const loved = new Map(taste.loves.map((x) => [plain(x), x]));
  const pool = ARTISTS.filter((a) => !loved.has(plain(a.name))).sort((a, b) => shuffleKey(a.slug, day) - shuffleKey(b.slug, day));
  const close = pool.map((a) => ({ a, hits: a.like.filter((l) => loved.has(plain(l))) })).filter((x) => x.hits.length)
    .sort((x, y) => y.hits.length - x.hits.length).slice(0, n - 1)
    .map(({ a, hits }) => ({ artist: a, reason: `Because you like ${hits.slice(0, 2).join(" and ")}` }));
  const out: Suggestion[] = [...close];
  const has = (a: Artist) => out.some((s) => s.artist.slug === a.slug);

  const homes = FOLLOWED.filter((a) => loved.has(plain(a.name))).map((a) => a.genre);
  const mine = new Set<GenreId>([...taste.genres, ...homes, ...close.map((s) => s.artist.genre)]);
  const turns = (taste.genres.length ? taste.genres : mine.size ? [...mine] : GENRES.map((g) => g.id)).slice()
    .sort((a, b) => shuffleKey(a, day) - shuffleKey(b, day));
  const room = mine.size && mine.size < GENRES.length ? n - 1 : n;
  for (let round = 0; out.length < room && round < 12; round++) {
    for (const g of turns) {
      const next = pool.find((a) => a.genre === g && !has(a));
      if (next && out.length < room) out.push({ artist: next, reason: genreOf(g)!.label });
    }
  }
  if (room < n) {
    const surprise = pool.find((a) => !mine.has(a.genre) && !has(a));
    if (surprise) out.push({ artist: surprise, reason: `Something different: ${genreOf(surprise.genre)!.label}` });
  }
  return out;
}

/** Is this artist named in an event's title? Whole words only, so "Geese" never matches "Mongeese". */
export function playsIn(title: string, artist: string): boolean {
  const name = slugOf(artist);
  return name.length > 3 && `-${slugOf(title)}-`.includes(`-${name}-`);
}
