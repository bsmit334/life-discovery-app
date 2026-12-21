// Day trips and weekend trips from Toronto. Written Dec 20, 2026: each website is the attraction's
// own page or the official parks / tourism page. Drive times are rough, from downtown Toronto
// without traffic (add a lot for the Gardiner and the 401 at rush hour). GO Transit and VIA Rail
// options are named where they exist, because plenty of people in Toronto don't drive.
// Photos are the same Unsplash photos the London trips use where the place is the same.
import type { LondonPlace as Place } from "../london";
import type { Season, TripMeta } from "../trips";

const ALL: Season[] = ["spring", "summer", "fall", "winter"];
const WARM: Season[] = ["spring", "summer", "fall"];
type Trip = Place & { meta: TripMeta };

export const TORONTO_TRIPS: Trip[] = [
  {
    key: "trip-niagara-falls", title: "Niagara Falls by GO train", category: "travel", kind: "trip",
    summary: "The falls are a GO train ride away. Do Journey Behind the Falls, walk the Niagara Parkway, skip Clifton Hill (or don't).",
    tags: ["day-trip", "waterfall", "go-train", "classic"], costTier: 1, costText: "GO fare + attractions", timeText: "Full day", energy: "medium", social: "social",
    address: "Niagara Parks, Niagara Falls, ON", website: "https://www.niagaraparks.com", lat: 43.0796, lng: -79.0789, photo: "1763877506868-636dc8550fb2",
    howToBegin: ["Take the GO train from Union (weekends have the most trips)", "Book Journey Behind the Falls or the boat", "Walk the gorge trail before the crowds"],
    meta: { driveMins: 90, how: "GO train or drive", length: "Full day", seasons: ALL, region: "Niagara" },
  },
  {
    key: "trip-notl", title: "Niagara-on-the-Lake wine day", category: "travel", kind: "trip",
    summary: "A pretty lakeside town with dozens of wineries and the Shaw Festival. Rent bikes and ride between tastings.",
    tags: ["day-trip", "wine", "cycling", "theatre"], costTier: 2, costText: "Tastings + bike rental", timeText: "Full day", energy: "low", social: "social",
    address: "Niagara-on-the-Lake, ON", website: "https://www.niagaraonthelake.com/wineries", lat: 43.255, lng: -79.071, photo: "1581630504140-9831ebc960a0",
    howToBegin: ["Pick a designated driver, or rent bikes in town", "Book 2 or 3 tastings, not 6", "End with ice cream on Queen St"],
    meta: { driveMins: 80, how: "Drive", length: "Full day", seasons: WARM, region: "Niagara" },
  },
  {
    key: "trip-hamilton-falls", title: "Hamilton waterfalls: Webster's + Tew's Falls", category: "travel", kind: "trip",
    summary: "Hamilton has over 100 waterfalls. Webster's and Tew's in Spencer Gorge are the classic pair, with a lookout called the Dundas Peak.",
    tags: ["day-trip", "waterfall", "hiking"], costTier: 1, costText: "Parking reservation", timeText: "Half day", energy: "medium", social: "either",
    address: "Spencer Gorge, Hamilton, ON", website: "https://conservationhamilton.ca/conservation-areas/spencer-gorge", lat: 43.277, lng: -79.9805, photo: "1712502647279-dfe334b40ae9",
    howToBegin: ["Reserve parking online first (it's required on weekends)", "Walk Tew's to Dundas Peak", "Eat on Locke Street after"],
    meta: { driveMins: 60, how: "Drive", length: "Half day", seasons: WARM, region: "Hamilton" },
  },
  {
    key: "trip-rbg", title: "Royal Botanical Gardens", category: "travel", kind: "trip",
    summary: "Canada's biggest botanical garden, between Hamilton and Burlington: rose and lilac gardens, marsh boardwalks and 27 km of trails.",
    tags: ["day-trip", "gardens", "nature", "date-idea"], costTier: 1, costText: "Admission", timeText: "Half day", energy: "low", social: "either",
    address: "680 Plains Rd W, Burlington, ON", website: "https://www.rbg.ca", lat: 43.2906, lng: -79.8776, photo: "1698147342403-944bc02f5378",
    howToBegin: ["Go in May for lilacs or June for roses", "Walk the Cootes Paradise trails", "Bring a picnic"],
    meta: { driveMins: 50, how: "Drive", length: "Half day", seasons: WARM, region: "Hamilton / Burlington" },
  },
  {
    key: "trip-elora", title: "Elora Gorge + Elora Quarry", category: "travel", kind: "trip",
    summary: "Limestone cliffs, river tubing in summer and a swimmable old quarry, next to a small stone-built village.",
    tags: ["day-trip", "swimming", "tubing", "small-town"], costTier: 1, costText: "Day-use fee", timeText: "Full day", energy: "medium", social: "social",
    address: "Elora Gorge Conservation Area, Elora, ON", website: "https://www.grandriver.ca/elora-gorge", lat: 43.6745, lng: -80.444, photo: "1633190449341-0c18791d6520",
    howToBegin: ["Reserve day-use online in summer", "Rent a tube for the river", "Walk the village and the mill after"],
    meta: { driveMins: 90, how: "Drive", length: "Full day", seasons: ["summer", "fall"], region: "Wellington County" },
  },
  {
    key: "trip-st-jacobs", title: "St. Jacobs Farmers' Market", category: "travel", kind: "trip",
    summary: "A huge year-round farmers' market with Mennonite baking and the famous apple fritters, plus a village of shops.",
    tags: ["day-trip", "market", "food"], costTier: 1, costText: "Free to wander + snacks", timeText: "Full day", energy: "low", social: "social",
    address: "878 Weber St N, Woolwich, ON", website: "https://www.stjacobsmarket.com", lat: 43.5098, lng: -80.5435, photo: "1509440159596-0249088772ff",
    howToBegin: ["Go Thursday or Saturday", "Leave by 8 a.m. to beat the 401", "Apple fritters first"],
    meta: { driveMins: 100, how: "Drive", length: "Full day", seasons: ALL, region: "Waterloo Region" },
  },
  {
    key: "trip-blue-mountain", title: "Blue Mountain weekend", category: "travel", kind: "trip",
    summary: "Ontario's biggest ski resort, with a walkable village. Ski or snowboard in winter, mountain coaster, biking and the Scandinave Spa the rest of the year.",
    tags: ["weekend", "skiing", "spa", "friends"], costTier: 3, costText: "Lift tickets / lodging", timeText: "Weekend", energy: "high", social: "social",
    address: "Blue Mountain Village, The Blue Mountains, ON", website: "https://www.bluemountain.ca", lat: 44.5013, lng: -80.3108, photo: "1672425775397-7a29b4a3cf19",
    howToBegin: ["Split a condo with friends", "Book a beginner lesson if it's your first time", "End at the spa"],
    meta: { driveMins: 150, how: "Drive", length: "Weekend", seasons: ALL, region: "Georgian Bay" },
  },
  {
    key: "trip-pec", title: "Prince Edward County", category: "travel", kind: "trip",
    summary: "Wineries, cideries, farm stands and the Sandbanks dunes, all on an island in Lake Ontario. Best as a weekend.",
    tags: ["weekend", "wine", "beach", "food"], costTier: 2, costText: "Tastings + lodging", timeText: "Weekend", energy: "low", social: "social",
    address: "Picton, Prince Edward County, ON", website: "https://www.ontarioparks.ca/park/sandbanks", lat: 43.9997, lng: -77.1395, photo: "1581630504140-9831ebc960a0",
    howToBegin: ["Book a place early for summer", "Reserve a Sandbanks day-use permit", "Plan wineries by area, not by name"],
    meta: { driveMins: 150, how: "Drive", length: "Weekend", seasons: ["summer", "fall"], region: "Prince Edward County" },
  },
  {
    key: "trip-algonquin", title: "Algonquin Park: hike or paddle", category: "travel", kind: "trip",
    summary: "Lakes, moose and fall colours. Day-hike the trails along Highway 60, or rent a canoe for your first night on a lake.",
    tags: ["weekend", "canoeing", "camping", "fall-colours"], costTier: 2, costText: "Park permit + rentals", timeText: "Weekend", energy: "high", social: "social",
    address: "Highway 60 Corridor, Algonquin Park, ON", website: "https://www.algonquinpark.on.ca", lat: 45.5568, lng: -78.5904, photo: "1653271330104-b1199c878b78",
    howToBegin: ["Buy a day-use permit online", "Hike Lookout Trail or Track and Tower", "Go late September for colours"],
    meta: { driveMins: 210, how: "Drive", length: "Weekend", seasons: ["summer", "fall"], region: "Algonquin" },
  },
  {
    key: "trip-wasaga", title: "Wasaga Beach", category: "travel", kind: "trip",
    summary: "The world's longest freshwater beach, on Georgian Bay. Shallow warm water and sunsets.",
    tags: ["day-trip", "beach", "summer"], costTier: 1, costText: "Parking", timeText: "Full day", energy: "low", social: "social",
    address: "Wasaga Beach Provincial Park, Wasaga Beach, ON", website: "https://www.ontarioparks.ca/park/wasagabeach", lat: 44.5203, lng: -80.0159, photo: "1713706017705-f384502b2b77",
    howToBegin: ["Go on a weekday if you can", "Beach Area 1 is the busiest, try the others", "Stay for sunset"],
    meta: { driveMins: 120, how: "Drive", length: "Full day", seasons: ["summer"], region: "Georgian Bay" },
  },
  {
    key: "trip-bruce", title: "The Grotto + Flowerpot Island (Bruce Peninsula)", category: "travel", kind: "trip",
    summary: "Turquoise Georgian Bay water, a sea cave and the flowerpot rock pillars. Popular enough that parking must be booked.",
    tags: ["weekend", "hiking", "swimming", "bucket-list"], costTier: 2, costText: "Parking + boat", timeText: "Weekend", energy: "high", social: "social",
    address: "Bruce Peninsula National Park, Tobermory, ON", website: "https://parks.canada.ca/pn-np/on/bruce", lat: 45.2484, lng: -81.524, photo: "1782075387240-43795069f593",
    howToBegin: ["Book Cyprus Lake parking the day reservations open", "Book the Flowerpot boat too", "Bring water shoes"],
    meta: { driveMins: 270, how: "Drive", length: "Weekend", seasons: ["summer", "fall"], region: "Bruce Peninsula" },
  },
  {
    key: "trip-rattlesnake", title: "Rattlesnake Point cliffs", category: "travel", kind: "trip",
    summary: "Escarpment lookouts and rock climbing in Milton, 45 minutes from downtown. Easy hiking, big views.",
    tags: ["day-trip", "hiking", "climbing", "escarpment"], costTier: 1, costText: "Reservation + parking", timeText: "Half day", energy: "medium", social: "either",
    address: "Rattlesnake Point Conservation Area, Milton, ON", website: "https://www.conservationhalton.ca/park/rattlesnake-point/", lat: 43.4693, lng: -79.9113, photo: "1653271330104-b1199c878b78",
    howToBegin: ["Reserve your visit online first", "Walk the lookout loop", "Add Crawford Lake next door"],
    meta: { driveMins: 50, how: "Drive", length: "Half day", seasons: WARM, region: "Halton" },
  },
  {
    key: "trip-stratford", title: "Stratford Festival", category: "travel", kind: "trip",
    summary: "World-class theatre two hours west, with a walkable downtown on the river. Look for the cheaper under-30 tickets.",
    tags: ["day-trip", "theatre", "small-town"], costTier: 2, costText: "Ticket", timeText: "Full day", energy: "low", social: "social",
    address: "55 Queen St, Stratford, ON", website: "https://www.stratfordfestival.ca", lat: 43.3758, lng: -80.9817, photo: "1656942319405-a1f771f1f3c8",
    howToBegin: ["Pick a matinee so you can drive home", "Check for under-30 pricing", "Walk the river before the show"],
    meta: { driveMins: 120, how: "Drive", length: "Full day", seasons: ["spring", "summer", "fall"], region: "Perth County" },
  },
  {
    key: "trip-wonderland", title: "Canada's Wonderland", category: "travel", kind: "trip",
    summary: "The big roller-coaster park just north of the city, plus Splash Works in summer and Halloween Haunt in the fall.",
    tags: ["day-trip", "theme-park", "friends", "adrenaline"], costTier: 2, costText: "Day ticket (buy online)", timeText: "Full day", energy: "high", social: "social",
    address: "1 Canada's Wonderland Dr, Vaughan, ON", website: "https://www.sixflags.com/canadaswonderland", lat: 43.843, lng: -79.5395, photo: "1735046033168-b2dff0639c9c",
    howToBegin: ["Buy tickets online for less", "Ride Leviathan first, before the lines", "Go on a weekday"],
    meta: { driveMins: 35, how: "Drive or TTC + bus", length: "Full day", seasons: ["spring", "summer", "fall"], region: "Vaughan" },
  },
  {
    key: "trip-montreal", title: "Montreal by train for a weekend", category: "travel", kind: "trip",
    summary: "VIA Rail gets you downtown in about five hours. Bagels, Old Montreal, Mount Royal and a different city's nightlife.",
    tags: ["weekend", "train", "city-break", "food"], costTier: 2, costText: "Train + hotel", timeText: "Weekend", energy: "medium", social: "social",
    address: "Gare Centrale, Montreal, QC", website: "https://www.viarail.ca", lat: 45.5003, lng: -73.5669, photo: "1517935706615-2717063c2225",
    howToBegin: ["Book VIA early for cheap Escape fares", "Stay near the Plateau", "Climb Mount Royal on day two"],
    meta: { driveMins: 330, how: "Train", length: "Weekend", seasons: ALL, region: "Quebec" },
  },
  {
    key: "trip-ottawa", title: "Ottawa for a weekend", category: "travel", kind: "trip",
    summary: "Parliament, free national museums, ByWard Market and, in winter, skating the Rideau Canal. About four and a half hours by train.",
    tags: ["weekend", "train", "museums", "skating"], costTier: 2, costText: "Train + hotel", timeText: "Weekend", energy: "medium", social: "social",
    address: "Ottawa, ON", website: "https://ottawatourism.ca", lat: 45.4215, lng: -75.6972, photo: "1517935706615-2717063c2225",
    howToBegin: ["Book VIA early", "Check if the canal skateway is open (Jan–Feb)", "Get a BeaverTail"],
    meta: { driveMins: 270, how: "Train", length: "Weekend", seasons: ALL, region: "Ottawa" },
  },
  {
    key: "trip-london", title: "London, Ontario by train", category: "travel", kind: "trip",
    summary: "VIA gets you to downtown London in about two hours: the Thames Valley Parkway, Covent Garden Market and a Knights game.",
    tags: ["day-trip", "train", "city-break"], costTier: 1, costText: "Train fare", timeText: "Full day", energy: "low", social: "either",
    address: "VIA Rail station, 205 York St, London, ON", website: "https://www.viarail.ca", lat: 42.9815, lng: -81.2463, photo: "1517935706615-2717063c2225",
    howToBegin: ["Book a morning train", "Switch the app to London to plan the day", "Catch the evening train home"],
    meta: { driveMins: 120, how: "Train", length: "Full day", seasons: ALL, region: "Southwestern Ontario" },
  },
];
