// Toronto neighbourhood guides (Dec 2026): how to spend a first afternoon in a neighbourhood
// you've never really explored. Each page lists real places within walking distance from the
// Toronto data (lib/related.ts), so the guide itself sticks to what doesn't change: where it is,
// how to get there and what to do. Ids start with tor_ so they only show while browsing Toronto.
import type { Guide, GuideSection } from "./types";
import type { Category } from "../types";

type H = {
  id: string; title: string; summary: string; photo: string; tags: string[]; category?: Category;
  area: string; transit: string; lat: number; lng: number; bestFor: string;
  sections: GuideSection[]; steps: string[];
};
const hood = (h: H): Guide => ({
  id: `tor_hood-${h.id}`, kind: "hood", category: h.category ?? "community", title: h.title, summary: h.summary, photos: [h.photo],
  tags: ["neighbourhood", "walk", "toronto", ...h.tags], costTier: 0, costText: "Free to wander", timeText: "An afternoon", energy: "low", social: "either",
  facts: [["Where", h.area], ["Getting there", h.transit], ["Best for", h.bestFor], ["Cost", "Free to wander; bring $20–40 for food"]],
  sections: h.sections, links: [], steps: h.steps, address: `${h.area}, Toronto, ON`, lat: h.lat, lng: h.lng,
});

const HOW: GuideSection = {
  heading: "Make it a first",
  items: ["Go without a plan for the first hour: just walk and notice.", "Pick one place you'd never normally walk into.", "Save the spots you want to come back to on your board."],
};

export const HOOD_GUIDES: Guide[] = [
  hood({
    id: "kensington", title: "First afternoon in Kensington Market", photo: "1520006403909-838d6b92c22e", tags: ["vintage", "food", "market"],
    summary: "Narrow streets packed with vintage shops, cheap eats from everywhere and painted Victorian houses. A National Historic Site that still feels a bit chaotic, in the best way.",
    area: "Between Spadina, College, Bathurst and Dundas", transit: "Spadina or College streetcar; St. Patrick or Queen's Park station, then walk", lat: 43.6547, lng: -79.4005, bestFor: "Vintage, cheap eats, people-watching",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Start on Kensington Ave for the vintage shops.", "Loop through Augusta Ave and Baldwin St for food stalls, cheese and spice shops.", "Grab something to eat and sit in Bellevue Square Park.", "Finish with a coffee or a drink on Augusta."] },
      { heading: "Good to know", items: ["Pedestrian Sundays close the streets to cars on summer Sundays, with music and stalls.", "Many small shops are cash-friendly; bring a bit just in case.", "Weekday afternoons are calmer; Saturdays are busiest."] },
      HOW,
    ],
    steps: ["Pick a Saturday or summer Sunday", "Start on Kensington Ave", "Try one food you've never had"],
  }),
  hood({
    id: "queen-west", title: "Queen West and Trinity Bellwoods", photo: "1531058020387-3be344556be6", tags: ["art", "shopping", "park"],
    summary: "Independent shops, galleries and a park where half the city hangs out on a sunny day. Walk Queen St West from Spadina toward Gladstone and duck down the side streets.",
    area: "Queen St West, from Spadina to Gladstone Ave", transit: "501 Queen streetcar", lat: 43.647, lng: -79.414, bestFor: "Shops, galleries, a park picnic",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Start near Spadina and walk west along Queen.", "Stop at Trinity Bellwoods Park: grab a spot on the grass.", "Keep going into West Queen West for galleries and design shops.", "Detour up Ossington Ave for dinner or a drink."] },
      { heading: "Good to know", items: ["Graffiti Alley (Rush Lane) runs just south of Queen near Spadina.", "Trinity Bellwoods is busiest on warm weekend afternoons; go early for shade."] },
      HOW,
    ],
    steps: ["Take the 501 to Spadina", "Walk west and stop at Trinity Bellwoods", "End on Ossington"],
  }),
  hood({
    id: "leslieville", title: "Brunch and browse in Leslieville", photo: "1496116218417-1a781b1c416c", tags: ["brunch", "food", "shopping", "vintage"],
    summary: "Toronto's brunch neighbourhood: a long strip of Queen St East with cafés, bakeries, small design and vintage shops, and a slower, local feel.",
    area: "Queen St East, east of the Don River", transit: "501 Queen streetcar east", lat: 43.663, lng: -79.333, bestFor: "Brunch, bakeries, small shops",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Get there before 10 on a weekend; brunch lines build fast.", "Walk Queen St East and pop into the small shops.", "Pick up something from a bakery for later.", "Walk it off in a nearby park."] },
      { heading: "Good to know", items: ["Many brunch spots don't take reservations: put your name down and browse while you wait.", "Weekdays are quiet and easy."] },
      HOW,
    ],
    steps: ["Pick a brunch spot from the list below", "Go early", "Browse Queen East after"],
  }),
  hood({
    id: "junction", title: "The Junction: breweries, vintage and the Railpath", photo: "1778034951254-63452b7b77cd", tags: ["beer", "vintage", "walk", "bike"],
    summary: "A neighbourhood named for the rail lines that cross here. It stayed officially dry until 2000; now Dundas West is lined with bars, breweries, antiques and vintage furniture.",
    area: "Dundas St West around Keele St", transit: "Keele or Dundas West station, then the 40 bus or a walk", lat: 43.6655, lng: -79.468, bestFor: "Craft beer, vintage furniture, a bike ride",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Walk Dundas West between Keele and Runnymede.", "Browse the antique and vintage furniture shops.", "Try a flight at a local brewery.", "On a nice day, ride or walk the West Toronto Railpath south toward Dundas West station."] },
      { heading: "Good to know", items: ["The Railpath is a paved trail along the rail corridor: great on a bike.", "Bring ID if you're trying the breweries."] },
      HOW,
    ],
    steps: ["Get to Keele station", "Walk Dundas West", "Try one brewery flight"],
  }),
  hood({
    id: "danforth", title: "Greektown on the Danforth", photo: "1526399743290-f73cb4022f48", tags: ["greek", "food", "festival"], category: "food",
    summary: "Souvlaki, loukoumades and patios along Danforth Avenue. In August, Taste of the Danforth turns the street into one of the city's biggest food festivals.",
    area: "Danforth Ave, around Chester, Pape and Donlands", transit: "Line 2: Chester, Pape or Donlands station", lat: 43.678, lng: -79.348, bestFor: "Greek food, patios, a summer festival",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Get off at Chester and walk east along Danforth.", "Share a plate of souvlaki or grilled octopus.", "Finish with Greek pastries or loukoumades.", "Walk down to Withrow Park if it's nice out."] },
      { heading: "Good to know", items: ["Taste of the Danforth runs on an August weekend: check the festival's site for dates.", "Patios fill up fast on summer evenings."] },
      HOW,
    ],
    steps: ["Take Line 2 to Chester", "Walk east on Danforth", "Order something you can't pronounce"],
  }),
  hood({
    id: "roncesvalles", title: "Roncesvalles and High Park", photo: "1501594907352-04cda38ebc29", tags: ["park", "cafe", "film", "polish"],
    summary: "A village-y street with Polish bakeries, cafés and an old neighbourhood cinema, right next to High Park. Easy to make a whole day of it.",
    area: "Roncesvalles Ave, from Queen St to Dundas St West", transit: "504 King streetcar, or Dundas West station", lat: 43.648, lng: -79.449, bestFor: "Cafés, a movie, a park walk",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Start at Dundas West station and walk south down Roncesvalles.", "Stop at a Polish bakery or deli.", "Check what's playing at the Revue, one of the city's oldest cinemas.", "Cut west into High Park for Grenadier Pond and the trails."] },
      { heading: "Good to know", items: ["High Park's cherry blossoms usually bloom in late April or early May and get very busy.", "The street has lots of small independent shops: easy to browse."] },
      HOW,
    ],
    steps: ["Start at Dundas West station", "Walk Roncesvalles south", "End in High Park"],
  }),
  hood({
    id: "beaches", title: "The Beaches boardwalk", photo: "1507525428034-b723cf961d3e", tags: ["beach", "walk", "outdoors"], category: "movement",
    summary: "A long boardwalk along Lake Ontario, sandy beaches, and a main street that feels like a lake town. Great in summer, and quietly beautiful in winter.",
    area: "Queen St East and the lakeshore, east of Woodbine Ave", transit: "501 Queen streetcar east", lat: 43.669, lng: -79.297, bestFor: "A lake walk, swimming, a slow day",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Start at Woodbine Beach and walk the boardwalk east.", "Head up to Queen St East for ice cream or a coffee.", "Keep going east to the R.C. Harris water treatment plant, an art deco landmark.", "Watch the sunset over the lake on the way back."] },
      { heading: "Good to know", items: ["Check the city's beach water-quality results before swimming.", "The Beaches Jazz Festival takes over the area in July."] },
      HOW,
    ],
    steps: ["Take the 501 east to Woodbine", "Walk the boardwalk", "Stay for sunset"],
  }),
  hood({
    id: "yorkville", title: "Yorkville on a budget", photo: "1566127444979-b3d2b654e3d7", tags: ["museum", "art", "walk"], category: "learning",
    summary: "The fancy part of town, done cheaply: window-shop, sit in Village of Yorkville Park, then the ROM or the Gardiner next door. In the 1960s this was Toronto's folk music scene.",
    area: "Yorkville Ave and Cumberland St, north of Bloor", transit: "Bay or Bloor-Yonge station", lat: 43.671, lng: -79.393, bestFor: "Museums, people-watching, a free afternoon",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Walk Yorkville Ave and Cumberland St and peek into the galleries.", "Sit in Village of Yorkville Park (the one with the giant rock).", "Walk to the ROM or the Gardiner Museum on Queen's Park.", "Check the Toronto Reference Library on Yonge for its atrium."] },
      { heading: "Good to know", items: ["The ROM and the AGO both have free or cheaper hours for some visitors: check their sites.", "Galleries are free to walk into; nobody expects you to buy."] },
      HOW,
    ],
    steps: ["Go to Bay station", "Walk Yorkville Ave", "End at the ROM or the Gardiner"],
  }),
  hood({
    id: "little-italy", title: "Little Italy and Little Portugal", photo: "1582298538104-fe2e74c27f59", tags: ["italian", "portuguese", "food", "nightlife"], category: "food",
    summary: "College Street's cafés and late-night patios, then a few blocks south to Dundas West's Portuguese bakeries. Good for a whole evening.",
    area: "College St West (Bathurst to Shaw) and Dundas St West", transit: "506 College or 505 Dundas streetcar", lat: 43.655, lng: -79.418, bestFor: "Dinner, espresso, a night out",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Start with an espresso on College St.", "Have dinner at one of the Italian spots.", "Walk south to Dundas West for a Portuguese custard tart.", "End with a drink on either strip."] },
      { heading: "Good to know", items: ["Taste of Little Italy usually runs in June.", "Patios get busy after 8 on summer weekends."] },
      HOW,
    ],
    steps: ["Take the 506 to College and Grace", "Get an espresso", "End with a custard tart on Dundas"],
  }),
  hood({
    id: "koreatown", title: "Koreatown and Christie Pits", photo: "1613396874083-2d5fbe59ae79", tags: ["korean", "food", "park", "karaoke"], category: "food",
    summary: "Korean barbecue, fried chicken, bingsu and karaoke on Bloor St West, with Christie Pits park on the corner for summer baseball and sledding in winter.",
    area: "Bloor St West, between Bathurst and Christie", transit: "Line 2: Christie or Bathurst station", lat: 43.664, lng: -79.418, bestFor: "Korean food, karaoke, a park",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Get off at Christie and walk east on Bloor.", "Try Korean fried chicken or barbecue with friends.", "Get bingsu or a Korean dessert.", "Book an hour of karaoke if you're with a group."] },
      { heading: "Good to know", items: ["Christie Pits has a famous sledding hill in winter.", "Korean barbecue is best with 3–4 people so you can share."] },
      HOW,
    ],
    steps: ["Take Line 2 to Christie", "Pick a dinner spot below", "Finish with dessert or karaoke"],
  }),
  hood({
    id: "india-bazaar", title: "Gerrard India Bazaar", photo: "1624638760852-8ede1666ab07", tags: ["indian", "food", "market", "festival"], category: "food",
    summary: "Sari shops, sweets counters and South Asian street food along Gerrard St East. One of the biggest South Asian shopping streets in North America.",
    area: "Gerrard St East, around Coxwell Ave", transit: "506 streetcar along Gerrard, or Coxwell station then a short bus", lat: 43.672, lng: -79.321, bestFor: "Street food, sweets, colour",
    sections: [
      { heading: "How to do it", ordered: true, items: ["Walk Gerrard East from Greenwood toward Coxwell.", "Try pani puri, samosas or chaat.", "Pick a box of sweets to take home.", "Browse the fabric and sari shops."] },
      { heading: "Good to know", items: ["The street gets especially lively around Diwali.", "Smaller places may prefer cash."] },
      HOW,
    ],
    steps: ["Take the 506 to Gerrard and Coxwell", "Try one street food", "Take sweets home"],
  }),
];
