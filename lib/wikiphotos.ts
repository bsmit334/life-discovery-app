// Photos of the actual place for public places (parks, trails, landmarks, museums, venues):
// the lead photo of the place's Wikipedia article, only when it is freely licensed on
// Wikimedia Commons. Shown with the author and licence, linked to the file page, and admins
// can hide any of them like website photos. Brenden (Dec 2026): a trail should show that
// trail, not a random scenic stock photo.
//
// Fetched by the server (Vercel) in the background and stored in site_photos with a credit.
// Add a place by mapping its activity id to the exact English Wikipedia article title.

export const WIKI_TITLES: Record<string, string> = {
  // London, Ontario
  ldn_tvp: "Thames Valley Parkway",
  ldn_springbank: "Springbank Park",
  "ldn_fanshawe-ca": "Fanshawe Conservation Area",
  "ldn_westminster-ponds": "Westminster Ponds",
  ldn_medway: "Medway Creek",
  ldn_boler: "Boler Mountain",
  "ldn_storybook-skating": "Storybook Gardens",
  "ldn_victoria-park-rink": "Victoria Park (London, Ontario)",
  "ldn_covent-market": "Covent Garden Market (London, Ontario)",
  "ldn_covent-rink": "Covent Garden Market (London, Ontario)",
  "ldn_western-fair-market": "Western Fair District",
  "ldn_canada-games-pool": "Canada Games Aquatic Centre",
  "ldn_museum-london": "Museum London",
  "ldn_grand-theatre": "Grand Theatre (London, Ontario)",
  ldn_aeolian: "Aeolian Hall (London, Ontario)",
  ldn_palace: "Palace Theatre (London, Ontario)",
  "ldn_london-music-hall": "London Music Hall",
  "ldn_jet-museum": "Jet Aircraft Museum",
  ldn_radar: "Secrets of Radar Museum",
  ldn_archaeology: "Museum of Ontario Archaeology",
  ldn_banting: "Banting House",
  "ldn_eldon-house": "Eldon House",
  "ldn_pioneer-village": "Fanshawe Pioneer Village",
  ldn_lpl: "London Public Library",
  ldn_cronyn: "Cronyn Observatory",
  "ldn_childrens-museum-adults": "100 Kellogg Lane",
  "ldn_london-knights": "Canada Life Place",
  "ldn_london-majors": "Labatt Memorial Park",
  "ldn_port-stanley": "Port Stanley, Ontario",
  "ldn_grand-bend": "Pinery Provincial Park",
  ldn_stratford: "Stratford Festival",
  ldn_komoka: "Komoka Provincial Park",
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
  const titles = [...new Set(want.map((id) => WIKI_TITLES[id]))];
  // 1. Lead image file name of each article (pilicense=free leaves out non-free images).
  const q = new URLSearchParams({ action: "query", format: "json", redirects: "1", prop: "pageimages", piprop: "name", pilicense: "free", titles: titles.join("|") });
  const r = await getJson(`https://en.wikipedia.org/w/api.php?${q}`);
  if (!r?.query) return [];
  const alias = new Map<string, string>();
  for (const n of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) alias.set(n.from, n.to);
  const resolve = (t: string) => { let x = t; for (let i = 0; i < 3 && alias.has(x); i++) x = alias.get(x)!; return x; };
  const fileOf = new Map<string, string>();
  for (const p of Object.values(r.query.pages ?? {}) as { title: string; pageimage?: string }[]) if (p.pageimage) fileOf.set(p.title, p.pageimage);
  // 2. The file on Commons: a 1280px copy, author and licence. Files only on English Wikipedia
  // (usually non-free) aren't on Commons, so they drop out here.
  const files = [...new Set([...fileOf.values()])];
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
    const f = fileOf.get(resolve(WIKI_TITLES[id]));
    const hit = f ? info.get(f.replace(/ /g, "_")) : undefined;
    return hit ? { activityId: id, ...hit } : { activityId: id, image: null };
  });
}
