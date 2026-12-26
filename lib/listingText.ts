// Descriptions and first steps that match what each listing actually is. Listings from map
// data were seeded with one template per source ("Park in X, Toronto. Listed from open map
// data: check their website or call before you go.", gym steps on every pool and rink), and
// master-list places with note fragments ("Vinyl and CDs"). This rewrites them at read time,
// so the live database doesn't need re-seeding. Only facts we already hold are used: the
// kind of place, its area and city, and the notes from the research list.
import { cityToday } from "./dates";
import { festivalCost } from "./festivalCosts";
import { prettyHours } from "./hours";
import type { Activity } from "./types";

const cityOf = (a: Activity) => (a.id.startsWith("tor_") ? "Toronto" : "London");
const an = (w: string) => (/^[aeiou]/i.test(w) ? "An" : "A");

type KindText = { s: (where: string) => string; steps: string[] };
const VISIT = ["Check their hours before you go", "Go with a friend the first time"];
const SHOP = (ask: string): string[] => ["Check their hours before you go", ask, "Follow them online for new stock and events"];

/** By the kind of place the map data gives. `where` is "Parkdale, Toronto" or "London". */
const KINDS: Record<string, KindText> = {
  Park: { s: (w) => `A park in ${w}. Free to visit: good for a walk, a picnic or a quiet hour outside.`, steps: ["Pick a nice-weather day and bring a snack or a book", "Walk the whole park once to find your spot", "Invite a friend next time"] },
  Beach: { s: (w) => `A beach in ${w}. Free to visit; swimming depends on the season and water quality.`, steps: ["Check the City's beach water quality before you swim", "Bring water, sunscreen and a towel", "Go early on hot weekends, it fills up"] },
  Trail: { s: (w) => `A trail in ${w}. Free, and a good way to get outside without leaving the city.`, steps: ["Wear comfortable shoes", "Check the length before you start", "Go in daylight the first time"] },
  "Dog park": { s: (w) => `An off-leash dog park in ${w}. Free to use.`, steps: ["Bring water and bags", "Keep your dog on leash until you're inside the gate", "Go at a quieter time for a first visit"] },
  Garden: { s: (w) => `A garden in ${w}. Usually free to wander; best from spring to fall.`, steps: ["Go when things are in bloom (late spring to summer)", "Bring your phone for photos", "Check opening hours first"] },
  "Tennis courts": { s: (w) => `Public tennis courts in ${w}. Free to use; courts are first come, first served unless the City says otherwise.`, steps: ["Bring a racquet and balls", "Go on a weekday morning or evening when it's quieter", "Look up the City's drop-in tennis programs if you're new"] },
  Library: { s: (w) => `A public library branch in ${w}. Free to visit, with study space, events and a library card that unlocks far more than books.`, steps: ["Get a free library card at the desk", "Check the branch's events calendar", "Borrow one thing you wouldn't buy"] },
  Gallery: { s: (w) => `An art gallery in ${w}. Most small galleries are free to walk into; shows change every few weeks.`, steps: ["Check what's showing on their site or socials", "Go to an opening night: they're free and social", "Ask the person at the desk about the artist"] },
  Museum: { s: (w) => `A museum in ${w}. Check for free or pay-what-you-can times before you go.`, steps: ["Check hours and any free or discounted times", "Pick one exhibit to focus on", "Go with a friend and compare favourites"] },
  "Live music": { s: (w) => `A live music venue in ${w}. Check the listings for who's playing this week.`, steps: ["Look at this week's lineup on their site or socials", "Pick a show by someone you've never heard of", "Go early for a good spot"] },
  Nightclub: { s: (w) => `A nightclub in ${w}. Check their socials for this weekend's nights. 19+ with ID.`, steps: ["Check this weekend's lineup and cover", "Bring ID", "Go with friends and plan your ride home"] },
  "Comedy club": { s: (w) => `A comedy club in ${w}. Check the lineup; amateur and open-mic nights are cheaper.`, steps: ["Check the lineup and book a seat", "Try an open-mic night first", "Sit away from the front row if you'd rather not be picked on"] },
  Karaoke: { s: (w) => `A karaoke spot in ${w}. Book a private room with friends or sing in the main bar.`, steps: ["Book a room for a group", "Pick your first song before you go", "Go with friends who'll sing too"] },
  Theatre: { s: (w) => `A theatre in ${w}. Check what's on and look for rush or preview tickets.`, steps: ["Check what's on this month", "Look for rush, preview or under-30 tickets", "Read a short summary of the show first"] },
  Cinema: { s: (w) => `A cinema in ${w}. Look for cheap-ticket nights.`, steps: ["Check showtimes", "Look for the cheap night of the week", "Pick a film you'd never stream at home"] },
  Brewery: { s: (w) => `A brewery in ${w}. Try a tasting flight in the taproom.`, steps: ["Check taproom hours", "Order a flight to try a few", "Plan your ride home"] },
  Distillery: { s: (w) => `A distillery in ${w}. Ask about tastings or tours.`, steps: ["Check if they run tastings or tours", "Book ahead on weekends", "Plan your ride home"] },
  Bookshop: { s: (w) => `A bookshop in ${w}. Browse with no plan and leave with something you'd never have picked online.`, steps: SHOP("Ask staff for one recommendation") },
  "Record shop": { s: (w) => `A record shop in ${w}. Dig through the bins and ask what just came in.`, steps: SHOP("Ask staff what just came in") },
  "Music shop": { s: (w) => `A music shop in ${w}: instruments, gear or records depending on the shop.`, steps: SHOP("Ask if they rent instruments or know a teacher") },
  "Art shop": { s: (w) => `An art supply shop in ${w}.`, steps: SHOP("Ask staff what a beginner needs for one medium") },
  "Hobby shop": { s: (w) => `A hobby shop in ${w}: models, kits, paints and tools.`, steps: SHOP("Ask staff for a good first kit") },
  "Toy shop": { s: (w) => `A toy and hobby shop in ${w}: games, puzzles and collectibles.`, steps: SHOP("Ask what's new or hard to find") },
  "Game shop": { s: (w) => `A game shop in ${w}. Many run game nights; ask what's on.`, steps: SHOP("Ask about game nights for beginners") },
  "Comic shop": { s: (w) => `A comic shop in ${w}. Ask staff for a good first series.`, steps: SHOP("Ask staff for a good first series") },
  "Skate shop": { s: (w) => `A skate shop in ${w}: boards, shoes and parts.`, steps: SHOP("Ask staff to help set up a first board") },
  "Bike shop": { s: (w) => `A bike shop in ${w} for repairs, gear or a new or used bike.`, steps: SHOP("Ask about a tune-up or a used bike") },
  "Outdoor shop": { s: (w) => `An outdoor gear shop in ${w}. Some rent gear for camping and paddling.`, steps: SHOP("Ask if they rent gear before you buy") },
  Antiques: { s: (w) => `An antique shop in ${w}. Go slow and ask about anything that catches your eye.`, steps: SHOP("Ask the owner the story behind one piece") },
  "Farmers' market": { s: (w) => `A farmers' market in ${w}: local produce, baked goods and food stalls.`, steps: ["Check which days it runs", "Bring cash and a tote bag", "Go early for the best picks"] },
  "Flea market": { s: (w) => `A flea market in ${w}. Bring cash and time to dig.`, steps: ["Check which days it runs", "Bring cash and a tote bag", "Haggle a little: it's expected"] },
  "Music lessons": { s: (w) => `A music school in ${w} with lessons for adults. Many offer a trial lesson.`, steps: ["Ask about adult beginner lessons", "Book one trial lesson", "Ask if they rent instruments"] },
  "Art classes": { s: (w) => `An art studio in ${w} that runs classes. Look for a one-night beginner workshop.`, steps: ["Check their class calendar", "Book a beginner or one-night workshop", "Bring a friend"] },
  "Cooking classes": { s: (w) => `A cooking school in ${w}. Book a one-night class and eat what you make.`, steps: ["Check their class calendar", "Book a hands-on class with a friend", "Tell them about any allergies when you book"] },
  "Language school": { s: (w) => `A language school in ${w}. Ask about evening or weekend classes for adults.`, steps: ["Ask about adult evening or weekend classes", "Book a placement or trial class", "Learn 10 phrases before your first class"] },
  "Dance studio": { s: (w) => `A dance studio in ${w}. Ask about adult beginner classes or a drop-in.`, steps: ["Ask about adult beginner or drop-in classes", "Wear comfortable clothes", "Tell the teacher it's your first class"] },
  "Martial arts": { s: (w) => `A martial arts school in ${w}. Ask about a free trial class.`, steps: ["Ask about a free trial class", "Wear comfortable workout clothes", "Tell the coach it's your first time"] },
  "Climbing gym": { s: (w) => `A climbing gym in ${w}. Rent shoes and try bouldering on your first visit; staff give a short safety intro.`, steps: ["Book or ask about an intro session", "Rent shoes at the desk", "Start on the easiest routes"] },
  Bowling: { s: (w) => `A bowling alley in ${w}. A cheap, easy group night out; shoes are rented at the desk.`, steps: ["Book a lane on weekends", "Bring friends and split the lane", "Rent shoes at the desk"] },
  Billiards: { s: (w) => `A pool and billiards hall in ${w}. Tables rent by the hour.`, steps: ["Check hours and table rates", "Go with a friend and split a table", "Ask staff about league nights"] },
  Arcade: { s: (w) => `An arcade in ${w}. Go with friends and set a budget for tokens or cards.`, steps: ["Set a budget before you start", "Go with friends", "Try one game you've never played"] },
  "Escape room": { s: (w) => `An escape room in ${w}. Book a room for your group and solve your way out in about an hour.`, steps: ["Book a room for 3 to 6 people", "Pick a beginner-rated room first", "Arrive 15 minutes early for the briefing"] },
  Coworking: { s: (w) => `A coworking space in ${w}. Ask about a day pass or a free trial day.`, steps: ["Ask about a day pass or free trial", "Bring a laptop and headphones", "Go to one of their community events"] },
  Stadium: { s: (w) => `A stadium in ${w}. Check the home team's schedule for game days.`, steps: ["Check the schedule for a game or event", "Buy tickets online", "Go with friends and wear the colours"] },
  Paddling: { s: (w) => `A paddling spot or rental in ${w}. Rent a kayak, canoe or board in warm months.`, steps: ["Check the season and rental times", "Wear a life jacket", "Stay close to shore on your first time"] },
  Zoo: { s: (w) => `A zoo or animal farm in ${w}.`, steps: ["Check hours and admission", "Go early when animals are most active", "Bring water and comfy shoes"] },
  "Golf course": { s: (w) => `A golf course in or near ${w}. Some are public with tee times anyone can book; private clubs need a member.`, steps: ["Check their site to see if it's public or members only", "Book a twilight tee time for the cheapest round", "Rent clubs if you don't own any"] },
  "Community centre": { s: (w) => `A community or recreation centre in ${w}. Check the City's program guide for drop-in sports, swims and classes.`, steps: ["Look up its drop-in times on the City's recreation page", "Pick one drop-in (a swim, skate or gym sport) and go", "Bring a lock, water and running shoes"] },
  Cafe: { s: (w) => `A café in ${w}.`, steps: VISIT },
};

// Gym kinds: steps that fit a pool, a rink or a yoga class, not just a weight room.
const GYM_STEPS: Record<string, string[]> = {
  Pool: ["Check the lane swim and leisure swim times on the City's site", "Bring a lock, a towel and goggles", "Start with a leisure swim if the lanes feel intense"],
  "Arena & rink": ["Check the public skate and shinny times", "Rent or borrow skates (and a helmet if you're new)", "Go to a quieter weekday skate first"],
  "Rec centre": ["Look up its drop-in times on the City's recreation page", "Pick one drop-in (a swim, skate or gym sport) and go", "Bring a lock, water and running shoes"],
  "Community centre": ["Look up its drop-in times on the City's recreation page", "Pick one drop-in (a swim, skate or gym sport) and go", "Bring a lock, water and running shoes"],
  "Trampoline & ninja park": ["Book a jump time online, especially on weekends", "Buy or bring the grip socks they require", "Sign the waiver online before you go"],
  "Tennis & pickleball": ["Check for drop-in times or beginner clinics", "Bring a racquet or paddle and balls, or ask about rentals", "Go with a friend who plays"],
  "Yoga studio": ["Look for an intro offer or beginner class on their site", "Arrive 10 minutes early and tell the teacher it's your first class", "Bring water; most studios rent mats"],
};
const GYM_SUMMARY: Record<string, (c: string) => string> = {
  "Rec centre": (c) => `A community or recreation centre in ${c}. Check the City's program guide for drop-in sports, swims and classes.`,
  "Yoga studio": (c) => `A yoga studio in ${c}. Look for an intro pass or a beginner class; most rent mats, so you only need to bring water.`,
};

// Master-list places whose research note was only a fragment. Written from those notes only.
const MST_TEXT: Record<string, string> = {
  "mst_attic-books": "Used and rare books in London. Give yourself time to browse, and ask staff if you're hunting for something specific.",
  "mst_barney-s-the-ceeps": "A downtown London bar with a huge patio, and a student favourite. Go early on warm weekend nights for a patio table.",
  "mst_benz-gallery": "An art gallery in London. Its address isn't confirmed yet, so check before you go.",
  "mst_centennial-hall": "A London concert hall that hosts comedy tours, concerts and expos. Check what's on before you go.",
  "mst_comedy-co": "A comedy club in the London Music Hall complex. Check the lineup and book a seat for a weekend show.",
  "mst_dundas-place": "A flexible downtown street in London, built to close for festivals and events. Check What's on for the next one.",
  "mst_east-park": "Go-karts, batting cages, mini golf, a driving range and a waterpark in one place in London. Good for a group day out in summer.",
  "mst_fleetway": "A London entertainment centre with 44 bowling lanes, glow mini golf, billiards and a games room. An easy group night out.",
  "mst_flying-squirrel": "Trampolines, a ninja course and climbing in London. Book a jump time online; grip socks are usually required.",
  "mst_forest-city-comicon-venue-best-western-l": "The hotel in London that hosts Forest City Comicon. See the Comicon listing for this year's date.",
  "mst_forest-city-film-festival": "A London film festival for films with a connection to the region. Check the festival site for this year's screenings.",
  "mst_forest-city-london-fc-london": "Semi-pro soccer in London: FC London plays in League1 Ontario. Cheap, close-up games in spring and summer.",
  "mst_game-cycle-hamilton-rd": "Used and retro video games, plus Pokémon and Magic cards, on Hamilton Rd in London. Ask about trade-ins.",
  "mst_grand-laughs-comedy-series-grand-theatre": "A comedy series at London's Grand Theatre: three shows a season on the Spriet and Auburn stages. Check the Grand's site for dates.",
  "mst_grooves": "A London record shop for vinyl and CDs. Dig through the bins and ask what just came in.",
  "mst_jill-s-table": "Cooking classes, specialty food and cookware in London. Check the class calendar and book a spot with a friend.",
  "mst_london-music-office": "The City of London's music office helps musicians with gigs, licensing and career development. Worth a look if you play.",
  "mst_london-symphonia": "London's professional orchestra, with family and classical concerts. Check the season for one that suits you.",
  "mst_neo-tokyo-the-anime-store": "An anime store in London: anime, manga, Pokémon and Magic. Ask what events they run.",
  "mst_rbc-place-london": "London's convention centre, home to conventions and expos. Check What's on for upcoming shows.",
  "mst_rum-runners": "A smaller room in the London Music Hall complex, known for its \"System Saturdays\" DJ nights.",
  "mst_sifton-bog-esa": "A boardwalk through a rare bog in the middle of London, protected as an Environmentally Significant Area. Free; stay on the boardwalk.",
  "mst_the-club-house": "Golf and multi-sport simulators, mini golf and a bar in London. Book a bay for a group.",
  "mst_the-rec-room-masonville": "Arcade games, VR and live entertainment at Masonville in London. Adults only after 11 pm.",
  "mst_western-fair-district-casino-raceway": "Western Fair District in London: slots, harness racing, expos and a farmers' market.",
  "mst_wolf-performance-hall": "A performance hall inside London's Central Library, for concerts, talks and events. Check the library's events calendar.",
  "mst_yuk-yuk-s-london": "Stand-up comedy in London: shows Friday at 8 pm and Saturday at 7:30 pm, with amateur nights on some Thursdays.",
};

// What to say instead of the import's "(Details not fully confirmed: address unverified.)".
Object.assign(MST_TEXT, {
  "mst_the-banquet": "A rooftop patio in London with arcade games, live music and cocktails. We couldn't confirm the address, so check before you go.",
  "mst_shut-the-front-door-improv": "Game-show style improv in London, including a \"Major League Improv\" night. We couldn't confirm every detail, so check before you go.",
  "mst_call-the-office": "A legendary punk and indie tavern in London. It was listed for sale, so make sure it's open before you go.",
  "mst_london-music-club": "A folk and roots music club in London. We couldn't confirm the address, so check before you go.",
  "mst_hyland-cinema": "An independent art-house cinema in London. We couldn't confirm every detail, so check before you go.",
  "mst_aerosports": "A trampoline park in London. We couldn't confirm the address, so check before you go.",
  "mst_funvilla": "Trampolines, a ninja course and wall climbing in London. We couldn't confirm the address, so check before you go.",
  "mst_the-playground-london": "Indoor court sports in London, on five playing surfaces. We couldn't confirm the address, so check before you go.",
  "mst_circle-r-ranch": "A ranch near Delaware, west of London, with horse riding, plus cross-country skiing and snowshoeing when there's snow. We couldn't confirm every detail, so check before you go.",
  "mst_sharon-creek-conservation-area": "Trails at a conservation area near London, listed as open daily from 8 am to sunset. We couldn't confirm every detail, so check before you go.",
  "mst_kains-woods-esa": "Forest trails in west London, protected as an Environmentally Significant Area. We couldn't confirm every detail, so check before you go.",
  "mst_doidge-park": "A London park with a hill for tobogganing. We couldn't confirm every detail, so check before you go.",
  "mst_london-children-s-museum": "London's children's museum. Good for a family day, or for volunteering. We couldn't confirm every detail, so check before you go.",
  "mst_jonathon-bancroft-snell-gallery": "A London gallery for ceramics and fine art. We couldn't confirm the address, so check before you go.",
  "mst_cottage-pottery-studio": "A London pottery studio with date nights, one-night workshops and classes that run several weeks. We couldn't confirm the address, so check before you go.",
  "mst_hutton-house-community-pottery": "Community pottery classes in London: 8 weeks of wheel throwing or 6 weeks of hand-building. We couldn't confirm the address, so check before you go.",
  "mst_crock-a-doodle": "Paint your own pottery in London: pick a piece, paint it, and they fire it for you. We couldn't confirm the address, so check before you go.",
  "mst_creative-u-inc": "Painting and drawing classes in London for youth and adults. We couldn't confirm the address, so check before you go.",
  "mst_4-cats-art-studio-byron": "An art studio in Byron, London, with weekly classes and memberships. We couldn't confirm the address, so check before you go.",
  "mst_art-gallery-and-studio-of-lambeth": "Watercolour workshops and sip-and-paint nights in Lambeth, London. We couldn't confirm the address, so check before you go.",
  "mst_london-district-weavers-and-spinners-gui": "A London guild, more than 70 years old, that runs weaving and spinning classes. We couldn't confirm the address, so check before you go.",
  "mst_the-wagon-shed-arva": "Weaving, basket making, quilting and spinning in Arva, just north of London. We couldn't confirm the address, so check before you go.",
  "mst_canadian-embroiderers-guild-london": "Embroidery and needlework classes with the London guild. We couldn't confirm the address, so check before you go.",
  "mst_london-community-woodshop": "A shared woodshop in London with classes on the lathe, epoxy, cutting boards and other projects. We couldn't confirm the address, so check before you go.",
  "mst_sunrise-stained-glass": "Stained glass in London: one-night workshops and 3-week classes. We couldn't confirm the address, so check before you go.",
  "mst_heroes-comics": "A London comic shop that also sells Pokémon, Magic and sports cards. We couldn't confirm every detail, so check before you go.",
  "mst_l-a-mood-comics-games": "Comics, board games, Pokémon and Magic in London. We couldn't confirm every detail, so check before you go.",
  "mst_the-mana-lounge": "A London card game shop with Magic, Pokémon and Digimon events. We couldn't confirm every detail, so check before you go.",
  "mst_card-cycle": "A London shop for Pokémon cards. We couldn't confirm every detail, so check before you go.",
  "mst_pokanada": "A London shop for Pokémon cards. We couldn't confirm every detail, so check before you go.",
  "mst_heaven-s-collectibles-tcg": "A London card shop for Pokémon and Magic. We couldn't confirm every detail, so check before you go.",
  "mst_realm-hoppers": "A London card shop for Pokémon and Magic. We couldn't confirm every detail, so check before you go.",
  "mst_the-game-chamber": "Pokémon, Magic and tabletop games in London. We couldn't confirm every detail, so check before you go.",
  "mst_game-knight-leagues": "Pokémon and Magic leagues in London. We couldn't confirm every detail, so check before you go.",
  "mst_gamers-emporium": "A London game shop for Pokémon and Magic. We couldn't confirm every detail, so check before you go.",
  "mst_cellular-magician": "A London shop for Magic: The Gathering cards. We couldn't confirm every detail, so check before you go.",
  "mst_game-cycle-wharncliffe": "Used and retro video games, plus Pokémon and Magic cards, on Wharncliffe in London. We couldn't confirm every detail, so check before you go.",
  "mst_forest-city-coins-stamps": "Coins, stamps, sports cards, Pokémon and Magic in London. We couldn't confirm every detail, so check before you go.",
  "mst_ea-collectibles": "Hockey, baseball, basketball and football cards in London. We couldn't confirm every detail, so check before you go.",
  "mst_premium-sports-cards": "A London sports card shop that also sells Pokémon online. We couldn't confirm every detail, so check before you go.",
  "mst_players-cards-and-collectibles": "A London sports card shop. We couldn't confirm every detail, so check before you go.",
  "mst_beyond-the-pond-sports-cards-and-collect": "Hockey and other sports cards in London. We couldn't confirm every detail, so check before you go.",
  "mst_warhammer-white-oaks-mall": "Warhammer miniatures, painting and games at White Oaks Mall in London. We couldn't confirm every detail, so check before you go.",
  "mst_worlds-away": "A London shop for geek gifts and collectibles. Our information is from 2019, so make sure it's still open.",
  "mst_ber-cool-stuff": "A London shop for geek gifts. Our information is from 2019, so make sure it's still open.",
  "mst_sunrise-records": "Records and music merch in London. We couldn't confirm every detail, so check before you go.",
  "mst_brown-dickson": "Rare and used books in London. We couldn't confirm every detail, so check before you go.",
  "mst_j-aar-expo-centre": "The expo hall at Western Fair District in London. Check What's on for upcoming shows. We couldn't confirm every detail, so check before you go.",
  "mst_london-lightning": "Pro basketball in London. The team sat out the 2025–26 season, so check their site to see if they're playing.",
});

/** Places map data put under a kind that is close but wrong. */
const KIND_FIX: Record<string, string> = {
  tor_osm_d91ba1444b724a21: "Music lessons", // Toronto Trumpet Studio, filed as a record shop
  tor_osm_5c0a270cd3024533: "Theatre", // Toronto School of Puppetry, filed as live music
};
/** Map data's neighbourhood for these is wrong. */
const AREA_FIX: Record<string, string> = { tor_osm_94da6ad35351462b: "The Beaches" }; // Woodbine Beach was in Koreatown
const SCHOOL_LIBRARY = /universit|\bcollege\b(?! shaw)|\blaw\b|utoronto|ocadu|ryerson|centennialcollege/i;
const CITY_LIBRARY = /toronto public library|torontopubliclibrary|\btpl\.ca/i;

/** "4370 Dundas st. ,, London" -> "4370 Dundas st., London" */
export const tidy = (s: string) => s.replace(/\s+,/g, ",").replace(/,(\s*,)+/g, ",").replace(/^[\s,]+/, "").replace(/ {2,}/g, " ").replace(/\bToronto, Toronto\b/g, "Toronto").trim();
const tidied = (a: Activity): Activity => {
  const t = { title: tidy(a.title), summary: tidy(a.summary), address: a.address && tidy(a.address), location: a.location && tidy(a.location) };
  return t.title === a.title && t.summary === a.summary && t.address === a.address && t.location === a.location ? a : { ...a, ...t };
};

const VENUE_BLURB = /^(.+?) in (.+?), Toronto\. Listed from open map data: check their website or call before you go\.$/;
const EATERY_LEAD = /^Local spot: an? /;
const FEST = /^(.+?) in (London|Toronto), usually (.+?)\.\s*(.*)$/;
const MONTHS = /\b(january|february|march|april|may|june|july|august|september|october|november|december|labour day|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/g;

/** The last day named in "Nov 13, 2026–Jan 29, 2027" or "Jul 9–12, 2026", as YYYY-MM-DD. */
export function lastDay(range: string): string | undefined {
  const m = /(?:([A-Z][a-z]{2}) )?(\d{1,2}), (\d{4})$/.exec(range.trim());
  if (!m) return;
  const month = m[1] ?? /([A-Z][a-z]{2}) \d{1,2}[^A-Z]*$/.exec(range)?.[1];
  const n = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(month ?? "") + 1;
  return n ? `${m[3]}-${String(n).padStart(2, "0")}-${m[2].padStart(2, "0")}` : undefined;
}

const FEST_KIND: [RegExp, string][] = [
  [/^festival$/i, "A festival"], [/^airshow$/i, "An air show"], [/^pets$/i, "A festival for dogs and their people"], [/^seasonal$/i, "A seasonal attraction"],
  [/^concert series$/i, "A concert series"], [/^(card|collectibles) show$/i, "A $1 show"], [/^running$/i, "A running event"], [/^comic & fan convention$/i, "A comic and fan convention"],
  [/^music crawl$/i, "A music crawl"], [/^community$/i, "A yearly event"], [/^music \+ art$/i, "A music and art festival"], [/^comic con$/i, "A comic convention"],
];

function festivalSummary(m: RegExpExecArray, today: string): string {
  const [, type, city, timingRaw, rest] = m;
  const historical = /\(historically\)/.test(timingRaw);
  const timing = timingRaw.replace(/\s*\(historically\)/, "").replace(MONTHS, (w) => w.replace(/\b\w/g, (c) => c.toUpperCase()));
  const rule = FEST_KIND.find(([re]) => re.test(type));
  const plain = /festival|fair|con$|parade|marathon/i.test(type) ? type.toLowerCase() : `${type.toLowerCase()} festival`;
  const kind = rule ? type.replace(rule[0], rule[1]).replace(/^(A )(\w+)( show)$/, (_, a, b, c) => a + b.toLowerCase() + c) : `${an(plain)} ${plain}`;
  const recurring = /^recurring/i.test(timing);
  const when = /^unknown$/i.test(timing) ? "" : recurring ? " It runs several times a year." : ` It usually runs ${/ to |[a-z]–/i.test(timing) && !/\(/.test(timing) ? "from" : "in"} ${timing.replace(/^Fall$/, "fall").replace(/–/, " to ")}${historical ? " (in past years)" : ""}.`;
  // Dates that haven't passed yet aren't "last held".
  const held = /Last held ([^.]*\d{4})\./.exec(rest)?.[1];
  const end = held && lastDay(held);
  const upcoming = !!end && end >= today;
  const tail = rest
    .replace(/Last held (\d{4}) edition listed[^.]*\./i, "Its $1 edition is the last one we know of.")
    .replace(/Last held /, upcoming ? (/[–-]/.test(held!) ? "This season: " : "Next one: ") : "Last held ")
    .replace(/(Unverified details|Next edition verified|Next date unverified|Recurrence unknown)\.?/i, (x) =>
      /^next edition/i.test(x) ? "" : /^next date/i.test(x) ? "We don't have the next date yet." : /^recur/i.test(x) ? "We don't know yet if it's coming back." : "Dates and details aren't confirmed yet, so check before you plan around it.")
    .replace(/Status for (\d{4}) not checked\.?/i, "Check the website for $1 dates.")
    .replace(/(\d{4}) date TBA/i, "The $1 date isn't announced yet")
    .replace(/2027 dates not announced; details unclear/i, "2027 dates not announced")
    .replace(/Current edition running\.?/i, upcoming ? "" : "Check for this year's dates closer to the time.");
  return `${kind} in ${city}.${when} ${tail}`.replace(/\s+/g, " ").trim();
}

// "Local spot: a Bakery sweets and bakery stop in X." -> "An independent bakery in X."
const PLAIN = /^(Bakery|Pizza|Burgers|Sandwiches & subs|Chicken & wings|Ice cream|Pub food|Fresh & healthy|Bubble tea|Breakfast & brunch|Steak & BBQ|Seafood|Desserts & donuts|Coffee)\b/;
const SHOP_NAME: Record<string, string> = { Bakery: "bakery", "Ice cream": "ice cream shop", "Desserts & donuts": "dessert and donut shop", "Bubble tea": "bubble tea shop", Coffee: "café" };
function eaterySummary(rest: string, city: string): string {
  // rest: "Bakery sweets and bakery stop in Toronto. Patio seating."
  const m = /^(.*?)(restaurant|café|bar|quick-bite spot|sweets and bakery stop) in (.+?)\.(.*)$/.exec(rest);
  if (!m) return `An independent ${rest}`;
  const [, cuisineRaw, what, areaRaw, tail] = m;
  const area = areaRaw === "Downtown" ? `downtown ${city}` : areaRaw;
  const cuisine = cuisineRaw.trim();
  let phrase: string;
  if ((what === "sweets and bakery stop" || what === "café") && SHOP_NAME[cuisine]) phrase = SHOP_NAME[cuisine];
  else if (what === "sweets and bakery stop") phrase = cuisine ? `${PLAIN.test(cuisine) ? cuisine.toLowerCase() : cuisine} bakery and sweets shop` : "bakery and sweets shop";
  else if (what === "quick-bite spot") phrase = cuisine ? `${PLAIN.test(cuisine) ? cuisine.toLowerCase() : cuisine} spot for a quick bite` : "spot for a quick bite";
  else phrase = cuisine ? `${PLAIN.test(cuisine) ? cuisine.toLowerCase() : cuisine} ${what}` : what;
  return `An independent ${phrase} in ${area}.${tail}`.replace(/\s+/g, " ").trim();
}

export function refineListing(listing: Activity, today = cityToday()): Activity {
  return listing.permission === "listing" ? tidied(describe(listing, today)) : describe(listing, today);
}

function describe(listing: Activity, today: string): Activity {
  const a = listing.timeText?.startsWith("Hours:") ? { ...listing, timeText: prettyHours(listing.timeText) } : listing;
  const id = a.id;
  if (MST_TEXT[id]) return { ...a, summary: MST_TEXT[id] };
  if (id.startsWith("fest_") || id.startsWith("tor_fest_")) {
    const m = FEST.exec(a.summary);
    const timeText = !a.timeText || /^unknown$/i.test(a.timeText) ? "Dates not confirmed" : a.timeText.replace("(historically)", "(in past years)");
    return { ...a, ...festivalCost(id), timeText, summary: m ? festivalSummary(m, today) : a.summary };
  }
  if (a.placeKind === "eatery" && EATERY_LEAD.test(a.summary)) {
    return { ...a, summary: eaterySummary(a.summary.replace(EATERY_LEAD, ""), cityOf(a)) };
  }
  if (a.placeKind === "gym" || id.startsWith("gym_") || id.startsWith("tor_gym_")) {
    const steps = GYM_STEPS[a.costText];
    const sum = GYM_SUMMARY[a.costText];
    // Only replace the generic gym template, never steps a curated listing was given.
    const generic = a.howToBegin[2] === "Bring a lock, water and a towel";
    return steps && generic ? { ...a, howToBegin: steps, summary: sum ? sum(cityOf(a)) : a.summary } : a;
  }
  if (id.startsWith("tor_")) {
    const m = VENUE_BLURB.exec(a.summary);
    if (m) {
      const fixed = KIND_FIX[id];
      const area = AREA_FIX[id] ?? m[2];
      const where = `${area}, Toronto`;
      if (m[1] === "Library" && !CITY_LIBRARY.test(`${a.title} ${a.website ?? ""}`) && SCHOOL_LIBRARY.test(`${a.title} ${a.website ?? ""}`)) {
        return { ...a, summary: `A university, college or law library in ${where}. Mostly for students and members, so check if visitors can come in.`,
          howToBegin: ["Check their visitor rules and hours", "Ask if you can read there without a card", "For free borrowing, use a Toronto Public Library branch"] };
      }
      if (m[1] === "Stadium" && /\b(arena|rink)\b/i.test(a.title)) {
        return { ...a, summary: `An arena in ${where} with public skating, shinny or leagues depending on the season.`, howToBegin: GYM_STEPS["Arena & rink"] };
      }
      if (m[1] === "Bowling" && /lawn bowl/i.test(a.title)) {
        return { ...a, summary: `A lawn bowling club in ${where}. Played outdoors in the warm months; many clubs run a learn-to-bowl day.`,
          howToBegin: ["Ask about a learn-to-bowl day or open house", "Wear flat-soled shoes", "Go with a friend"] };
      }
      const k = KINDS[fixed ?? m[1]];
      if (fixed) return { ...a, costText: a.costText === m[1] ? fixed : a.costText, tags: [...a.tags.filter((t) => t !== m[1].toLowerCase()), fixed.toLowerCase()], summary: k.s(where), howToBegin: k.steps };
      if (k) return { ...a, summary: k.s(where), howToBegin: k.steps };
      return { ...a, summary: `${an(m[1])} ${m[1].toLowerCase()} in ${where}. Details come from open map data, so check before you go.` };
    }
  }
  if (id.startsWith("osm_") && a.howToBegin[0] === "Look it up to check hours") {
    const k = KINDS[a.costText];
    if (k) return { ...a, howToBegin: k.steps };
  }
  return a;
}
