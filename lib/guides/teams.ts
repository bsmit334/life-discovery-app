// Local teams to watch in London, Ontario, plus outdoor activities (fishing, paddling,
// camping, golf, archery and hunting). Checked Dec 20, 2026 against each team's or agency's
// own site. Schedules and prices change: the guide links out for current details.
// The London Knights and London Majors are already listed as real places (ldn_london-knights,
// ldn_london-majors). The London Lightning are not listed: they sat out the 2025–26 season.
import type { Guide } from "./types";

type T = { id: string; title: string; summary: string; photo: string; tags: string[]; league: string; season: string; venue: string; address: string; lat: number; lng: number; website: string; cost: string; tier: 0 | 1 | 2; tips: string[] };
const team = (t: T): Guide => ({
  id: `gd_team-${t.id}`, kind: "team", category: "community", title: t.title, summary: t.summary, photos: [t.photo],
  tags: ["sports", "watch-sports", "game-night", ...t.tags], costTier: t.tier, costText: t.cost, timeText: `${t.season} · about 2–3 h`,
  energy: "low", social: "social", facts: [["League", t.league], ["Season", t.season], ["Where", t.venue], ["Tickets", t.cost]],
  sections: [{ heading: "Make it a night", items: t.tips }],
  links: [{ label: "Schedule and tickets (official site)", url: t.website }], steps: ["Check the schedule on the team's site", "Pick a game with friends", "Go early, wear the colours"],
  address: t.address, lat: t.lat, lng: t.lng, website: t.website,
});

export const TEAMS: Guide[] = [
  team({ id: "mustangs-football", title: "Western Mustangs football at Western Alumni Stadium", photo: "1629217855633-79a6925d6c47", tags: ["football", "university", "western"], league: "U SPORTS / OUA football", season: "Late Aug–Nov", venue: "Western Alumni Stadium, Western University", address: "1151 Richmond St, London, ON", lat: 43.0074, lng: -81.2721, website: "https://westernmustangs.ca", cost: "Cheap student and general tickets", tier: 1,
    summary: "Western is one of Canada's top university football programs. Homecoming in the fall is one of London's biggest days of the year.",
    tips: ["Homecoming weekend sells out: buy early", "Tailgate with friends before kickoff", "Dress in purple"] }),
  team({ id: "mustangs-hockey-basketball", title: "Mustangs hockey + basketball", photo: "1767016697775-001518392206", tags: ["hockey", "basketball", "university", "western"], league: "U SPORTS / OUA", season: "Oct–Mar", venue: "Thompson Arena and Alumni Hall, Western", address: "Thompson Arena, Phillip Aziz Ave, London, ON", lat: 43.003, lng: -81.2754, website: "https://westernmustangs.ca", cost: "Low-cost tickets", tier: 1,
    summary: "Fast, competitive university hockey and basketball, close to the action and much cheaper than pro sports.",
    tips: ["Check for rivalry games against Waterloo, Laurier and McMaster", "Grab food on Richmond Row after"] }),
  team({ id: "fanshawe-falcons", title: "Fanshawe Falcons games", photo: "1546519638-68e109498ffc", tags: ["basketball", "volleyball", "soccer", "college", "fanshawe"], league: "OCAA (college)", season: "Sep–Mar", venue: "Fanshawe College, London", address: "1001 Fanshawe College Blvd, London, ON", lat: 43.0128, lng: -81.1993, website: "https://www.fanshawefalcons.ca", cost: "Low-cost or free", tier: 0,
    summary: "Fanshawe's college teams play basketball, volleyball, soccer and more. A cheap, loud and fun night out.",
    tips: ["Basketball doubleheaders (women's then men's) are the best value", "Check the schedule for playoff games in late winter"] }),
  team({ id: "london-nationals", title: "London Nationals junior hockey", photo: "1580748141549-71748dbe0bdc", tags: ["hockey", "junior"], league: "GOHL (junior A)", season: "Sep–Mar", venue: "Western Fair Sports Centre", address: "865 Florence St, London, ON", lat: 42.9879, lng: -81.2176, website: "https://nationals.gohl.ca", cost: "Cheap tickets", tier: 1,
    summary: "Junior A hockey in an intimate rink: cheaper and closer to the glass than a Knights game, with future OHL and NCAA players.",
    tips: ["Sit right on the glass", "Pair with a visit to the Western Fair Farmers' Market on a Saturday"] }),
  team({ id: "fc-london", title: "FC London soccer", photo: "1705593973313-75de7bf95b56", tags: ["soccer", "summer"], league: "League1 Ontario", season: "Spring–summer", venue: "Check the club site for venues", address: "London, ON", lat: 42.9849, lng: -81.2453, website: "https://fclondon.ca", cost: "Low-cost tickets", tier: 1,
    summary: "London's semi-pro soccer club, with summer games that feel like a community night out.",
    tips: ["Bring a blanket or lawn chair for summer evenings", "Follow the club for promo nights"] }),
];

// ---------- Outdoors and hobbies ----------
type O = { id: string; title: string; summary: string; photo: string; tags: string[]; cost: string; tier: 0 | 1 | 2 | 3; time: string; season: string; energy: "low" | "medium" | "high"; social: "solo" | "social" | "either"; sections: { heading: string; items: string[]; ordered?: boolean }[]; links: { label: string; url: string }[]; steps: string[]; address?: string; lat?: number; lng?: number; website?: string };
const outdoor = (o: O): Guide => ({
  id: `gd_outdoor-${o.id}`, kind: "workout", category: "movement", title: o.title, summary: o.summary, photos: [o.photo],
  tags: ["outdoors", ...o.tags], costTier: o.tier, costText: o.cost, timeText: o.time, energy: o.energy, social: o.social,
  facts: [["Season", o.season], ["Cost", o.cost], ["Time", o.time]],
  sections: o.sections, links: o.links, steps: o.steps, address: o.address, lat: o.lat, lng: o.lng, website: o.website,
});
const FISH_LICENCE = { label: "Ontario fishing licence and Outdoors Card", url: "https://www.ontario.ca/page/fishing-licence-ontario-and-canadian-residents" };
const UTRCA_BOATING = { label: "Fanshawe Conservation Area boating (UTRCA)", url: "https://thamesriver.on.ca/parks-recreation-natural-areas/boating/" };

export const OUTDOORS: Guide[] = [
  outdoor({
    id: "fishing-london", title: "Go fishing around London", photo: "1632862316541-0b75b0126544", tags: ["fishing", "nature", "relaxing", "beginner"], cost: "Licence + ~$40 rod and reel", tier: 1, time: "2–4 hours", season: "Spring–fall (ice fishing in winter)", energy: "low", social: "either",
    summary: "Cast for bass, pike, walleye and catfish without leaving the city. Fanshawe Lake, the Thames and the Port Stanley pier are all close, and a starter rod costs less than a night out.",
    sections: [
      { heading: "Before you go", items: ["Ontario residents 18–64 need an Outdoors Card and a fishing licence (buy online). Under 18 and 65+ don't need a licence but must follow the rules.", "Check seasons, size and catch limits in the Ontario Fishing Regulations Summary for your zone (London is in Zone 16).", "Starter kit: a 6.5-foot medium spinning rod, 8–10 lb line, a few hooks, bobbers, sinkers and worms."] },
      { heading: "Where to fish near London", items: ["Fanshawe Lake (Fanshawe Conservation Area): bass, pike, walleye and crappie; rent a boat or fish from shore. Day-use fee.", "Thames River through the city: smallmouth bass and catfish along the Forks and Springbank Park paths.", "Port Stanley pier (40 min): perch and bass off the pier in summer.", "Grand Bend pier (1 h): Lake Huron perch and salmon runs in fall.", "Pittock Conservation Area, Woodstock (40 min): good walleye and bass lake."] },
      { heading: "Your first trip", ordered: true, items: ["Buy your licence online", "Pick up worms at a bait shop or Canadian Tire", "Go early morning or the hour before sunset", "Fish near weeds, docks and fallen trees", "Practise catch and release: wet your hands and get the fish back fast"] },
    ],
    links: [FISH_LICENCE, { label: "Ontario fishing regulations", url: "https://www.ontario.ca/document/ontario-fishing-regulations-summary" }, { label: "Fanshawe Conservation Area (UTRCA)", url: "https://thamesriver.on.ca/parks-recreation-natural-areas/fees/" }],
    steps: ["Buy an Outdoors Card and licence online", "Get a $40 starter rod and worms", "Try Fanshawe Lake at sunset"],
    address: "Fanshawe Conservation Area, 1424 Clarke Rd, London, ON", lat: 43.0353, lng: -81.188, website: "https://thamesriver.on.ca",
  }),
  outdoor({
    id: "ice-fishing", title: "Try ice fishing", photo: "1742451866569-5bfb25d2e16c", tags: ["fishing", "winter", "friends"], cost: "Licence + gear or a guided trip", tier: 2, time: "Half day", season: "Jan–Mar when ice is safe", energy: "low", social: "social",
    summary: "Sit on a frozen lake with friends, a thermos and a hole in the ice. Best done with a guide or someone experienced the first time.",
    sections: [
      { heading: "Safety first", items: ["Only go on clear, solid ice at least 10–15 cm (4–6 in) thick for walking; never on moving water like the Thames.", "Go with an outfitter or experienced friend the first time.", "Bring ice picks, a spud bar to test ice, and tell someone where you are."] },
      { heading: "Where people go", items: ["Lake Simcoe and Lake Nipissing outfitters rent heated huts (weekend trip).", "Some local conservation-area lakes allow ice fishing in cold winters: check their rules first."] },
    ],
    links: [FISH_LICENCE], steps: ["Get your fishing licence", "Book a hut rental with an outfitter", "Dress in layers and bring hand warmers"],
  }),
  outdoor({
    id: "paddle-thames", title: "Kayak or canoe Fanshawe Lake and the Thames", photo: "1480480565647-1c4385c7c0bf", tags: ["kayaking", "canoeing", "water", "summer"], cost: "Rental or own boat + day-use fee", tier: 1, time: "2–3 hours", season: "May–Sep", energy: "medium", social: "either",
    summary: "Paddle Fanshawe Lake's quiet bays or float a stretch of the Thames past the city. One of the most relaxing ways to spend a summer evening.",
    sections: [
      { heading: "Options", items: ["Fanshawe Lake: calm water, good for first-timers; bring your own boat or check the UTRCA boating page for rentals.", "Thames River: experienced paddlers can do sections through Springbank Park in higher water; scout for shallow spots and portages.", "Paddleboard: try it on Fanshawe Lake on a calm day."] },
      { heading: "Bring", items: ["A life jacket for every person (required by law)", "A whistle", "Water, sunscreen, a dry bag for your phone"] },
    ],
    links: [UTRCA_BOATING], steps: ["Check boating rules and fees", "Pick a calm, warm day", "Go with a friend for your first paddle"],
    address: "Fanshawe Conservation Area, 1424 Clarke Rd, London, ON", lat: 43.0353, lng: -81.188, website: "https://thamesriver.on.ca/parks-recreation-natural-areas/boating/",
  }),
  outdoor({
    id: "camping", title: "Your first camping trip", photo: "1504280390367-361c6d9f38f4", tags: ["camping", "nature", "friends", "weekend"], cost: "Site fee + borrowed gear", tier: 1, time: "One night", season: "May–Oct", energy: "medium", social: "social",
    summary: "Start with car camping close to home: Fanshawe Conservation Area is inside the city, and Pinery is an hour away. Fire, s'mores, stars.",
    sections: [
      { heading: "Easy first campsites", items: ["Fanshawe Conservation Area campground (in London, reserve through UTRCA)", "Pinery Provincial Park (1 h, beaches and dunes; reserve through Ontario Parks)", "Port Burwell Provincial Park (55 min, Lake Erie beach)"] },
      { heading: "Checklist", items: ["Tent, sleeping bag, sleeping pad (borrow first)", "Headlamp, camp chairs, cooler", "Simple food: hot dogs, foil-pack dinners, s'mores", "Rain jacket and warm layers (nights get cold)", "Buy firewood at the park; don't bring it from home (it spreads invasive insects)"] },
    ],
    links: [{ label: "UTRCA camping reservations", url: "https://thamesriver.on.ca/parks-recreation-natural-areas/fees/" }, { label: "Ontario Parks reservations", url: "https://www.ontarioparks.ca" }],
    steps: ["Reserve a site 2–4 weeks ahead (summer weekends fill up)", "Borrow gear from friends", "Plan 3 easy meals"],
  }),
  outdoor({
    id: "golf", title: "Learn golf at London's city courses", photo: "1776717163992-1919b844d715", tags: ["golf", "summer", "friends"], cost: "Affordable municipal green fees", tier: 2, time: "2–4 hours", season: "April–Oct", energy: "low", social: "social",
    summary: "The City of London runs public golf courses with reasonable rates, plus there are driving ranges and simulators for practice all year.",
    sections: [
      { heading: "How to start", items: ["Hit a bucket of balls at a driving range first.", "Take one lesson to learn grip and stance; it saves months of bad habits.", "Play 9 holes at a municipal course with friends at a quiet time.", "Used clubs from Marketplace are fine for your first season."] },
      { heading: "Etiquette", items: ["Keep up with the group ahead", "Replace divots and fix ball marks", "Stay quiet while others swing"] },
    ],
    links: [{ label: "City of London golf courses", url: "https://london.ca/golf-courses" }], steps: ["Go to a driving range", "Book 9 holes at a city course", "Bring a friend who plays"],
  }),
  outdoor({
    id: "archery", title: "Try archery", photo: "1771784630899-f95d3ba54e5d", tags: ["archery", "focus", "new-skill"], cost: "Intro class or range fee", tier: 1, time: "1–2 hours", season: "Year-round (indoor ranges)", energy: "low", social: "either",
    summary: "Calm, focused and surprisingly addictive. Most people hit the target in their first lesson.",
    sections: [
      { heading: "How to start", items: ["Book an intro lesson at an indoor range or archery shop near London (search 'archery London Ontario').", "Use the range's equipment at first; don't buy a bow until you've tried a few.", "Join a club league once you're hooked."] },
      { heading: "Next steps", items: ["Try 3D archery (foam animal targets on outdoor courses).", "Bowhunting requires the Ontario Hunter Education course and a licence (see the hunting guide)."] },
    ],
    links: [], steps: ["Find an indoor range with intro lessons", "Book a lesson with a friend", "Go back within two weeks"],
  }),
  outdoor({
    id: "hunting", title: "Get into hunting the legal way", photo: "1504851149312-7a075b496cc7", tags: ["hunting", "outdoors", "licensing"], cost: "Course + licence + gear", tier: 3, time: "Course: 1–2 days", season: "Seasons vary by species and zone", energy: "medium", social: "either",
    summary: "In Ontario, new hunters take the Ontario Hunter Education Program, then get an Outdoors Card and the right licence and tags. A mentor makes all the difference.",
    sections: [
      { heading: "The path", items: ["Take the Ontario Hunter Education course and pass the exam.", "Get an Outdoors Card and hunting licence.", "For firearms, you also need the federal Canadian Firearms Safety Course and a PAL.", "Read the Ontario Hunting Regulations Summary for seasons and rules in your zone.", "Find a mentor: the Ontario Federation of Anglers and Hunters (OFAH) runs programs for new hunters."] },
      { heading: "Try first", items: ["Start with archery at a range", "Go to a sporting clays range for shotgun basics (with a licensed guide)"] },
    ],
    links: [{ label: "Ontario hunter education", url: "https://www.ontario.ca/page/hunter-education" }, { label: "OFAH Hunter Education", url: "https://www.ofah.org/hunting/hunting-programs/hunter-education/" }],
    steps: ["Read the Ontario hunter education page", "Book a course", "Find a mentor"],
  }),
];
