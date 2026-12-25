// Ideas from the master lists (London "idea_<key>", Toronto "tor_idea_<key>") with real
// descriptions, useful next steps and a link to act on, applied when listings are read so the
// live database doesn't need re-seeding. Brenden (Dec 21, 2026): "Barbering and hair: Cut hair."
// with a woodworking photo isn't good enough; every item needs a useful description, a photo
// that matches or none, and a clear call to action.
import { IDEAS, type Idea } from "../master";
import { LONDON_ONLY_IDEAS, TORONTO_STARTS, TORONTO_SUMMARIES } from "../toronto/ideas";
import type { Activity, Category } from "../types";
import { IDEA_PHOTO } from "../listingPhotos";
import { WRONG_STOCK_PHOTO } from "../stockFixes";
import { IDEA_TEXT_1, type IdeaText } from "./content1";
import { IDEA_TEXT_2 } from "./content2";
import { IDEA_TEXT_3 } from "./content3";
import { IDEA_TEXT_4 } from "./content4";
import { IDEA_TEXT_5 } from "./content5";

export const IDEA_TEXT: Record<string, IdeaText> = { ...IDEA_TEXT_1, ...IDEA_TEXT_2, ...IDEA_TEXT_3, ...IDEA_TEXT_4, ...IDEA_TEXT_5 };
const BY_KEY = new Map<string, Idea>(IDEAS.map((i) => [i.key, i]));

// Ideas with a hand-picked photo (lib/listingPhotos.ts) don't need one from Wikipedia: those lead photos were old paintings, diagrams or the wrong thing.
/** Activity id -> Wikipedia article whose free lead photo shows the subject (see lib/wikiphotos.ts). */
export const IDEA_WIKI: Record<string, string> = {};
for (const [key, [, wiki]] of Object.entries(IDEA_TEXT)) {
  if (!wiki || key in IDEA_PHOTO) continue;
  IDEA_WIKI[`idea_${key}`] = wiki;
  if (!LONDON_ONLY_IDEAS.has(key)) IDEA_WIKI[`tor_idea_${key}`] = wiki;
}

/** London "where to start" notes from the research sheet that read like notes to ourselves. */
const LONDON_STARTS: Record<string, string> = {
  "pok-mon-tcg-collecting": "Card Cycle, Pokanada, Heaven's Collectibles, Mana Lounge, Game Cycle",
  "one-piece-card-game": "", "disney-lorcana": "", "yu-gi-oh": "",
  "lego-building-sets": "", "lego-user-group-build-nights": "", "paint-your-own-pottery": "",
  "welding-basics": "Fanshawe College continuing education",
  "3d-printing": "London Public Library (ask about its makerspace services)",
  "live-music-at-bars": "Richmond Tavern",
  "esports-teams": "Fanshawe and Western esports clubs",
  "theatre-ushering": "Grand Theatre and Palace Theatre (ask about volunteer ushers)",
  "wine-tasting": "Wineries within a short drive (see the Map)",
  "concert-going": "See What's on", "food-festivals": "See What's on",
  "music-festivals": "Sunfest, Home County, Rock the Park (see What's on)",
  "open-your-first-booster-pack-at-a-shop": "Card shops on the Map",
};

/** Official pages worth a tap, for ideas where one clearly helps. Checked Dec 21, 2026. */
const IDEA_LINKS: Record<string, [string, string][]> = {
  "public-speaking-toastmasters": [["Find a Toastmasters club", "https://www.toastmasters.org/find-a-club"]],
  "run-your-first-5k": [["parkrun Canada (free weekly 5K)", "https://www.parkrun.ca"]],
  "training-for-a-5k-half-marathon": [["parkrun Canada (free weekly 5K)", "https://www.parkrun.ca"]],
  fishing: [["Ontario fishing licences", "https://www.ontario.ca/page/fishing-licences"]],
  "ice-fishing": [["Ontario fishing licences", "https://www.ontario.ca/page/fishing-licences"]],
  "blood-and-plasma-donation": [["Book with Canadian Blood Services", "https://www.blood.ca"]],
  "first-aid-and-cpr": [["Canadian Red Cross courses", "https://www.redcross.ca/training-and-certification"], ["St. John Ambulance courses", "https://www.sja.ca"]],
  "wilderness-first-aid": [["Canadian Red Cross courses", "https://www.redcross.ca/training-and-certification"]],
  "driving-g2-to-g": [["Book a road test at DriveTest", "https://drivetest.ca"]],
  "drone-photography": [["Transport Canada drone rules", "https://tc.canada.ca/en/aviation/drone-safety"]],
  "ham-radio": [["Radio Amateurs of Canada", "https://www.rac.ca"]],
  geocaching: [["Geocaching map", "https://www.geocaching.com"]],
  "plant-and-tree-id": [["iNaturalist", "https://www.inaturalist.org"]],
  "citizen-science": [["iNaturalist", "https://www.inaturalist.org"], ["Zooniverse projects", "https://www.zooniverse.org"]],
  birdwatching: [["Merlin bird ID app", "https://merlin.allaboutbirds.org"], ["eBird hotspots", "https://ebird.org/hotspots"]],
  "habitat-for-humanity-builds": [["Habitat for Humanity Canada", "https://habitat.ca"]],
  "working-holiday-visa": [["International Experience Canada", "https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/iec.html"]],
  "personal-finance-and-investing": [["Financial Consumer Agency of Canada", "https://www.canada.ca/en/financial-consumer-agency.html"]],
  "coding-python-web-dev": [["freeCodeCamp (free)", "https://www.freecodecamp.org"]],
  "online-courses-coursera-khan": [["Khan Academy (free)", "https://www.khanacademy.org"], ["Coursera", "https://www.coursera.org"]],
  "3d-modeling-blender": [["Download Blender (free)", "https://www.blender.org"]],
  "game-development": [["Godot engine (free)", "https://godotengine.org"]],
  "game-jams": [["Game jams on itch.io", "https://itch.io/jams"]],
  "rubik-s-cube-speedcubing": [["WCA competitions", "https://www.worldcubeassociation.org/competitions"]],
  "car-camping": [["Ontario Parks reservations", "https://reservations.ontarioparks.ca"]],
  "camp-overnight": [["Ontario Parks reservations", "https://reservations.ontarioparks.ca"]],
  "backcountry-canoe-trips": [["Algonquin Provincial Park", "https://www.ontarioparks.ca/park/algonquin"]],
  "therapy-and-counselling": [["ConnexOntario (free, 24/7 help finding services)", "https://www.connexontario.ca"]],
  "meetup-groups": [["Meetup", "https://www.meetup.com"]],
  "scuba-diving-certification": [["Find a PADI dive shop", "https://www.padi.com/dive-shops"]],
  "cybersecurity-basics-and-ctfs": [["picoCTF (free beginner challenges)", "https://picoctf.org"]],
  "nanowrimo-style-writing-sprints": [],
  "st-jacobs-farmers-market": [["St. Jacobs Farmers' Market", "https://www.stjacobsmarket.com"]],
  "niagara-falls": [["Niagara Parks", "https://www.niagaraparks.com"]],
  "jam-pickles-and-preserving": [["Health Canada: home canning safety", "https://www.canada.ca/en/health-canada/services/general-food-safety-tips/home-canning-safety.html"]],
  "clubs-for-55-and-older": [["Find a Seniors Active Living Centre in Ontario", "https://www.ontario.ca/page/find-seniors-active-living-centre-program-near-you"]],
  "watch-a-knights-game": [["London Knights tickets", "https://londonknights.com"]],
};

/** Pages for one city: the club, the City's program or the group named in "where to start". Each opened Dec 25, 2026. */
const LOCAL_LINKS: Record<string, Partial<Record<"London" | "Toronto", [string, string][]>>> = {
  "bridge-card-game": { London: [["London Bridge Centre", "https://site.pianola.net/london-bridge-centre"]], Toronto: [["University of Toronto Bridge Club lessons", "https://sites.utoronto.ca/bridge/learn.html"]] },
  "tai-chi": { London: [["Taoist Tai Chi in London", "https://www.taoist.org/locations/london/"]], Toronto: [["Taoist Tai Chi in Toronto", "https://www.taoist.org/locations/toronto"]] },
  "lawn-bowling": { Toronto: [["West Toronto Lawn Bowling Club", "https://www.torontolawnbowling.ca/"]] },
  aquafit: { London: [["London pools: drop-in schedule", "https://london.ca/living-london/recreation/aquatics/aquatics-program-registration-drop-schedule"]] },
  "folk-and-country-dancing": { London: [["Scottish country dancing in London", "https://sites.google.com/view/rscdslondonontariocanada"]] },
  "community-band": { London: [["New Horizons Band at Western", "https://www.music.uwo.ca/outreach/new-horizons-band.html"]] },
  "garden-clubs-and-flower-shows": { London: [["London Horticultural Society", "https://gardenontario.org/society-listing/entry/2225/"]] },
  "repair-cafe": { London: [["London Repair Café", "https://dandelion.events/o/ics/a/london-repair-cafe"]] },
  "clubs-for-55-and-older": {
    London: [["City of London seniors' centres", "https://london.ca/living-london/recreation/seniors-recreation-opportunities"]],
    Toronto: [["City of Toronto programs for older adults", "https://www.toronto.ca/community-people/children-parenting/seniors-services/seniors-recreation-and-things-to-do/"]],
  },
};

/** Ideas you do on your own (a habit, an app, an online course): no "near you" map search. */
const AT_HOME = /^(journaling|gratitude|sleep|digital detox|healthy eating|meal prep|typing|reading|memory training|content creator|blogging|streaming|speedrunning|online course|origami|hosting|dinner party|solo travel|road trip|backpacking|working holiday visa|volunteering abroad|toronto|niagara falls|detroit|bayfield ontario|st\. jacobs farmers market|lights on stratford|freelancing|negotiation|time management|ai workshop|productivity|coding bootcamp|citizen science|geocaching|data analytics|graphic design|ux design|video editing course|blender course|web design|game jam|lego mocs?|crossword puzzles|photo album|bullet journal|family recipe book|recording family stories|letter writing|skincare routine|spa night at home|vision board|themed movie night|romance and fantasy books|paint by numbers|diamond painting|adult colouring)/i;

/** Library and recreation pages per city, for ideas they're the obvious place to start. */
const CITY_LINKS: Record<"London" | "Toronto", { library: [string, string]; rec: [string, string] }> = {
  London: { library: ["London Public Library programs", "https://www.lpl.ca"], rec: ["City of London recreation programs", "https://london.ca/living-london/recreation"] },
  Toronto: { library: ["Toronto Public Library programs", "https://www.torontopubliclibrary.ca"], rec: ["City of Toronto recreation programs", "https://www.toronto.ca/explore-enjoy/recreation/"] },
};
const LIBRARY = new Set(["book-clubs", "creative-writing", "learn-a-new-language", "genealogy", "3d-printing", "reading-challenge", "lectures-and-talks", "resume-and-interview-skills", "zines", "jigsaw-puzzles", "write-your-life-story", "cookbook-club", "romance-and-fantasy-reading"]);
const REC = new Set(["swimming-lessons-adult", "outdoor-skating", "rec-ice-hockey-and-shinny", "badminton", "table-tennis", "tennis", "skateboarding", "tobogganing", "pickleball", "gentle-yoga-and-stretching", "dance-fitness"]);

export const webSearch = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

/** `local`: something you go and do somewhere, so the page shows places on our own map and `cta` is only the fallback. */
export interface IdeaExtra { local?: boolean; cta: { label: string; url: string }; links: { label: string; url: string }[] }

function ideaKey(id: string): { key: string; city: "London" | "Toronto" } | undefined {
  if (id.startsWith("tor_idea_")) return { key: id.slice(9), city: "Toronto" };
  if (id.startsWith("idea_")) return { key: id.slice(5), city: "London" };
}

const sentence = (s: string) => (/[.!?)]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** The idea's next steps and links: a named place to start, a search near you, and official pages. */
export function ideaExtras(id: string): (IdeaExtra & { where: string; text: IdeaText; idea: Idea; city: "London" | "Toronto" }) | undefined {
  const k = ideaKey(id);
  const idea = k && BY_KEY.get(k.key);
  const text = k && IDEA_TEXT[k.key];
  if (!k || !idea || !text) return;
  const where = (k.city === "Toronto" ? TORONTO_STARTS[k.key] : LONDON_STARTS[k.key] ?? idea.start)?.trim() ?? "";
  const search = text[2] ?? idea.title;
  const cityName = k.city === "Toronto" ? "Toronto, ON" : "London, ON";
  const links = (IDEA_LINKS[k.key] ?? []).map(([label, url]) => ({ label, url }));
  for (const [label, url] of LOCAL_LINKS[k.key]?.[k.city] ?? []) links.push({ label, url });
  if (LIBRARY.has(k.key)) links.push({ label: CITY_LINKS[k.city].library[0], url: CITY_LINKS[k.city].library[1] });
  if (REC.has(k.key)) links.push({ label: CITY_LINKS[k.city].rec[0], url: CITY_LINKS[k.city].rec[1] });
  if (/What's on/i.test(where)) links.unshift({ label: "What's on", url: "/events" });
  else if (/the Map/i.test(where)) links.unshift({ label: "Open the Map", url: "/map" });
  const local = !AT_HOME.test(search);
  const cta = !local
    ? links[0] && !links[0].url.startsWith("/") ? links.shift()! : { label: `Learn more about ${idea.title.replace(/\s*\(.*\)$/, "").toLowerCase()}`, url: webSearch(`${search} beginner guide`) }
    : { label: `Search the web: ${search}`, url: webSearch(`${search} ${cityName}`) };
  return { local, cta, links, where, text, idea, city: k.city };
}

// Demo listings (act_) are example ideas shown in both cities. They name fictional businesses,
// so each one borrows a real next step instead: the matching idea's search in the city being
// browsed, or a direct link.
type DemoStep = { idea: string } | { search: string } | { label: string; url: string } | { library: true };
const DEMO: Record<string, DemoStep> = {
  act_001: { idea: "pasta-making" }, act_002: { idea: "sourdough-and-bread-baking" }, act_003: { search: "dumpling making class" },
  act_004: { search: "farmers market" }, act_005: { idea: "fermentation-kimchi-kombucha" }, act_010: { idea: "golf-simulators" },
  act_011: { idea: "stand-up-paddleboarding" }, act_013: { idea: "film-photography" }, act_014: { idea: "open-mic-music" },
  act_015: { idea: "woodworking" }, act_016: { idea: "drawing-and-sketching" }, act_017: { idea: "ukulele" },
  act_018: { idea: "model-kits-gunpla-tamiya" }, act_019: { search: "classic car show cruise night" }, act_020: { search: "trading card game store" },
  act_021: { idea: "vintage-clothing" }, act_022: { idea: "bike-repair" }, act_024: { idea: "first-solo-trip" },
  act_025: { search: "waterfalls near Hamilton" },
  act_026: { label: "VIA Rail: London to Toronto", url: "https://www.viarail.ca/en/explore-our-destinations/trains/ontario-and-quebec/london-to-toronto" },
  act_027: { idea: "language-exchange-meetups" }, act_028: { idea: "book-clubs" }, act_029: { idea: "stargazing" },
  act_030: { idea: "game-development" }, act_031: { idea: "first-aid-and-cpr" }, act_032: { idea: "gardening-community-plots" },
  act_034: { idea: "concert-going" }, act_035: { idea: "park-and-river-cleanups" }, act_036: { idea: "bar-trivia-nights" },
  act_037: { label: "Explore careers and who to ask", url: "/careers" }, act_038: { label: "Pick a side project", url: "/hustles" },
  act_039: { search: "startup incubator pitch night" }, act_040: { library: true },
};

/** Next step for a demo listing, in the city being browsed. */
export function demoExtras(id: string, city: "London" | "Toronto"): IdeaExtra | undefined {
  const d = DEMO[id];
  if (!d) return;
  if ("idea" in d) {
    const x = ideaExtras(`${city === "Toronto" ? "tor_idea_" : "idea_"}${d.idea}`);
    return x && { local: x.local, cta: x.cta, links: x.links };
  }
  if ("search" in d) return { local: true, cta: { label: `Search the web: ${d.search}`, url: webSearch(`${d.search} ${city}, ON`) }, links: [] };
  if ("library" in d) return { cta: { label: `Book a free room: ${CITY_LINKS[city].library[0].replace(" programs", "")}`, url: CITY_LINKS[city].library[1] }, links: [] };
  return { cta: { label: d.label, url: d.url }, links: [] };
}

const GRADIENTS: Record<Category, string> = {
  food: "linear-gradient(160deg,#8a3b12,#d98b3a)", movement: "linear-gradient(160deg,#0f4c5c,#2c8c99)",
  creative: "linear-gradient(160deg,#5b2a86,#a26ec7)", collecting: "linear-gradient(160deg,#6b4226,#b07d4f)",
  travel: "linear-gradient(160deg,#164a3a,#4f9a6f)", learning: "linear-gradient(160deg,#1d3557,#457b9d)",
  community: "linear-gradient(160deg,#7a2e3b,#c25b6a)", career: "linear-gradient(160deg,#2f3e46,#52796f)",
  nightlife: "linear-gradient(160deg,#141e30,#7b4397)",
};

/**
 * Applied when ideas are read: real description, next steps and links, and no stock photo that
 * doesn't match. Until the subject's own Wikimedia photo is stored, the card is a plain colour
 * tile with the title (Img draws it), never an unrelated picture. Hand-picked photos go on in
 * withSitePhoto (lib/listingPhotos.ts).
 */
// Energy by kind of idea: the import gave every "Outdoors" idea "high", so bonsai was high energy.
const LOW = new Set(["Garden", "Mind", "Body", "Classic", "Media", "Toys", "Trading cards", "Writing", "Visual", "Clay", "Fibre", "Glass & paper", "Home", "Tabletop", "Puzzles", "Languages", "Science", "Listen", "Create", "Card games", "Beauty", "Business", "Digital", "Life", "Photo & video", "Cook", "Drink"]);
const HIGH = new Set(["Fitness", "Combat", "Dance", "Team sports", "Racket", "Climbing & boards", "Winter", "Trails", "Water", "Clubs"]);
const energyOf = (sub: string): Activity["energy"] => (LOW.has(sub) ? "low" : HIGH.has(sub) ? "high" : "medium");

export function refineIdea(a: Activity): Activity {
  // Demo listings: no fictional business name as the place and no placeholder booking link.
  if (a.id.startsWith("act_")) {
    const fake = /\bdemo\b/i.test(a.location ?? "");
    const placeholder = (a.bookingUrl ?? "").includes("example.com");
    const howToBegin = a.howToBegin.map((x) => x.replace(/ via the link$/, ""));
    const summary = a.summary.replace("session on folding pleated dumplings, run by a family-owned demo kitchen.", "class on folding pleated dumplings, then eating them together.");
    return { ...a, summary, howToBegin, location: fake ? undefined : a.location, bookingUrl: placeholder ? undefined : a.bookingUrl, businessId: placeholder ? undefined : a.businessId };
  }
  // Master-list places and annual festivals were given a random demo photo by category. Show
  // their own website photo when we have one (added later by withSitePhoto), else a plain tile.
  if (a.id.startsWith("mst_") || a.id.startsWith("fest_") || a.id.startsWith("tor_fest_") || WRONG_STOCK_PHOTO.has(a.id)) {
    return { ...a, media: { kind: "image", emoji: "", gradient: GRADIENTS[a.category] ?? GRADIENTS.community } };
  }
  const x = ideaExtras(a.id);
  if (!x) return a;
  const { where, text, idea, city } = x;
  const desc = (city === "Toronto" && TORONTO_SUMMARIES[idea.key]) ? `${sentence(text[0])} In Toronto: ${sentence(TORONTO_SUMMARIES[idea.key])}` : sentence(text[0]);
  const whereText = where && !/^see /i.test(where) ? ` Where to start in ${city}: ${sentence(where)}` : "";
  const steps = [
    where ? (/^see /i.test(where) ? `${where.replace(/^see /i, "Look in ")} for dates` : `Start with: ${where}`) : x.local ? "Find a place near you to try it" : `${x.cta.label} (button above)`,
    /class|course|lesson|workshop|school|studio/i.test(text[2] ?? "") ? "Book a beginner or intro session first; most supply the gear" : "Try it once before buying any gear",
    "Save it to your Life Board and pick a date, or invite a friend",
  ];
  return {
    ...a,
    summary: `${desc}${whereText}`,
    howToBegin: steps,
    energy: energyOf(idea.sub),
    location: where && !/^see /i.test(where) ? where : undefined,
    media: { kind: "image", emoji: "", gradient: GRADIENTS[a.category], site: a.media.site },
  };
}
