// Photos of the actual place for public places (parks, trails, landmarks, museums, venues):
// the lead photo of the place's Wikipedia article, only when it is freely licensed on
// Wikimedia Commons. Shown with the author and licence, linked to the file page, and admins
// can hide any of them like website photos. Brenden (Dec 2026): a trail should show that
// trail, not a random scenic stock photo.
//
// Fetched by the server (Vercel) in the background and stored in site_photos with a credit.
// Add a place by mapping its activity id to the exact English Wikipedia article title.

import { IDEA_WIKI } from "./ideas";
import placeWiki from "./data/place-wiki.json";

export const WIKI_TITLES: Record<string, string> = {
  // Matched by name and location (within 400 m, parks 1.5 km), then by the photo's own file name, Dec 23, 2026.
  ...placeWiki,
  // London, Ontario
  ldn_tvp: "Thames Valley Parkway",
  ldn_springbank: "Springbank Park",
  "ldn_fanshawe-ca": "Fanshawe Conservation Area",
  "ldn_westminster-ponds": "Westminster Ponds",
  ldn_medway: "Medway Creek",
  ldn_boler: "Boler Mountain",
  "ldn_storybook-skating": "Storybook Gardens",
  "ldn_victoria-park-rink": "Victoria Park, London, Ontario",
  "ldn_covent-market": "Covent Garden Market (London, Ontario)",
  "ldn_covent-rink": "Covent Garden Market (London, Ontario)",
  "ldn_western-fair-market": "Western Fair District",
  "ldn_canada-games-pool": "Canada Games Aquatic Centre",
  "ldn_museum-london": "Museum London",
  "ldn_grand-theatre": "Grand Theatre (London, Ontario)",
  ldn_aeolian: "Aeolian Hall (London, Ontario)",
  ldn_palace: "Palace Theatre (London, Ontario)",
  "ldn_jet-museum": "Jet Aircraft Museum",
  ldn_radar: "Secrets of Radar Museum",
  ldn_archaeology: "Museum of Ontario Archaeology",
  ldn_banting: "Banting House",
  "ldn_eldon-house": "Eldon House",
  "ldn_pioneer-village": "Fanshawe Pioneer Village",
  ldn_cronyn: "Hume Cronyn Memorial Observatory",
  "ldn_childrens-museum-adults": "100 Kellogg Lane",
  "ldn_london-knights": "Canada Life Place",
  "ldn_london-majors": "Labatt Memorial Park",
  "ldn_port-stanley": "Port Stanley, Ontario",
  "ldn_grand-bend": "Pinery Provincial Park",
  ldn_stratford: "Festival Theatre (Stratford, Ontario)",
  ldn_komoka: "Komoka Provincial Park",
  // Toronto (places and day trips from Toronto)
  "tor_toronto-island": "Toronto Islands",
  "tor_high-park": "High Park",
  "tor_martin-goodman": "Martin Goodman Trail",
  "tor_scarborough-bluffs": "Scarborough Bluffs",
  "tor_tommy-thompson": "Tommy Thompson Park",
  "tor_rouge-park": "Rouge National Urban Park",
  "tor_nathan-phillips-skate": "Nathan Phillips Square",
  tor_bentway: "The Bentway",
  "tor_harbourfront-rink": "Harbourfront Centre",
  "tor_cn-tower-edgewalk": "CN Tower",
  "tor_st-lawrence-market": "St. Lawrence Market",
  "tor_kensington-market": "Kensington Market",
  "tor_chinatown-crawl": "Chinatown, Toronto",
  "tor_evergreen-brick-works": "Evergreen Brick Works",
  "tor_distillery-district": "Distillery District",
  tor_ago: "Art Gallery of Ontario",
  tor_rom: "Royal Ontario Museum",
  tor_gardiner: "Gardiner Museum",
  tor_tiff: "TIFF Bell Lightbox",
  "tor_massey-hall": "Massey Hall",
  "tor_tpl-reference": "Toronto Reference Library",
  "tor_casa-loma": "Casa Loma",
  tor_hhof: "Hockey Hall of Fame",
  tor_ripleys: "Ripley's Aquarium of Canada",
  "tor_allan-gardens": "Allan Gardens",
  "tor_botanical-garden": "Edwards Gardens",
  tor_leafs: "Scotiabank Arena",
  "tor_blue-jays": "Rogers Centre",
  tor_tfc: "BMO Field",
  tor_coliseum: "Coca-Cola Coliseum",
  "tor_hood-kensington": "Kensington Market",
  "tor_hood-queen-west": "Trinity Bellwoods Park",
  "tor_hood-leslieville": "Leslieville",
  "tor_hood-junction": "The Junction",
  "tor_hood-danforth": "Greektown, Toronto",
  "tor_hood-roncesvalles": "Roncesvalles, Toronto",
  "tor_hood-beaches": "The Beaches",
  "tor_hood-yorkville": "Yorkville, Toronto",
  "tor_hood-little-italy": "Little Italy, Toronto",
  "tor_hood-koreatown": "Koreatown, Toronto",
  "tor_hood-india-bazaar": "Gerrard India Bazaar",
  "tor_trip-niagara-falls": "Niagara Falls",
  "tor_trip-notl": "Niagara-on-the-Lake",
  "tor_trip-hamilton-falls": "Webster's Falls",
  "tor_trip-rbg": "Royal Botanical Gardens (Ontario)",
  "tor_trip-elora": "Elora Gorge",
  "tor_trip-st-jacobs": "St. Jacobs Farmers' Market",
  "tor_trip-blue-mountain": "Blue Mountain Resort",
  "tor_trip-pec": "Prince Edward County, Ontario",
  "tor_trip-algonquin": "Algonquin Provincial Park",
  "tor_trip-wasaga": "Wasaga Beach",
  "tor_trip-bruce": "Flowerpot Island",
  "tor_trip-rattlesnake": "Rattlesnake Point",
  "tor_trip-stratford": "Stratford Festival",
  "tor_trip-wonderland": "Canada's Wonderland",
  "tor_trip-ottawa": "Parliament Hill",
  // Hobby and skill ideas (idea_, tor_idea_): the photo from the article about the activity itself.
  ...IDEA_WIKI,
};

const UA = { "user-agent": "LivelyPilot/1.0 (https://life-discovery-app.vercel.app)" };
const FREE = /^(cc|public domain|pd|cc0)/i;
const strip = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();

export interface WikiPhoto { activityId: string; image: string | null; credit?: string; creditUrl?: string }

async function getJson(url: string, ms = 6000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Look up free lead photos for up to 40 places at once. A place without one gets image null. */
export async function fetchWikiPhotos(ids: string[]): Promise<WikiPhoto[]> {
  const want = ids.filter((id) => WIKI_TITLES[id]).slice(0, 40);
  if (!want.length) return [];
  // A title starting "File:" names a Commons photo directly (picked by hand for an idea whose
  // article has no good lead photo); everything else is an article whose lead photo we use.
  const direct = new Map(want.filter((id) => WIKI_TITLES[id].startsWith("File:")).map((id) => [id, WIKI_TITLES[id].slice(5).replace(/ /g, "_")]));
  const titles = [...new Set(want.filter((id) => !direct.has(id)).map((id) => WIKI_TITLES[id]))];
  // 1. Lead image file name of each article (pilicense=free leaves out non-free images).
  const q = new URLSearchParams({ action: "query", format: "json", redirects: "1", prop: "pageimages", piprop: "name", pilicense: "free", titles: titles.join("|") });
  const r = titles.length ? await getJson(`https://en.wikipedia.org/w/api.php?${q}`) : { query: {} };
  if (!r?.query) return [];
  const alias = new Map<string, string>();
  for (const n of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) alias.set(n.from, n.to);
  const resolve = (t: string) => { let x = t; for (let i = 0; i < 3 && alias.has(x); i++) x = alias.get(x)!; return x; };
  const fileOf = new Map<string, string>();
  // Logos and diagrams (usually .png/.svg) aren't photos of the place.
  const isPhoto = (f: string) => /\.jpe?g$/i.test(f) && !/logo|map|plan|diagram|sign_?only/i.test(f);
  for (const p of Object.values(r.query.pages ?? {}) as { title: string; pageimage?: string }[]) if (p.pageimage && isPhoto(p.pageimage)) fileOf.set(p.title, p.pageimage);
  // 2. The file on Commons: a 1280px copy, author and licence. Files only on English Wikipedia
  // (usually non-free) aren't on Commons, so they drop out here.
  const files = [...new Set([...fileOf.values(), ...direct.values()])];
  const info = new Map<string, { image: string; credit: string; creditUrl: string }>();
  if (files.length) {
    const c = new URLSearchParams({ action: "query", format: "json", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1280", titles: files.map((f) => `File:${f}`).join("|") });
    const cr = await getJson(`https://commons.wikimedia.org/w/api.php?${c}`);
    const cAlias = new Map<string, string>((cr?.query?.normalized ?? []).map((n: { from: string; to: string }) => [n.to, n.from]));
    for (const p of Object.values(cr?.query?.pages ?? {}) as { title: string; missing?: string; imageinfo?: { thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value: string }> }[] }[]) {
      const ii = p.imageinfo?.[0];
      if (p.missing !== undefined || !ii?.thumburl) continue;
      const m = ii.extmetadata ?? {};
      const license = strip(m.LicenseShortName?.value ?? "");
      if (!FREE.test(license)) continue;
      const artist = strip(m.Artist?.value ?? "").slice(0, 60) || "Wikimedia Commons contributor";
      const name = (cAlias.get(p.title) ?? p.title).replace(/^File:/, "");
      info.set(name.replace(/ /g, "_"), { image: ii.thumburl, credit: `${artist} · ${license} · Wikimedia Commons`, creditUrl: ii.descriptionurl ?? "https://commons.wikimedia.org" });
    }
  }
  return want.map((id) => {
    const f = direct.get(id) ?? fileOf.get(resolve(WIKI_TITLES[id]));
    const hit = f ? info.get(f.replace(/ /g, "_")) : undefined;
    return hit ? { activityId: id, ...hit } : { activityId: id, image: null };
  });
}
