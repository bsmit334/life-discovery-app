// A photo for a dated event card. Uses, in order: the event's own image (unless it's a logo or a
// poster for a different show), the photo of the Lively place it's linked to, a stock photo of what
// the event is (basketball for a Raptors game, an orchestra for a symphony), the venue's own website
// photo, the linked place's stock photo, and finally a general photo for its category.
// Stock photos are Unsplash (free under the Unsplash License). Each was checked by eye, Dec 22, 2026.
import type { CityEvent } from "./cityEvents";
import { eventImage } from "./photoFilter";
import { CATEGORY_PHOTOS, unsplash } from "./photos";
import type { Activity, Category } from "./types";

const POOLS = {
  basketball: ["1533923156502-be31530547c4", "1576683668932-8af4812cbb56", "1648999600048-5410bc413bd9", "1626003573503-2e088d82c647", "1546519638-68e109498ffc", "1584992120020-defa7d36fdfb", "1608245449230-4ac19066d2d0"],
  womensHockey: ["1616041042832-24ee0dff18d4", "1517339763538-9bb6c388613a", "1576584520374-c55375496eac", "1607238892590-6a6d2e9867e7"],
  hockey: ["1561917488-91aa9bc0a3a7", "1576584520374-c55375496eac", "1486128105845-91daff43f404", "1608980125376-d72052af1180", "1580748141549-71748dbe0bdc", "1607238892590-6a6d2e9867e7", "1496427473315-1408fac9d594"],
  baseball: ["1475440197469-e367ec8eeb19", "1471295253337-3ceaaedca402", "1785627941142-9c23e32bff03", "1784550806155-01d8e2aba97a"],
  soccer: ["1629217855633-79a6925d6c47", "1522778119026-d647f0596c20", "1569531955323-33c6b2dca44b", "1705593973313-75de7bf95b56"],
  football: ["1629217855633-79a6925d6c47"],
  running: ["1596727362302-b8d891c42ab8", "1613936360976-8f35cf0e5461", "1452626038306-9aae5e071dd3", "1682367905664-e36b30f15b19"],
  cheer: ["1639510478219-459967c2be92", "1589748239338-afe695e833d3"],
  crowd: ["1537228783107-df09e892bdbb"],
  iceShow: ["1509362803586-12d1a67df239", "1587463003505-a89643061a87", "1557398622-b1a9f9a89f8c"],
  comedy: ["1611956425642-d5a8169abd63", "1511671782779-c97d3d27a1d4", "1527261834078-9b37d35a4a32", "1585347110520-7a8a5c77af09", "1485579149621-3123dd979885", "1619067321513-bb55a012e9b2", "1546872006-42c78c0ccb29"],
  christmasCarol: ["1503095396549-807759245b35", "1585699324551-f6c309eedeca"],
  musical: ["1576724196706-3f23f51ea351", "1562329265-95a6d7a83440", "1615414047026-802692414b79"],
  theatre: ["1503095396549-807759245b35", "1562329265-95a6d7a83440", "1514306191717-452ec28c7814", "1615414047026-802692414b79"],
  nye: ["1498931299472-f7a63a5a1cfa", "1560986752-2e31d9507413", "1535379665706-aea78de84a41", "1500212802521-de7d7426f496"],
  lunar: ["1541379889336-70f26e4c4617", "1708840250299-18857298ab8a", "1519181245277-cffeb31da2e3", "1695757826949-d1ad49ab4386"],
  xmasMarket: ["1602521878553-8268e4c6f72d", "1544212415-b269f18bf7ed", "1766086893303-1494a76d1980", "1544212415-85fec3f52087"],
  parade: ["1608787721361-a8231d655d72", "1638752096611-dce2ed9195e7"],
  lights: ["1512474932049-78ac69ede12c", "1734978052989-9b266db19e66", "1612477431581-7d0c5eeb2093", "1672842149875-9b5f4d70adf7", "1659944803399-f1fb6341c470", "1636975033611-935e3f5efaa1", "1543589077-47d81606c1bf", "1545622783-b3e021430fee"],
  maple: ["1552314971-d2feb3513949", "1552587210-5cc4cd7d13c3"],
  carShow: ["1505691730847-e62da813ed0e", "1614909598993-741710e85f69", "1589553939640-3a6b11675c92", "1511075496994-5298164dae11"],
  boat: ["1646338176794-bc3e3ff71cb7", "1629181509234-9c51db33b92d"],
  crystal: ["1627764574958-fb54cd7d7448", "1621329109234-d7657d2f3846", "1761706280181-2c6e27098288", "1632980205460-e490e885e848"],
  comicCon: ["1697480157582-43d68447f959", "1735720518739-3f519a8b5a73", "1717185891319-6bf096fba62f", "1573658070990-e4c084b95cc5"],
  cards: ["1791754163188-cc13d5b76fe3", "1613771404721-1f92d799e49f", "1607310072828-4235fbda4168", "1611931960487-4932667079f1"],
  market: ["1776409933815-3497439f829a", "1488459716781-31db52582fe9"],
  beer: ["1584225064536-d0fbc0a10f18", "1708706807844-1fd689c1d952", "1698925724585-80e161c60a9a", "1641631366865-8f7aa9fbc584"],
  wine: ["1598306442928-4d90f32c6866", "1610065333275-b3e5c63fc872"],
  foodFest: ["1773395664035-220dd736c2a4", "1683731505481-a529c4df34f8"],
  techTalk: ["1582192730841-2a682d7375f9", "1531058020387-3be344556be6"],
  pride: ["1566835770430-27dde2eb4367", "1561057160-ce83b1bd72f4", "1776280511104-6fa1fc671293", "1573339584805-6ed85958b6e8"],
  film: ["1640127249305-793865c2efe1", "1771574203200-0ec88f162fe0"],
  trivia: ["1677188010559-0667a1ed33a0", "1606167668584-78701c57f13d"],
  art: ["1792308218346-f70d9c580cf2", "1732801134112-23827e7cbd0d"],
  caribbean: ["1642076195906-2804dead9a7e", "1759807966328-7379fadd1fd6"],
  fair: ["1633289692767-7b7b990005ab", "1570494362424-2f53c0b9698b"],
  family: ["1636717944794-858fe2fea698", "1585699324551-f6c309eedeca"],
  choir: ["1720186576697-24c1496a07e1", "1482627750753-afdba16659ef"],
  piano: ["1684784176798-aae206e325e7", "1612016410921-264f6afed556", "1547931295-64c05303a15b"],
  orchestra: ["1763627516727-2ca3e324fa59", "1465847899084-d164df4dedc6", "1519683109079-d5f539e1542f", "1551696785-927d4ac2d35b", "1779297756627-e0bf0b6f2e0f"],
  jazz: ["1707944494732-e706d511456d", "1415201364774-f6f0bb35f28f", "1581283869631-baae04233b04", "1725830071503-d705ef4a0975", "1629907451365-6731862a0d32"],
  folk: ["1510915361894-db8b60106cb1", "1599467556385-48b57868f038", "1471478331149-c72f17e33c73", "1692553173440-bc496a6f5e19", "1573603088895-d399fbee9653", "1595971294624-80bcf0d7eb24"],
  heavy: ["1498038432885-c6f3f1b912ee", "1565035010268-a3816f98589a", "1605722243979-fe0be8158232", "1629276301820-0f3eedc29fd0"],
  kpop: ["1537365587684-f490102e1225", "1540039155733-5bb30b53aa14"],
  dj: ["1630395822970-acd6a691d97e", "1496337589254-7e19d01cec44", "1578736641330-3155e606cd40", "1581417478175-a9ef18f210c2", "1501386761578-eac5c94b800a", "1545128485-c400e7702796"],
  outdoorMusic: ["1582711012124-a56cf82307a0", "1656401747905-a7fde47b3237", "1656401992374-5ce15b9a11fa", "1769542300531-2f9bf965260c", "1761607531543-ddcda5a7d677"],
  concert: ["1470229722913-7c0e2dbbafd3", "1499364615650-ec38552f4f34", "1540039155733-5bb30b53aa14", "1521547418549-6a31aad7c177", "1533174072545-7a4b6ad7a6c3", "1605722243979-fe0be8158232", "1524368535928-5b5e00ddc76b", "1632054553195-bfd7034fee25", "1565035010268-a3816f98589a", "1501281668745-f7f57925c3b4", "1459749411175-04bf5292ceea", "1514525253161-7a46d19cd819"],
  fitness: ["1761839258420-5c3e2f2e2a74"],
  meetup: ["1753351057311-8fd3c46bc4e2", "1627927518258-b67557570840"],
};
type Pool = keyof typeof POOLS;

// Sports are only looked up for sports events, and music for music events, so "Raptors vs. Jazz"
// is never a concert and "Tour" in a comedian's title isn't one either.
const SPORTS: [RegExp, Pool][] = [
  [/\b(raptors|basketball|globetrotters|nba|wnba|tempo|london lightning)\b/i, "basketball"],
  [/\b(sceptres|pwhl|women'?s hockey)\b/i, "womensHockey"],
  [/\b(maple leafs|leafs|knights|marlies|hockey|nhl|ohl|on ice)\b/i, "hockey"],
  [/\b(blue jays|baseball|majors|mlb|softball)\b/i, "baseball"],
  [/\b(toronto fc|tfc|fc london|soccer|world cup|inter toronto|futsal)\b/i, "soccer"],
  [/\b(argonauts|argos|football|cfl|nfl)\b/i, "football"],
  [/\b(marathon|5k|10k|half[- ]marathon|fun run|race day)\b/i, "running"],
  [/\bcheer/i, "cheer"],
];
const MUSIC: [RegExp, Pool][] = [
  [/k-?pop/i, "kpop"],
  [/\b(choir|choirs|chorus|choruses|choral|carols?)\b/i, "choir"],
  [/\bpian(o|ist)\b/i, "piano"],
  [/symphon|orchestra|philharmon|baroque|brahms|beethoven|mozart|classical|\b(trio|quartet)\b/i, "orchestra"],
  [/\b(jazz|blues|soul|swing|big band)\b/i, "jazz"],
  [/\b(folk|acoustic|fiddle|celtic|bluegrass|country|johnny cash|maritimes?|unplugged|songs of|singer-songwriter)\b/i, "folk"],
  [/\b(metal|punk|hardcore|metalcore)\b/i, "heavy"],
  [/\b(dj|edm|techno|house music|rave)\b/i, "dj"],
  [/festival|outdoor|in the park/i, "outdoorMusic"],
];
const STAGE: [RegExp, Pool][] = [
  [/christmas carol|nutcracker/i, "christmasCarol"],
  [/musical|\bjr\b|youth edition|school edition|birdie|sing-?along|ballet/i, "musical"],
];
const ANY: [RegExp, Pool][] = [
  [/disney on ice|stars on ice|ice show|figure skating/i, "iceShow"],
  [/christmas market|holiday market|winter village|christkindl/i, "xmasMarket"],
  [/lunar new year|chinese new year|spring festival|lion dance/i, "lunar"],
  [/new year'?s|\bnye\b|countdown|fireworks/i, "nye"],
  [/\bparade\b/i, "parade"],
  [/christmas carol|nutcracker/i, "christmasCarol"],
  [/\blights?\b|holiday|christmas|xmas|santa|winter ?fest|tree lighting|window walk/i, "lights"],
  [/maple|sugar shack|sugar bush/i, "maple"],
  [/car show|auto ?show|revved|classic cars/i, "carShow"],
  [/\bboat|sportsmen/i, "boat"],
  [/psychic|crystal|tarot|mystic/i, "crystal"],
  [/comic ?con|comicon|comic arts|anime|fan expo|cosplay/i, "comicCon"],
  [/collectib|trading card|sports cards|pok[eé]mon|card show|\btcg\b/i, "cards"],
  [/\bbeer|brew|oktoberfest|\bsips\b/i, "beer"],
  [/\bwine\b/i, "wine"],
  [/\bpride\b/i, "pride"],
  [/caribbean|carnival|caribana/i, "caribbean"],
  [/film|cinema|movie|screening/i, "film"],
  [/trivia|board game|game night|bingo/i, "trivia"],
  [/market|bazaar|craft fair|vendors?\b|makers/i, "market"],
  [/\bfair\b|exhibition|midway/i, "fair"],
  [/taste|food|ribfest|\beats\b|culinary/i, "foodFest"],
  [/\b(gallery|art show|exhibit|art walk|nuit blanche)\b/i, "art"],
  [/tech|startup|talk|lecture|panel|conference|summit/i, "techTalk"],
  [/networking|meet-?up|mixer|social\b/i, "meetup"],
  [/yoga|fitness|workout|bootcamp|pilates/i, "fitness"],
  [/kids|children|family/i, "family"],
];
/** When the title says nothing, the listing's own type does. */
const BY_TAG: [RegExp, Pool][] = [
  [/^comedy$/, "comedy"], [/^theatre$/, "theatre"], [/^music$/, "concert"], [/^nightlife$/, "dj"], [/^sports$/, "crowd"],
  [/^collectibles$/, "cards"], [/^market$/, "market"], [/^food/, "foodFest"], [/^talk$/, "techTalk"], [/^family$/, "family"],
];

const first = (list: [RegExp, Pool][], text: string) => list.find(([re]) => re.test(text))?.[1];
/** What the event is, from its title and type. `sure` means the title itself named it. */
function topicOf(title: string, tags: string[], category: Category): { pool: Pool; sure: boolean } | undefined {
  const has = (t: string) => tags.includes(t);
  const byTag = () => { for (const t of tags) { const p = first(BY_TAG, t); if (p) return { pool: p, sure: false }; } };
  const named = (p?: Pool) => (p ? { pool: p, sure: true } : undefined);
  if (has("sports")) return named(first(SPORTS, title)) ?? byTag();
  if (has("comedy")) return { pool: "comedy", sure: false };
  if (has("theatre")) return named(first(STAGE, title)) ?? byTag();
  if (has("music")) return named(first(MUSIC, title)) ?? byTag();
  // No type to go by (events members add): a named team or show first, then the wider words.
  return named((category === "movement" ? first(SPORTS, title) : undefined) ?? first(ANY, title))
    ?? (/stand-?up|comed|improv|open mic|roast/i.test(title) ? { pool: "comedy", sure: false } : undefined)
    ?? named(/theatre|musical|opera|\bpanto|cabaret/i.test(title) ? "theatre" : undefined)
    ?? named(first(SPORTS, title) ?? first(MUSIC.filter(([, p]) => p !== "outdoorMusic"), title))
    ?? named(/concert|live music|\bband\b/i.test(title) ? "concert" : /party|club night|dance/i.test(title) ? "dj" : undefined)
    ?? byTag();
}

type Ev = Pick<CityEvent, "imageUrl" | "activityId" | "venue" | "category" | "title"> & Partial<Pick<CityEvent, "id" | "imageCredit" | "url" | "tags">>;
/** `credit` is set when the photo came from a real website: show "Photo: site" linked back. */
export interface EventPhoto { src: string; generic: boolean; credit?: { label: string; url: string } }

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|london|ontario|on)\b/g, " ").replace(/\s+/g, " ").trim();
const photoOf = (a: Activity) => a.media.site?.image ?? a.media.url;
const hash = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };

export function eventPhoto(e: Ev, activities: Activity[], used: Set<string> = new Set()): EventPhoto {
  const r = pick(e, activities, used);
  used.add(r.src);
  return r;
}

/** `used` holds photos already shown in the same row, so similar events get different stock photos. */
function pick(e: Ev, activities: Activity[], used: Set<string>): EventPhoto {
  const own = eventImage(e.imageUrl);
  if (own) return { src: own, generic: false, credit: e.imageCredit && e.url ? { label: e.imageCredit, url: e.url } : undefined };
  const linked = e.activityId ? activities.find((a) => a.id === e.activityId) : undefined;
  if (linked?.media.site?.image) return { src: linked.media.site.image, generic: false, credit: { label: linked.media.site.label, url: linked.media.site.url } };
  const topic = topicOf(e.title, e.tags ?? [], e.category);
  const stock = () => {
    // Each event starts at its own place in the pool, so the same game or show keeps its photo.
    const options = POOLS[topic!.pool].map((id) => unsplash(id, 600, 1.33));
    const from = e.id ? hash(e.id) % options.length : 0;
    const turned = [...options.slice(from), ...options.slice(0, from)];
    return { src: turned.find((u) => !used.has(u)) ?? turned[0], generic: false };
  };
  if (topic?.sure) return stock();
  const venue = norm(e.venue || "");
  if (venue.length >= 4) {
    // Only the venue's own website photo: a stock photo of a park or hall says little about the event.
    const place = activities.find((a) => {
      if (!a.address || a.isDemo || !a.media.site?.image) return false;
      const t = norm(a.title);
      return t.length >= 4 && (venue === t || venue.startsWith(`${t} `) || t.startsWith(`${venue} `) || venue.includes(` ${t} `) || venue.endsWith(` ${t}`));
    });
    if (place) return { src: place.media.site!.image, generic: false, credit: { label: place.media.site!.label, url: place.media.site!.url } };
  }
  if (topic) return stock();
  if (linked && photoOf(linked)) return { src: photoOf(linked)!, generic: false };
  return { src: GENERAL[e.category] ?? CATEGORY_PHOTOS[e.category], generic: true };
}

/** The usual category photos are of one activity (rock climbing, a classic car), which is wrong for an event about another. */
const GENERAL: Partial<Record<Category, string>> = {
  movement: unsplash(POOLS.fitness[0], 400, 1),
  collecting: unsplash(POOLS.market[0], 400, 1),
  community: unsplash(POOLS.meetup[0], 400, 1),
};
