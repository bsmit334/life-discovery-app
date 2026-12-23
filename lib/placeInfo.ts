// Better facts for places that came from open map data (OpenStreetMap, Overture). Map data
// often files a place under a vague type ("Rec centre", "Attraction") with no website, so
// an indoor golf bar ended up described as a rec centre. This fixes listings at read time,
// so the live database doesn't need re-seeding:
//   1. PLACE_FIXES: hand-checked website, phone and address (verified Dec 21, 2026).
//   2. Type from the name: "Extreme Indoor Golf" is indoor golf, whatever the map says.
//   3. Fuller summaries for the generic open-data blurbs.
import { workingLink } from "./deadSites";
import { LOST_WEBSITES } from "./photoFilter";
import locations from "./data/master-locations.json";
import type { Activity } from "./types";

export interface PlaceFix { website?: string; phone?: string; address?: string; lat?: number; lng?: number }

/** The pin is far from the address and the address can't be found on the map: better no pin than a wrong one. */
const NO_PIN = new Set([
  "spot_4c9b6c8dca8644e8", // Level Up Driving School, London: pin was downtown
  "tor_spot_da40d69e5b2c4f02", // Cygnus Tattoo, 256 Kingston Rd
  "tor_eat_e583e0278f2a40b7", // Distillery District Brew Pub, 3 York Gate Blvd: pin was at the airport
]);

/**
 * Checked by hand against each place's own site, or a directory that names it, Dec 21, 2026.
 * Only add a phone number that a source actually lists for that location.
 */
export const PLACE_FIXES: Record<string, PlaceFix> = {
  // Map pins that were kilometres from the listing's own address. Moved to that address on OpenStreetMap, Dec 23, 2026.
  spot_e0972b69492a4898: { lat: 42.9459, lng: -81.25765 }, // Just Golf
  spot_99afae5b438447fd: { lat: 42.95566, lng: -81.22942 }, // Exodus Escape Rooms
  tor_osm_8d414d8a3d2d4373: { lat: 43.72446, lng: -79.46392 }, // CTRL Acrobatic Dance Co.
  tor_eat_c220548e66974626: { lat: 43.73625, lng: -79.56199 }, // Asé Juicery & Café
  tor_osm_f9dc18ef604b4f75: { lat: 43.77952, lng: -79.34589 }, // Ismailova Theatre of Dance
  tor_eat_9de78582d82848ff: { lat: 43.64809, lng: -79.39015 }, // Town Crier Pub
  tor_cls_26d587f3939d4431: { lat: 43.70097, lng: -79.45211 }, // Nova Uniao Jiu Jitsu
  tor_sty_f9139c3baf294808: { lat: 43.72562, lng: -79.45231 }, // Canali, Yorkdale
  tor_eat_665582a17bde4377: { lat: 43.72562, lng: -79.45231 }, // La Paloma, Yorkdale
  tor_cls_db0aee5c21e8407c: { lat: 43.69448, lng: -79.27514 }, // Toronto JKA Karate
  tor_eat_1e56a429f734405f: { lat: 43.67097, lng: -79.46476 }, // Coast to Coast Coffee
  tor_eat_dc71b6d31c1a4e7a: { lat: 43.66958, lng: -79.39178 }, // HighNote
  tor_eat_41da094750f54920: { lat: 43.64303, lng: -79.42578 }, // Ice Creamonology, Queen St W
  // teebly.io venue page: 1790 Dundas St, website extremeindoorgolf.com (aboutGOLF simulators, Putter's Pub)
  gym_n6673021420: { website: "https://extremeindoorgolf.com", address: "1790 Dundas Street, London, ON" },
  // forestcityvelodrome.ca: open for 2026/27 at 2809 Roxburgh Road (moved from Castleton Road)
  gym_w129445062: { website: "https://forestcityvelodrome.ca", address: "2809 Roxburgh Road, London, ON", lat: 42.91930, lng: -81.20505 },
  // bgclondon.ca/facilities-locations: 184 Horton Street East, main line 519-434-9114
  gym_w119059132: { website: "https://bgclondon.ca", phone: "519-434-9114", address: "184 Horton Street East, London, ON" },
  // crossfit.com affiliate page: 689 Oxford St W, 226-385-8448
  gym_n6988565188: { website: "http://www.westlondoncrossfit.com", phone: "226-385-8448", address: "689 Oxford Street West, London, ON" },
  // Western Campus Recreation's own page for the building
  gym_w310132539: { website: "https://www.uwo.ca/campusrec/about/wsrc.html" },
};

/** Where master-list places are, for the ones added without an address or pinned in the wrong spot (Overture Maps, Dec 2026). */
const LOCATIONS = locations as Record<string, PlaceFix>;

interface TypeRule { re: RegExp; type: string; summary: (city: string) => string; begin?: string[]; tags?: string[] }

/** First match wins, so put the specific names before the broad ones. */
const NAME_TYPES: TypeRule[] = [
  { re: /indoor golf|golf (simulator|lounge|dome|bar)|simulator/i, type: "Indoor golf", tags: ["golf"],
    summary: (c) => `Indoor golf simulators in ${c}. Book a bay with friends and play famous courses on a big screen, all year round. You don't need to be good at golf.`,
    begin: ["Book a bay online or call ahead, especially on weekends", "Most places lend clubs, so you only need to bring yourself", "Go as a group of 2 to 4 and split the hourly rate"] },
  { re: /mini ?golf|mini[- ]?putt|miniature golf/i, type: "Mini golf", tags: ["golf"],
    summary: (c) => `A mini golf course in ${c}. An easy, cheap night out or date, usually open spring to fall.`,
    begin: ["Check the season and hours before you go", "Go near sunset", "Loser buys ice cream"] },
  { re: /driving range/i, type: "Driving range", tags: ["golf"],
    summary: (c) => `A driving range in ${c}. Buy a bucket of balls and hit them; a good first step before a real round.`,
    begin: ["Most ranges rent clubs", "Start with a small bucket", "Ask staff for a quick tip on your grip"] },
  { re: /\bgolf\b|country club/i, type: "Golf course", tags: ["golf"],
    summary: (c) => `A golf course in or near ${c}. Some are public with tee times anyone can book; private clubs need a member.`,
    begin: ["Check their site to see if it's public or members only", "Book a twilight tee time for the cheapest round", "Rent clubs if you don't own any"] },
  { re: /velodrome/i, type: "Velodrome", tags: ["cycling"],
    summary: (c) => `An indoor track cycling velodrome in ${c}. Beginners can do a learn-to-ride session with a rental bike, then join recreational rides.`,
    begin: ["Sign up for a beginner track session on their website", "Bikes are usually included for first-timers", "Wear cycling shorts and bring water"] },
  { re: /crossfit/i, type: "CrossFit gym", tags: ["crossfit"],
    summary: (c) => `A CrossFit gym in ${c}: coached group workouts mixing lifting and cardio. Most start you with a free intro class.`,
    begin: ["Book the free intro or drop-in class on their site", "Tell the coach it's your first time; they scale every workout", "Bring water and flat shoes"] },
  { re: /personal (training|fitness|trainer)|\bpt studio\b/i, type: "Personal training studio",
    summary: (c) => `A personal training studio in ${c}: one-on-one or small-group sessions with a coach rather than an open gym.`,
    begin: ["Ask for a free consultation first", "Say what you want to work on", "Try one session before buying a package"] },
  { re: /\bbgc\b|boys (and|&) girls club/i, type: "Youth club",
    summary: (c) => `A BGC (Boys and Girls Club) in ${c}: programs, sports and drop-in spaces for kids and youth. Adults usually come here to volunteer or coach.`,
    begin: ["Look at their volunteer or coaching openings", "Check which programs run for your age group", "Call ahead before visiting"] },
  { re: /\by\.?m\.?c\.?a\b|\bywca\b/i, type: "YMCA",
    summary: (c) => `A YMCA in ${c} with a gym and classes, and often a pool. Ask about a free trial or day pass.` },
  { re: /(student|campus) rec|university|college/i, type: "Campus rec centre",
    summary: (c) => `A university or college recreation centre in ${c}. Mostly for students and members; check who can get a pass.`,
    begin: ["Check if your school or a guest pass gets you in", "Look at the drop-in schedule", "Bring a lock, water and a towel"] },
  { re: /climb|boulder/i, type: "Climbing gym", tags: ["climbing"],
    summary: (c) => `A climbing gym in ${c}. Rent shoes and try bouldering in your first visit; staff give a short safety intro.` },
  { re: /bowl(ing|erama|arama)/i, type: "Bowling", tags: ["bowling"],
    summary: (c) => `A bowling alley in ${c}. A cheap, easy group night out; shoes are rented at the desk.` },
  { re: /curling/i, type: "Curling club", tags: ["curling"],
    summary: (c) => `A curling club in ${c}. Many run learn-to-curl nights for complete beginners in winter.` },
  { re: /tennis|pickleball/i, type: "Tennis & pickleball", tags: ["tennis"],
    summary: (c) => `Tennis or pickleball courts in ${c}. Check for drop-in times or beginner clinics.` },
  { re: /squash|racquet|badminton/i, type: "Racquet club",
    summary: (c) => `A racquet sports club in ${c} (squash or badminton). Ask about guest passes and drop-in nights.` },
  { re: /skate ?park/i, type: "Skatepark", tags: ["skateboarding"],
    summary: (c) => `A skatepark in ${c}. Free and open to everyone; go early in the day when it's quieter if you're learning.` },
  { re: /trampoline|ninja|parkour/i, type: "Trampoline & ninja park",
    summary: (c) => `A trampoline or ninja park in ${c}. Book a time slot online; grip socks are usually required.` },
  { re: /aquatic|natatorium|swim/i, type: "Pool",
    summary: (c) => `A pool in ${c}. Check the schedule for lane swims and leisure swims.` },
  { re: /arena|\brink\b|ice (pad|centre|center)/i, type: "Arena & rink",
    summary: (c) => `An arena in ${c} with public skating, shinny or leagues depending on the season.` },
  { re: /community cent|recreation cent|rec cent|optimist|kinsmen|lions club|legion|community hall/i, type: "Community centre",
    summary: (c) => `A community or recreation centre in ${c}. Check the City's program guide for drop-in sports, swims and classes.` },
  // Clubs and studios that map data files as a gym or a rec centre
  { re: /gymnast|nastics\b|\bacro\b|\bcheer\b|flip and tumble/i, type: "Gymnastics club", tags: ["gymnastics"],
    summary: (c) => `A gymnastics or cheer club in ${c}. Many classes are for kids, so ask about adult or drop-in sessions.`,
    begin: ["Ask if they run adult or drop-in classes", "Book a trial class before you commit to a session", "Wear fitted clothes and bring water"] },
  { re: /\byoga/i, type: "Yoga studio", tags: ["yoga"],
    summary: (c) => `A yoga studio in ${c}. Look for an intro pass or a beginner class; most rent mats, so you only need to bring water.`,
    begin: ["Look for an intro offer or beginner class on their site", "Arrive 10 minutes early and tell the teacher it's your first class", "Bring water; most studios rent mats"] },
  { re: /pilates|lagree/i, type: "Pilates studio", tags: ["pilates"],
    summary: (c) => `A Pilates studio in ${c}. Look for an intro offer or a beginner class.`,
    begin: ["Look for an intro offer or beginner class on their site", "Bring grip socks, or buy a pair there", "Tell the teacher it's your first class"] },
  { re: /\bdance|dansation/i, type: "Dance studio", tags: ["dance"],
    summary: (c) => `A dance studio in ${c}. Ask about adult beginner classes or a drop-in.`,
    begin: ["Ask about adult beginner or drop-in classes", "Wear comfortable clothes", "Tell the teacher it's your first class"] },
  { re: /axe throwing/i, type: "Axe throwing", tags: ["axe throwing"],
    summary: (c) => `Axe throwing in ${c}. A coach shows you how, then you throw at wooden targets with your group.`,
    begin: ["Book a lane for a group", "Wear closed-toe shoes", "Listen to the coach before your first throw"] },
];
/** "Rec centre" listings that are really a gym, going by the name. */
const GYM_NAME = /fitness|\bgym\b|train(ing|er)\b/i;
/** Names that do sound like a City rec centre, where "check the City's program guide" is good advice. */
const CITY_CENTRE = /communit|recreation|\brec\b|civic|arena|pool|park\b|comm ctr|\bc\.?c\.?\b/i;

/** Vague types from map data that a name can safely override. Specific types stay as they are. */
const VAGUE = new Set(["Rec centre", "Gym", "Attraction", "Sports centre", "Leisure", "Community centre", "Golf course", "Mini golf"]);

/** Fuller blurbs for map-data kinds, replacing "from OpenStreetMap. We only know where it is". */
const KIND_SUMMARY: Record<string, (c: string) => string> = {
  Park: (c) => `A park in ${c}. Free to visit: good for a walk, a picnic or a quiet hour outside.`,
  Library: (c) => `A public library branch in ${c}. Free to visit, with study space, events and a library card that unlocks far more than books.`,
  Bookshop: (c) => `A bookshop in ${c}. Browse with no plan and leave with something you'd never have picked online.`,
  "Bike shop": (c) => `A bike shop in ${c} for repairs, gear or a new or used bike.`,
  "Community centre": (c) => `A community centre in ${c}. Check the City's program guide for drop-in sports, swims and classes.`,
  Theatre: (c) => `A theatre in ${c}. Check what's on and look for rush or preview tickets.`,
  "Toy shop": (c) => `A toy and hobby shop in ${c}: models, games and puzzles.`,
  "Music shop": (c) => `A music shop in ${c}: records, instruments or gear depending on the shop.`,
  "Art shop": (c) => `An art shop or gallery in ${c}.`,
  "Outdoor shop": (c) => `An outdoor gear shop in ${c}.`,
  Cinema: (c) => `A cinema in ${c}. Look for cheap-ticket nights.`,
  "Dance studio": (c) => `A dance studio in ${c}. Ask about adult beginner classes or a drop-in.`,
  "Mini golf": (c) => `A mini golf course in ${c}. An easy, cheap night out, usually open spring to fall.`,
  "Golf course": (c) => `A golf course in or near ${c}. Some are public with tee times anyone can book; private clubs need a member.`,
  Museum: (c) => `A museum in ${c}. Check for free or pay-what-you-can days.`,
  Brewery: (c) => `A brewery in ${c}. Try a flight in the taproom.`,
  Winery: (c) => `A winery or wine-making shop in or near ${c}.`,
  "Dog park": (c) => `An off-leash dog park in ${c}.`,
  Nightclub: (c) => `A nightclub in ${c}. Check their socials for what's on this weekend.`,
  "Arts centre": (c) => `An arts centre in ${c} with exhibitions, classes or events.`,
  "Martial arts": (c) => `A martial arts school in ${c}. Ask about a free trial class.`,
  "Nature reserve": (c) => `A nature reserve in or near ${c}. Stay on the trails and bring water.`,
  Stadium: (c) => `A stadium in ${c}. Check the home team's schedule for game days.`,
  "Trampoline park": (c) => `A trampoline park in ${c}. Book a time slot online; grip socks are usually required.`,
  Casino: (c) => `A casino in ${c}. 19+ with ID.`,
  "Disc golf": (c) => `A free disc golf course in ${c}. Bring a disc or two and play the holes in order.`,
  Attraction: (c) => `A local spot in or near ${c} that shows up on the map.`,
};

const OSM_BLURB = /^([^.]+?) in ([A-Za-z .'-]+), from OpenStreetMap\. We only know where it is: check their details before you go\.$/;
const OLD_GYM_BLURB = /^A recreation or sports centre in ([A-Za-z .'-]+) with drop-in sports, programs or classes\.$/;

export function typeFromName(name: string): TypeRule | undefined {
  return NAME_TYPES.find((r) => r.re.test(name));
}

function cityOf(a: Activity): string {
  return a.id.startsWith("tor_") ? "Toronto" : "London";
}

/** True for listings that came from map data (we only have a pin, not a curated page). */
export function isMapListing(a: Pick<Activity, "permission" | "sourceUrl" | "placeKind" | "isDemo">): boolean {
  return a.permission === "listing" && !a.isDemo && a.placeKind !== "eatery" && /openstreetmap\.org|overturemaps\.org/.test(a.sourceUrl ?? "");
}

/** Links that open the right page: moved pages point to their new address, dead or taken-over sites are left out. */
function withWorkingLinks(a: Activity): Activity {
  const bookingUrl = workingLink(a.bookingUrl), sourceUrl = workingLink(a.sourceUrl);
  // A festival keeps its site in the booking field only, and its page shows the Website button.
  const website = workingLink(a.website) ?? (a.tags.includes("festival") ? bookingUrl : undefined);
  if (website === a.website && bookingUrl === a.bookingUrl && sourceUrl === a.sourceUrl) return a;
  const lost = !website && !bookingUrl && (a.website || a.bookingUrl);
  return { ...a, website, bookingUrl, sourceUrl, howToBegin: lost ? a.howToBegin.map(withoutTheirSite) : a.howToBegin };
}

const withoutTheirSite = (step: string) => (/their (web)?site/i.test(step) ? "Look up the hours and reviews on Google Maps" : step);

/** Apply hand-checked contact details and a type that fits the place's name. */
export function refinePlace(row: Activity): Activity {
  const a = withWorkingLinks(row);
  if (a.permission !== "listing" || a.isDemo) return a;
  // Map data sometimes leaves off the "https://", which made the button open a page on Lively.
  const whole = (u?: string) => (u && !/^(https?:|\/)/i.test(u) ? `https://${u}` : u);
  let out = a.website === whole(a.website) && a.bookingUrl === whole(a.bookingUrl) ? a : { ...a, website: whole(a.website), bookingUrl: whole(a.bookingUrl) };
  const fix = PLACE_FIXES[a.id] ?? LOCATIONS[a.id];
  if (fix) {
    out = { ...out, website: fix.website ?? out.website, bookingUrl: out.bookingUrl ?? fix.website, phone: fix.phone ?? out.phone,
      address: fix.address ?? out.address, location: fix.address ?? out.location, lat: fix.lat ?? out.lat, lng: fix.lng ?? out.lng };
  }
  if (NO_PIN.has(a.id)) out = { ...out, lat: undefined, lng: undefined };
  if (LOST_WEBSITES.has(a.id)) {
    const old = a.website;
    out = { ...out, website: undefined, bookingUrl: out.bookingUrl === old ? undefined : out.bookingUrl,
      howToBegin: out.howToBegin.map((x) => (/their (web)?site/i.test(x) ? "Look up the menu and reviews on Google Maps" : x)) };
  }
  const city = cityOf(a);
  const m = OSM_BLURB.exec(out.summary);
  if (VAGUE.has(out.costText) || m || OLD_GYM_BLURB.test(out.summary)) {
    const rule = typeFromName(out.title);
    if (rule && (VAGUE.has(out.costText) || rule.type === out.costText)) {
      out = { ...out, costText: rule.type, summary: rule.summary(city), howToBegin: rule.begin ?? out.howToBegin,
        tags: [...new Set([...out.tags.filter((t) => t !== "rec centre"), ...(rule.tags ?? [])])] };
    } else if (m && KIND_SUMMARY[m[1]]) {
      out = { ...out, summary: `${KIND_SUMMARY[m[1]](m[2])} Details come from open map data, so check before you go.` };
    } else if (OLD_GYM_BLURB.test(out.summary) && GYM_NAME.test(out.title)) {
      out = { ...out, costText: "Gym", summary: `A gym or training studio in ${city}. Most offer a free trial or intro session, so try one before you sign up.`,
        howToBegin: ["Ask for a free trial or intro session", "Tell the coach it's your first time", "Bring a lock, water and a towel"], tags: out.tags.filter((t) => t !== "rec centre") };
    } else if (OLD_GYM_BLURB.test(out.summary) && !CITY_CENTRE.test(out.title)) {
      out = { ...out, costText: "Club or centre", summary: `A club or centre in ${city} for sports, classes or community programs. Look at their site to see what they run and who it's for.`,
        howToBegin: ["Look at their site to see what they run", "Ask if adults and beginners can join", "Go once before you sign up for a season"], tags: out.tags.filter((t) => t !== "rec centre") };
    } else if (OLD_GYM_BLURB.test(out.summary)) {
      out = { ...out, summary: KIND_SUMMARY["Community centre"](city) };
    }
  }
  return out;
}

/** Web search for a place we have no website for. */
export function webSearchUrl(a: Pick<Activity, "title" | "address">, city: string): string {
  const where = a.address && /,/.test(a.address) ? a.address : `${a.address ?? ""} ${city} Ontario`;
  return `https://www.google.com/search?q=${encodeURIComponent(`${a.title} ${where}`.replace(/\s+/g, " ").trim())}`;
}
