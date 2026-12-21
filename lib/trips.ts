// Day trips and weekend trips from London, Ontario. Researched Dec 20, 2026: each website
// is the attraction's own page (or the official tourism / parks page). Drive times are rough,
// from downtown London without traffic. Photos are Unsplash photos found by searching for the
// place itself; where no good photo of the place exists we use a matching scenic photo.
import type { LondonPlace } from "./london";
import { TORONTO_TRIPS as TRIPS_FROM_TORONTO } from "./toronto/trips";

export type Season = "spring" | "summer" | "fall" | "winter";
export interface TripMeta {
  driveMins: number;
  how: string; // "Drive", "Train", ...
  length: "Half day" | "Full day" | "Weekend";
  seasons: Season[]; // best seasons
  region: string;
}

type Trip = LondonPlace & { meta: TripMeta };
const ALL: Season[] = ["spring", "summer", "fall", "winter"];
const WARM: Season[] = ["spring", "summer", "fall"];

const BASE_TRIPS: Trip[] = [
  {
    key: "st-jacobs", title: "St. Jacobs Farmers' Market", category: "travel", kind: "trip",
    summary: "One of Canada's biggest year-round farmers' markets, with Mennonite baked goods, apple fritters, local cheese and an outlet village next door.",
    tags: ["day-trip", "market", "food", "shopping"], costTier: 1, costText: "Free to wander + snacks", timeText: "Full day", energy: "low", social: "social",
    address: "878 Weber St N, Woolwich, ON", website: "https://www.stjacobsmarket.com", lat: 43.5098, lng: -80.5435, photo: "1509440159596-0249088772ff",
    howToBegin: ["Go on a Thursday or Saturday (the main market days)", "Get there before 10 a.m. for parking", "Try the apple fritters, then walk St. Jacobs village"],
    meta: { driveMins: 75, how: "Drive", length: "Full day", seasons: ALL, region: "Waterloo Region" },
  },
  {
    key: "st-thomas-rail", title: "Elgin County Railway Museum + Jumbo", category: "travel", kind: "trip",
    summary: "A giant historic railway shop full of locomotives in St. Thomas, plus the life-size statue of Jumbo the elephant up the road. Easy half-day.",
    tags: ["day-trip", "history", "trains", "st-thomas"], costTier: 1, costText: "Small admission", timeText: "Half day", energy: "low", social: "either",
    address: "225 Wellington St, St. Thomas, ON", website: "https://ecrm.ca", lat: 42.7733, lng: -81.1823, photo: "1530890289114-8385d3901f84",
    howToBegin: ["Check open days on the website", "See Jumbo on Talbot St after", "Pair with Port Stanley, 15 minutes further south"],
    meta: { driveMins: 30, how: "Drive", length: "Half day", seasons: WARM, region: "Elgin County" },
  },
  {
    key: "bayfield", title: "Bayfield: Lake Huron village + sunset", category: "travel", kind: "trip",
    summary: "A tiny, very pretty Lake Huron village with a main street of shops and cafés, a harbour and a bluff-top park for one of the best sunsets in Ontario.",
    tags: ["day-trip", "lake-huron", "sunset", "small-town"], costTier: 1, costText: "Gas + food", timeText: "Afternoon + evening", energy: "low", social: "social",
    address: "Main St, Bayfield, ON", website: "https://www.villageofbayfield.com", lat: 43.5617, lng: -81.7, photo: "1633993553335-d7a98a15a400",
    howToBegin: ["Leave mid-afternoon", "Walk Main Street and the harbour", "Be at Pioneer Park on the bluff for sunset"],
    meta: { driveMins: 70, how: "Drive", length: "Full day", seasons: WARM, region: "Huron County" },
  },
  {
    key: "goderich", title: "Goderich: harbour, beach and the Square", category: "travel", kind: "trip",
    summary: "\"Canada's prettiest town\" has an octagon-shaped downtown, a big Lake Huron beach with a boardwalk, and lake freighters in the harbour.",
    tags: ["day-trip", "lake-huron", "beach", "small-town"], costTier: 1, costText: "Gas + food", timeText: "Full day", energy: "low", social: "social",
    address: "The Square, Goderich, ON", website: "https://www.goderich.ca/en/stay-and-play/beaches.aspx", lat: 43.7436, lng: -81.7136, photo: "1530890289114-8385d3901f84",
    howToBegin: ["Walk the boardwalk from Main Beach", "Grab lunch on the Square", "Watch the sunset from the pier"],
    meta: { driveMins: 80, how: "Drive", length: "Full day", seasons: WARM, region: "Huron County" },
  },
  {
    key: "port-dover", title: "Port Dover: perch, pier and beach", category: "travel", kind: "trip",
    summary: "Classic Lake Erie beach town known for fresh perch, a lighthouse pier and a sandy main beach. Famous for its Friday the 13th motorcycle rallies.",
    tags: ["day-trip", "beach", "lake-erie", "food"], costTier: 1, costText: "Gas + food", timeText: "Full day", energy: "low", social: "social",
    address: "Port Dover, ON", website: "https://www.ontariossouthwest.com/on-the-water/beaches/port-dover", lat: 42.7845, lng: -80.2016, photo: "1723445899561-801fd24e4392",
    howToBegin: ["Order a perch dinner", "Walk the pier out to the lighthouse", "Ice cream on the beach strip"],
    meta: { driveMins: 80, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Norfolk County" },
  },
  {
    key: "rock-glen", title: "Rock Glen: waterfall + fossil hunting", category: "travel", kind: "trip",
    summary: "A small gorge near Arkona with a waterfall and a creek bed full of 350-million-year-old fossils you can find yourself (look, don't take).",
    tags: ["day-trip", "hiking", "waterfall", "nature"], costTier: 1, costText: "Small day-use fee", timeText: "Half day", energy: "medium", social: "either",
    address: "8680 Rock Glen Rd, Arkona, ON", website: "https://www.abca.ca/conservationareas/rockglen/", lat: 43.0815, lng: -81.8185, photo: "1712502647279-dfe334b40ae9",
    howToBegin: ["Wear shoes that can get wet", "Walk the boardwalk to the falls", "Look for fossils in the creek bed"],
    meta: { driveMins: 50, how: "Drive", length: "Half day", seasons: WARM, region: "Lambton County" },
  },
  {
    key: "longwoods", title: "Longwoods Road + Ska-Nah-Doht Village", category: "travel", kind: "trip",
    summary: "Forest trails and a recreated Haudenosaunee-style longhouse village, 30 minutes west of London. Quiet, cheap and good for a first hike.",
    tags: ["day-trip", "hiking", "history", "indigenous-history"], costTier: 1, costText: "Small day-use fee", timeText: "Half day", energy: "medium", social: "either",
    address: "8449 Irish Dr, Mount Brydges, ON", website: "https://lowerthames-conservation.on.ca/longwoods-road-conservation-area/", lat: 42.827, lng: -81.522, photo: "1653271330104-b1199c878b78",
    howToBegin: ["Check open hours on the website", "Walk a trail loop", "Visit the village and longhouse"],
    meta: { driveMins: 30, how: "Drive", length: "Half day", seasons: WARM, region: "Middlesex County" },
  },
  {
    key: "elora", title: "Elora Gorge + Elora Quarry", category: "travel", kind: "trip",
    summary: "A 22-metre limestone gorge you can tube down in summer, a swimmable old quarry next door, and one of Ontario's prettiest little downtowns.",
    tags: ["day-trip", "tubing", "swimming", "hiking"], costTier: 2, costText: "Park fee + tube rental", timeText: "Full day", energy: "medium", social: "social",
    address: "7400 Wellington Rd 21, Elora, ON", website: "https://www.grandriver.ca/elora-gorge", lat: 43.6745, lng: -80.444, photo: "1633190449341-0c18791d6520",
    howToBegin: ["Reserve day-use and tubing online in summer", "Tube the gorge in the morning", "Swim at the quarry or eat in downtown Elora after"],
    meta: { driveMins: 90, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Wellington County" },
  },
  {
    key: "niagara-falls", title: "Niagara Falls: behind the falls", category: "travel", kind: "trip",
    summary: "Stand in tunnels behind the Horseshoe Falls, take the boat into the mist, then walk the Niagara Parkway. A classic for a reason.",
    tags: ["day-trip", "waterfall", "sightseeing"], costTier: 2, costText: "Attraction tickets + gas", timeText: "Full day", energy: "medium", social: "social",
    address: "6650 Niagara Pkwy, Niagara Falls, ON", website: "https://www.niagaraparks.com/visit/attractions/journey-behind-the-falls/", lat: 43.0796, lng: -79.0789, photo: "1763877506868-636dc8550fb2",
    howToBegin: ["Buy attraction tickets online", "Do the boat ride first, before lines build", "Stay for the evening illumination of the falls"],
    meta: { driveMins: 135, how: "Drive", length: "Full day", seasons: ALL, region: "Niagara" },
  },
  {
    key: "notl", title: "Niagara-on-the-Lake wine day", category: "travel", kind: "trip",
    summary: "A storybook town with dozens of wineries around it. Rent a bike, do a few tastings, and walk Queen Street. Book a designated driver or a tour.",
    tags: ["day-trip", "wine", "cycling", "small-town"], costTier: 2, costText: "Tastings + gas", timeText: "Full day", energy: "low", social: "social",
    address: "Queen St, Niagara-on-the-Lake, ON", website: "https://www.niagaraonthelake.com/wineries", lat: 43.255, lng: -79.071, photo: "1581630504140-9831ebc960a0",
    howToBegin: ["Pick 3 wineries close together", "Rent bikes or book a tour so no one drives after tastings", "End on Queen Street for dinner"],
    meta: { driveMins: 145, how: "Drive", length: "Full day", seasons: WARM, region: "Niagara" },
  },
  {
    key: "toronto-train", title: "Toronto by train for the day", category: "travel", kind: "trip",
    summary: "Skip the 401: VIA Rail runs from downtown London to Union Station in about two hours. Leave the car, see a game, a show or a neighbourhood, and nap on the way home.",
    tags: ["day-trip", "city", "train", "toronto"], costTier: 2, costText: "Train fare + food", timeText: "Full day", energy: "medium", social: "social",
    address: "Union Station, 65 Front St W, Toronto", website: "https://www.viarail.ca/en/explore-our-destinations/trains/ontario-and-quebec/london-to-toronto", lat: 43.6453, lng: -79.3806, photo: "1517935706615-2717063c2225",
    howToBegin: ["Book early for cheaper Escape fares", "Pick one neighbourhood (Kensington, Distillery, Queen West)", "Catch the last train home"],
    meta: { driveMins: 120, how: "Train", length: "Full day", seasons: ALL, region: "Toronto" },
  },
  {
    key: "toronto-island", title: "Toronto Island: ferry, beaches and skyline", category: "travel", kind: "trip",
    summary: "A 15-minute ferry from downtown Toronto to car-free islands with beaches, bike paths and the best skyline view in the country.",
    tags: ["day-trip", "beach", "cycling", "toronto"], costTier: 1, costText: "Ferry fare + gas or train", timeText: "Full day", energy: "medium", social: "social",
    address: "Jack Layton Ferry Terminal, 9 Queens Quay W, Toronto", website: "https://www.toronto.ca/explore-enjoy/parks-gardens-beaches/toronto-island-park/ferries-to-toronto-island-park", lat: 43.6205, lng: -79.378, photo: "1517090504586-fde19ea6066f",
    howToBegin: ["Buy ferry tickets online", "Rent bikes on Centre Island", "Stay for the sunset skyline from Ward's Island"],
    meta: { driveMins: 125, how: "Drive or train", length: "Full day", seasons: ["summer", "fall"], region: "Toronto" },
  },
  {
    key: "point-pelee", title: "Point Pelee: Canada's southern tip", category: "travel", kind: "trip",
    summary: "Walk to the southernmost point of mainland Canada, paddle the marsh boardwalk, and in fall watch thousands of monarch butterflies stop over.",
    tags: ["day-trip", "nature", "birding", "national-park"], costTier: 1, costText: "Park entry + gas", timeText: "Full day", energy: "medium", social: "either",
    address: "1118 Point Pelee Dr, Leamington, ON", website: "https://parks.canada.ca/pn-np/on/pelee/visit", lat: 41.937, lng: -82.515, photo: "1712951769416-65e25bb88894",
    howToBegin: ["Check the season dates (May birds, September monarchs)", "Take the shuttle to the Tip", "Walk the Marsh Boardwalk"],
    meta: { driveMins: 135, how: "Drive", length: "Full day", seasons: ["spring", "summer", "fall"], region: "Essex County" },
  },
  {
    key: "lake-erie-wine", title: "Lake Erie North Shore wineries", category: "travel", kind: "trip",
    summary: "Canada's southernmost wine region around Kingsville and Harrow: relaxed tasting rooms, lake views and fewer crowds than Niagara.",
    tags: ["day-trip", "wine", "food"], costTier: 2, costText: "Tastings + gas", timeText: "Full day", energy: "low", social: "social",
    address: "Kingsville, ON", website: "https://www.visitwindsoressex.com", lat: 42.039, lng: -82.739, photo: "1470337458703-46ad1756a187",
    howToBegin: ["Pick a designated driver", "Plan 3 wineries along County Rd 50", "Combine with Point Pelee"],
    meta: { driveMins: 140, how: "Drive", length: "Full day", seasons: WARM, region: "Essex County" },
  },
  {
    key: "long-point", title: "Long Point beach + Backus Mill", category: "travel", kind: "trip",
    summary: "A long, quiet Lake Erie sand spit with warm shallow water, plus the historic Backus Mill heritage village nearby in Port Rowan.",
    tags: ["day-trip", "beach", "lake-erie", "history"], costTier: 1, costText: "Park fee + gas", timeText: "Full day", energy: "low", social: "social",
    address: "350 Erie Blvd, Port Rowan, ON", website: "https://www.ontarioparks.ca/park/longpoint", lat: 42.5825, lng: -80.397, photo: "1713706017705-f384502b2b77",
    howToBegin: ["Reserve a day-use permit on summer weekends", "Pack lunch for the beach", "Stop at Backus Mill on the way home"],
    meta: { driveMins: 100, how: "Drive", length: "Full day", seasons: ["summer"], region: "Norfolk County" },
  },
  {
    key: "port-burwell", title: "Port Burwell: beach + lighthouse", category: "travel", kind: "trip",
    summary: "A sandy Lake Erie provincial park beach under an hour away, next to Canada's oldest wooden lighthouse. Quieter than Port Stanley.",
    tags: ["day-trip", "beach", "lake-erie"], costTier: 1, costText: "Park fee + gas", timeText: "Full day", energy: "low", social: "social",
    address: "Port Burwell Provincial Park, Port Burwell, ON", website: "https://www.ontarioparks.ca/park/portburwell", lat: 42.644, lng: -80.812, photo: "1713706017705-f384502b2b77",
    howToBegin: ["Check day-use availability", "Bring a beach umbrella", "Climb the lighthouse in town"],
    meta: { driveMins: 55, how: "Drive", length: "Full day", seasons: ["summer"], region: "Elgin County" },
  },
  {
    key: "springwater", title: "Springwater Forest old-growth walk", category: "travel", kind: "trip",
    summary: "One of the last old-growth Carolinian forests in Ontario, near Aylmer, with huge trees and easy trails around a pond.",
    tags: ["day-trip", "hiking", "nature", "free"], costTier: 0, costText: "Low cost", timeText: "Half day", energy: "medium", social: "either",
    address: "Springwater Conservation Area, Aylmer, ON", website: "https://www.catfishcreek.ca/conservation-areas/springwater-forest/", lat: 42.722, lng: -81.061, photo: "1653271330104-b1199c878b78",
    howToBegin: ["Check day-use details on the website", "Walk the forest trail loop", "Picnic by the pond"],
    meta: { driveMins: 40, how: "Drive", length: "Half day", seasons: WARM, region: "Elgin County" },
  },
  {
    key: "st-marys", title: "St. Marys: baseball hall + quarry", category: "travel", kind: "trip",
    summary: "A stone-built small town with the Canadian Baseball Hall of Fame, a river walk, and a swimmable old quarry in summer.",
    tags: ["day-trip", "small-town", "sports", "swimming"], costTier: 1, costText: "Small admission", timeText: "Half day", energy: "low", social: "either",
    address: "386 Church St S, St. Marys, ON", website: "https://www.londontourism.ca/canadian-baseball-hall-of-fame-and-museum", lat: 43.2593, lng: -81.1449, photo: "1656942319405-a1f771f1f3c8",
    howToBegin: ["Check museum hours (mostly warm months)", "Walk the river trail downtown", "Swim at the quarry in summer"],
    meta: { driveMins: 35, how: "Drive", length: "Half day", seasons: ["summer", "fall"], region: "Perth County" },
  },
  {
    key: "webster-falls", title: "Webster's + Tew's Falls", category: "travel", kind: "trip",
    summary: "Two of Hamilton's best waterfalls in Spencer Gorge, linked by a rim trail. Weekend visits need a reservation, so plan ahead.",
    tags: ["day-trip", "waterfall", "hiking"], costTier: 1, costText: "Reservation fee", timeText: "Half day", energy: "medium", social: "social",
    address: "Spencer Gorge Conservation Area, Greensville, ON", website: "https://conservationhamilton.ca/conservation-areas/spencer-gorge", lat: 43.277, lng: -79.9805, photo: "1712502647279-dfe334b40ae9",
    howToBegin: ["Book a time slot online", "Walk from Webster's to Tew's Falls", "Add Dundas Peak for the view"],
    meta: { driveMins: 100, how: "Drive", length: "Half day", seasons: WARM, region: "Hamilton" },
  },
  {
    key: "rbg", title: "Royal Botanical Gardens", category: "travel", kind: "trip",
    summary: "Canada's largest botanical garden: lilacs and rose gardens in late spring, marsh boardwalks and trails all year.",
    tags: ["day-trip", "gardens", "nature", "photography"], costTier: 2, costText: "Admission + gas", timeText: "Half day", energy: "low", social: "either",
    address: "680 Plains Rd W, Burlington, ON", website: "https://www.rbg.ca", lat: 43.2906, lng: -79.8776, photo: "1698147342403-944bc02f5378",
    howToBegin: ["Go in late May for the lilacs", "Walk Hendrie Park gardens", "Bring a camera"],
    meta: { driveMins: 100, how: "Drive", length: "Half day", seasons: ["spring", "summer"], region: "Hamilton" },
  },
  {
    key: "lion-safari", title: "African Lion Safari", category: "travel", kind: "trip",
    summary: "Drive your own car through big game reserves with lions, giraffes and rhinos, then do the boat cruise. Ridiculous and great.",
    tags: ["day-trip", "animals", "family-fun"], costTier: 3, costText: "Admission + gas", timeText: "Full day", energy: "low", social: "social",
    address: "1386 Cooper Rd, Hamilton, ON", website: "https://lionsafari.com", lat: 43.3226, lng: -80.178, photo: "1651663513258-1528b7b173d5",
    howToBegin: ["Buy tickets online for the season", "Use the safari bus if you love your car's paint", "Stay for the bird and elephant shows"],
    meta: { driveMins: 90, how: "Drive", length: "Full day", seasons: ["spring", "summer", "fall"], region: "Hamilton" },
  },
  {
    key: "wonderland", title: "Canada's Wonderland", category: "travel", kind: "trip",
    summary: "Ontario's big roller-coaster park in Vaughan, with Leviathan, Behemoth and a water park. Go on a weekday for shorter lines.",
    tags: ["day-trip", "theme-park", "thrills"], costTier: 3, costText: "Tickets + parking", timeText: "Full day", energy: "high", social: "social",
    address: "1 Canada's Wonderland Dr, Vaughan, ON", website: "https://www.sixflags.com/canadaswonderland", lat: 43.843, lng: -79.5395, photo: "1735046033168-b2dff0639c9c",
    howToBegin: ["Buy tickets online (cheaper than the gate)", "Ride the big coasters first", "Check for Halloween Haunt in fall"],
    meta: { driveMins: 160, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Greater Toronto" },
  },
  {
    key: "blue-mountain", title: "Blue Mountain weekend", category: "travel", kind: "trip",
    summary: "Ontario's biggest ski hill in winter, a mountain coaster, hiking and a pedestrian village in summer, plus Collingwood and Georgian Bay nearby.",
    tags: ["weekend", "skiing", "snowboarding", "hiking"], costTier: 3, costText: "Lift tickets + stay", timeText: "Weekend", energy: "high", social: "social",
    address: "190 Gord Canning Dr, The Blue Mountains, ON", website: "https://www.bluemountain.ca/things-to-do/the-village", lat: 44.5013, lng: -80.3108, photo: "1672425775397-7a29b4a3cf19",
    howToBegin: ["Split an Airbnb in Collingwood with friends", "Book lift tickets online ahead", "Do the Ridge Runner coaster at night"],
    meta: { driveMins: 165, how: "Drive", length: "Weekend", seasons: ALL, region: "Georgian Bay" },
  },
  {
    key: "sauble", title: "Sauble Beach", category: "travel", kind: "trip",
    summary: "An 11-km stretch of soft sand on Lake Huron with shallow water and big sunsets. A great overnight with friends.",
    tags: ["weekend", "beach", "lake-huron", "sunset"], costTier: 2, costText: "Gas + stay", timeText: "Weekend", energy: "low", social: "social",
    address: "Sauble Beach, ON", website: "https://www.destinationontario.com/en-ca/sauble-beach", lat: 44.632, lng: -81.268, photo: "1713706017705-f384502b2b77",
    howToBegin: ["Book a cottage or campsite early", "Arrive before noon for parking", "Stay for sunset on the beach"],
    meta: { driveMins: 160, how: "Drive", length: "Weekend", seasons: ["summer"], region: "Bruce Peninsula" },
  },
  {
    key: "bruce-grotto", title: "The Grotto, Bruce Peninsula", category: "travel", kind: "trip",
    summary: "Turquoise Georgian Bay water, white cliffs and a sea cave you can swim into. Parking must be reserved in advance in season.",
    tags: ["weekend", "hiking", "swimming", "national-park"], costTier: 2, costText: "Parking reservation + stay", timeText: "Weekend", energy: "high", social: "social",
    address: "Cyprus Lake, Bruce Peninsula National Park, ON", website: "https://parks.canada.ca/pn-np/on/bruce/activ/emplacements-locations/parking", lat: 45.2484, lng: -81.524, photo: "1782075387240-43795069f593",
    howToBegin: ["Reserve a parking time slot online (they sell out)", "Wear grippy shoes for the rocks", "Stay in Tobermory and add Flowerpot Island"],
    meta: { driveMins: 225, how: "Drive", length: "Weekend", seasons: ["summer", "fall"], region: "Bruce Peninsula" },
  },
  {
    key: "flowerpot", title: "Flowerpot Island boat trip", category: "travel", kind: "trip",
    summary: "Take a glass-bottom boat from Tobermory over 19th-century shipwrecks to an island with giant sea-stack 'flowerpots'.",
    tags: ["weekend", "boat", "hiking", "national-park"], costTier: 2, costText: "Boat ticket + stay", timeText: "Weekend", energy: "medium", social: "social",
    address: "Tobermory, ON", website: "https://parks.canada.ca/amnc-nmca/on/fathomfive/activ/flowerpot", lat: 45.2985, lng: -81.617, photo: "1565738846925-e1e300ce1617",
    howToBegin: ["Book the boat and island time ahead", "Pack water and lunch (no food on the island)", "Hike the loop to both flowerpots"],
    meta: { driveMins: 230, how: "Drive", length: "Weekend", seasons: ["summer", "fall"], region: "Bruce Peninsula" },
  },
];

/** Meta for the four trips already in LONDON_PLACES. */
// Toronto, two hours away by car or VIA Rail: the big-city day trip. Added Dec 20, 2026; each link
// is the attraction's own site (or the City of Toronto's page), photos are of the place itself.
const TO = (key: string, title: string, summary: string, tags: string[], costTier: 0 | 1 | 2 | 3, costText: string, address: string, website: string, lat: number, lng: number, photo: string, howToBegin: string[], seasons: Season[] = ALL): Trip => ({
  key, title, category: "travel", kind: "trip", summary, tags: ["day-trip", "toronto", "city", ...tags], costTier, costText, timeText: "Full day", energy: "medium", social: "social",
  address, website, lat, lng, photo, howToBegin,
  meta: { driveMins: 120, how: "Drive or train", length: "Full day", seasons, region: "Toronto" },
});

const TORONTO_TRIPS: Trip[] = [
  TO("cn-tower", "CN Tower: glass floor and the EdgeWalk", "Ride up 346 metres, stand on the glass floor, and if you're brave, walk the outside ledge on the EdgeWalk harness tour. Go at sunset for day and night views in one ticket.",
    ["views", "landmark", "thrills"], 2, "Tickets online; EdgeWalk extra", "290 Bremner Blvd, Toronto", "https://www.cntower.ca", 43.6426, -79.3871, "1788136775414-393567c97ab6",
    ["Book a timed ticket online for sunset", "Pair it with Ripley's Aquarium next door", "Take VIA Rail: it's a 10-minute walk from Union Station"]),
  TO("ripleys-aquarium", "Ripley's Aquarium of Canada", "Walk through an underwater tunnel with sharks and rays overhead, then the glowing jellyfish room. The late Friday Jazz nights are an easy date.",
    ["aquarium", "date", "indoor"], 2, "Timed tickets online", "288 Bremner Blvd, Toronto", "https://www.ripleys.com/attractions/ripleys-aquarium-of-canada", 43.6424, -79.386, "1510345578077-114529e37ba9",
    ["Buy a timed ticket online to skip the line", "Go on a weekday or a late-night adult evening", "Allow about two hours"]),
  TO("kensington-market", "Kensington Market wander", "Toronto's most colourful neighbourhood: vintage shops, tacos, empanadas, record stores and street murals packed into a few blocks. Pedestrian Sundays close the streets in summer.",
    ["food", "vintage", "neighbourhood", "walk"], 1, "Free to wander + snacks", "Kensington Ave & Augusta Ave, Toronto", "https://kensingtonmarket.to", 43.6545, -79.4005, "1641255122178-a5aa1f828ca7",
    ["Arrive hungry and graze: one snack per block", "Walk to Chinatown on Spadina after", "Go on the last Sunday of the month in summer for Pedestrian Sundays"], ["spring", "summer", "fall"]),
  TO("st-lawrence-market", "St. Lawrence Market + Old Town", "A 200-year-old food market: peameal bacon sandwiches, cheese, bakeries and an antique market on Sundays. Walk to the Distillery District after.",
    ["food", "market"], 1, "Free to wander + food", "93 Front St E, Toronto", "https://www.stlawrencemarket.com", 43.6487, -79.3716, "1625616257864-99f951b0b64b",
    ["Get a peameal bacon sandwich at Carousel Bakery", "Go Tuesday to Saturday (closed Sundays and Mondays, except the Sunday antique market)", "Walk 15 minutes east to the Distillery District"]),
  TO("casa-loma", "Casa Loma castle", "A real castle in midtown Toronto, with secret passages, towers you can climb and gardens. In fall and winter it hosts escape rooms and light shows.",
    ["castle", "history", "photos"], 2, "Tickets online", "1 Austin Terrace, Toronto", "https://casaloma.ca", 43.678, -79.4094, "1625616257448-fb5a25943809",
    ["Book tickets online", "Climb both towers for the skyline view", "Check the site for seasonal events like escape rooms"]),
  TO("rom", "Royal Ontario Museum", "Dinosaurs, a bat cave, ancient Egypt and the giant crystal wing. Friday night ROM after-hours events add music and drinks.",
    ["museum", "dinosaurs", "indoor"], 2, "Tickets online; some free evenings", "100 Queens Park, Toronto", "https://www.rom.on.ca", 43.6677, -79.3948, "1709251509047-5207b09eadbd",
    ["Check the site for free or reduced-price nights", "Start with the dinosaur gallery before it gets busy", "Walk through Yorkville or the U of T campus after"]),
  TO("ago", "Art Gallery of Ontario", "One of North America's big art museums, with a Frank Gehry wooden gallery, Canadian landscape painting and the Infinity Mirrors room. Under-26s can get a free annual pass.",
    ["art", "museum", "indoor"], 1, "Free for 25 and under with annual pass", "317 Dundas St W, Toronto", "https://ago.ca", 43.6536, -79.3925, "1557669973-a927e548e948",
    ["Ages 25 and under: get the free annual pass online first", "Book Infinity Mirrors time slots ahead", "Walk to Kensington Market, 10 minutes west"]),
  TO("blue-jays", "Blue Jays game at Rogers Centre", "Big-league baseball under the CN Tower. Cheap seats in the 500 level, hot dogs, and the roof opens on nice days. Easy by train from London.",
    ["sports", "baseball", "game-day", "friends"], 2, "Tickets from about $20", "1 Blue Jays Way, Toronto", "https://www.mlb.com/bluejays", 43.6414, -79.3894, "1564890350535-7bf6594aa2d5",
    ["Pick a weekend home game on the schedule", "Take VIA Rail: Rogers Centre is a 10-minute walk from Union", "Get there early for batting practice"], ["spring", "summer", "fall"]),
  TO("high-park", "High Park: cherry blossoms and trails", "Toronto's biggest park, with trails, a free zoo, Grenadier Pond, and in late April or early May, the famous cherry blossoms.",
    ["park", "nature", "free", "walk"], 0, "Free", "1873 Bloor St W, Toronto", "https://www.toronto.ca/explore-enjoy/parks-gardens-beaches/parks-forests/high-park/", 43.6465, -79.4637, "1636829504058-2315a3849412",
    ["Check the City's bloom updates for cherry blossom timing", "Take the subway to High Park station", "Visit the free animal paddocks"], ["spring", "summer", "fall"]),
];

export const DAY_TRIPS: Trip[] = [...BASE_TRIPS, ...TORONTO_TRIPS];

export const EXISTING_TRIP_META: Record<string, TripMeta> = {
  "ldn_port-stanley": { driveMins: 40, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Elgin County" },
  "ldn_grand-bend": { driveMins: 60, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Lambton County" },
  ldn_stratford: { driveMins: 50, how: "Drive", length: "Full day", seasons: ["spring", "summer", "fall"], region: "Perth County" },
  ldn_komoka: { driveMins: 20, how: "Drive", length: "Half day", seasons: ALL, region: "Middlesex County" },
};

export function tripMeta(id: string): TripMeta | undefined {
  return EXISTING_TRIP_META[id] ?? DAY_TRIPS.find((t) => `ldn_${t.key}` === id)?.meta ?? TRIPS_FROM_TORONTO.find((t) => `tor_${t.key}` === id)?.meta;
}

/** New day-trip photos for the existing trips, found by searching for the place itself. */
export const TRIP_PHOTO_FIX: Record<string, string> = {
  "ldn_port-stanley": "1723445899561-801fd24e4392",
  ldn_stratford: "1656942319405-a1f771f1f3c8",
};
