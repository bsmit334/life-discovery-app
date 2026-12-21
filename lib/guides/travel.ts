// Big trips worth planning from London, Ontario. Written Dec 2026. Budgets are rough
// per-person estimates in CAD for a mid-range trip sharing a room (flights + stay + food + fun);
// prices move a lot with season, so the guide links to official sites instead of quoting fares.
// Photos are Unsplash photos of the actual place, found by searching for it.
import type { BigTrip } from "./types";

const ADVISORY = (country: string, slug: string) => ({ label: `Government of Canada travel advice: ${country}`, url: `https://travel.gc.ca/destinations/${slug}` });
const PASSPORT = { label: "Canadian passports (apply or renew)", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports.html" };
const FROM_LONDON_US = "Fly from Toronto Pearson (YYZ, about 2 h away) or Detroit (DTW, about 2 h 15 min). Detroit is often cheaper for US flights; you need a passport to cross by car.";
const FROM_LONDON_SUN = "Fly from Toronto Pearson (YYZ). London's own airport (YXU) often has seasonal winter flights to sun spots, so check it first.";

function trip(t: Omit<BigTrip, "kind" | "category" | "energy" | "social" | "costTier" | "timeText" | "costText"> & Partial<Pick<BigTrip, "energy" | "costTier">>): BigTrip {
  return {
    kind: "bigtrip",
    category: "travel",
    energy: t.energy ?? "medium",
    social: "social",
    costTier: t.costTier ?? 3,
    costText: t.budget,
    timeText: t.days,
    ...t,
  };
}

export const BIG_TRIPS: BigTrip[] = [
  trip({
    id: "gd_trip-miami", title: "Miami: South Beach + Wynwood", place: "Miami, Florida, USA", days: "4–5 days", budget: "$1,500–2,200", bestTime: "Nov–Apr", flight: "~3 h from YYZ",
    summary: "Art Deco beach strip, street art in Wynwood, Cuban coffee in Little Havana and nights that start late. The easiest warm escape in winter.",
    photos: ["1589083130544-0d6a2926e519", "1514214246283-d427a95c5d2f"], tags: ["big-trip", "florida", "beach", "nightlife", "city"],
    facts: [["Getting there", FROM_LONDON_US], ["Getting around", "Walk South Beach; use the free Miami Beach trolley, rideshare or rent a car for day trips."], ["Entry", "Canadian passport. No visa for tourist stays."], ["Money", "US dollars. Budget for tips (18–20%) and resort fees."]],
    sections: [
      { heading: "A 5-day plan", ordered: true, items: ["Day 1: Land, check in near South Beach, sunset walk on Ocean Drive.", "Day 2: Beach morning at Lummus Park, Art Deco walking tour, dinner on Española Way.", "Day 3: Wynwood Walls street art, lunch in the Design District, rooftop drinks downtown.", "Day 4: Little Havana: Calle Ocho, Cuban coffee and Domino Park. Evening in Brickell.", "Day 5: Day trip to the Everglades for an airboat ride, or Key Biscayne beaches before your flight."] },
      { heading: "Save money", items: ["Fly mid-week and book 6–10 weeks out.", "Stay in North Beach or Mid-Beach, not right on Ocean Drive.", "Eat at Cuban ventanitas (walk-up windows) for cheap, excellent food.", "Spring break (March) is loud and pricey; go in early December or late April instead."] },
      { heading: "Pack", items: ["Passport", "Reef-safe sunscreen", "One going-out outfit", "A light layer for very cold air conditioning"] },
    ],
    links: [{ label: "Official Miami tourism", url: "https://www.miamiandbeaches.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Check your passport is valid for the whole trip", "Pick dates and set a fare alert from YYZ and DTW", "Book a stay in Miami Beach", "Plan one day each for Wynwood and Little Havana"],
  }),
  trip({
    id: "gd_trip-orlando", title: "Orlando: theme parks done right", place: "Orlando, Florida, USA", days: "5–6 days", budget: "$2,000–3,000", bestTime: "Jan–Feb, Sep–Nov", flight: "~2 h 45 min from YYZ",
    summary: "Walt Disney World, Universal's Epic Universe, Islands of Adventure and warm weather in January. Best with a group and a real plan for lines.",
    photos: ["1597466599360-3b9775841aec", "1758464642918-47f7d0364396"], tags: ["big-trip", "florida", "theme-park", "thrills", "friends"], energy: "high",
    facts: [["Getting there", FROM_LONDON_US], ["Getting around", "Rent a car, or stay on-property and use park transportation."], ["Entry", "Canadian passport. No visa for tourist stays."], ["Tickets", "Buy park tickets online ahead; prices change by date."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Arrive, groceries, pool, Disney Springs for dinner.", "Day 2: Universal Epic Universe (book this first, it's the newest).", "Day 3: Islands of Adventure: Hagrid's coaster and VelociCoaster at opening.", "Day 4: Rest day: a springs swim at Blue Spring or Wekiwa Springs State Park.", "Day 5: Magic Kingdom for the fireworks, or EPCOT's food and drink festival in fall.", "Day 6: Kennedy Space Center day trip (about 1 h east) on your way out."] },
      { heading: "Beat the lines", items: ["Arrive 45 minutes before opening and ride the biggest ride first.", "Use the official park apps for wait times and paid line-skip passes.", "Go mid-week, and avoid March Break and Christmas week."] },
      { heading: "Save money", items: ["Split a vacation rental with a kitchen in Kissimmee.", "Pack refillable water bottles (parks give free ice water at quick-service spots).", "Choose 3–4 park days, not 6; parks are tiring."] },
    ],
    links: [{ label: "Official Orlando tourism", url: "https://www.visitorlando.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Choose which parks you care about most", "Price tickets for your dates", "Book a shared rental with friends", "Set phone alarms for park opening"],
  }),
  trip({
    id: "gd_trip-keys", title: "Florida Keys road trip to Key West", place: "Florida Keys, USA", days: "5–7 days", budget: "$1,900–2,800", bestTime: "Dec–May", flight: "~3 h to Miami",
    summary: "Fly into Miami, rent a car and drive the Overseas Highway across 42 bridges to Key West: snorkelling, sunsets and key lime pie.",
    photos: ["1787817718659-284271076a2f", "1782498270999-41096e312619"], tags: ["big-trip", "florida", "road-trip", "snorkelling", "beach"],
    facts: [["Getting there", "Fly to Miami (MIA) or Fort Lauderdale (FLL), then a ~4 h drive to Key West."], ["Getting around", "Car for the drive; bikes in Key West."], ["Entry", "Canadian passport."], ["Book early", "Key West hotels fill up in winter."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Land in Miami, drive to Key Largo, snorkel at John Pennekamp Coral Reef State Park.", "Day 2: Islamorada: kayak the mangroves, feed tarpon at Robbie's.", "Day 3: Drive the Seven Mile Bridge to Bahia Honda State Park beach.", "Day 4: Key West: bike Old Town, Hemingway Home, Mallory Square sunset.", "Day 5: Boat day: Dry Tortugas National Park ferry or a reef snorkel trip.", "Day 6: Drive back to Miami with a stop for key lime pie."] },
      { heading: "Tips", items: ["Drive the highway in daylight to see the water.", "Book the Dry Tortugas ferry weeks ahead.", "Mile markers (MM) are how locals give directions."] },
    ],
    links: [{ label: "Official Florida Keys tourism", url: "https://fla-keys.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Price a one-way-free car rental from Miami", "Book Key West nights first", "Reserve a snorkel or Dry Tortugas trip", "Plan stops by mile marker"],
  }),
  trip({
    id: "gd_trip-clearwater", title: "Clearwater + St. Pete beach week", place: "Tampa Bay, Florida, USA", days: "5–7 days", budget: "$1,400–2,100", bestTime: "Mar–May, Oct–Nov", flight: "~2 h 45 min from YYZ",
    summary: "Some of America's best white-sand beaches, calm Gulf water, sunsets every night and a big Canadian crowd. Relaxed and great value.",
    photos: ["1685548099333-f380bcb00675", "1616589901198-4083b9c3a0ec"], tags: ["big-trip", "florida", "beach", "relaxing"], energy: "low", costTier: 2,
    facts: [["Getting there", "Fly to Tampa (TPA); Sunwing, WestJet and Air Canada fly there from Toronto."], ["Getting around", "Car, or the Jolley Trolley along the beaches."], ["Entry", "Canadian passport."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Arrive, sunset at Pier 60 in Clearwater.", "Day 2: Caladesi Island by ferry for a quiet natural beach.", "Day 3: St. Pete: the Dalí Museum and the St. Pete Pier.", "Day 4: Paddleboard with dolphins, seafood in John's Pass.", "Day 5: Tampa: Ybor City Cuban sandwiches, or a Lightning game in winter.", "Day 6: Last beach morning at Fort De Soto Park."] },
      { heading: "Tips", items: ["Stay on Clearwater Beach or St. Pete Beach to walk to the sand.", "Hurricane season is June–November; buy travel insurance."] },
    ],
    links: [{ label: "Official St. Pete/Clearwater tourism", url: "https://www.visitstpeteclearwater.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Set a fare alert to Tampa", "Pick a beach hotel or condo", "Book one ferry or boat trip", "Plan a Tampa day"],
  }),
  trip({
    id: "gd_trip-tulum", title: "Cancún, Tulum + Mayan ruins", place: "Riviera Maya, Mexico", days: "7 days", budget: "$1,600–2,600", bestTime: "Dec–Apr", flight: "~4 h from YYZ",
    summary: "Caribbean beaches, cenote swims, cliffside ruins in Tulum and Chichén Itzá. Skip the all-inclusive bubble for at least a few days.",
    photos: ["1665618980645-ca9cd5e68508", "1650367317854-3547f4ab7583"], tags: ["big-trip", "mexico", "beach", "history", "swimming"],
    facts: [["Getting there", FROM_LONDON_SUN + " Fly into Cancún (CUN); Tulum (TQO) also has flights."], ["Getting around", "ADO buses are cheap and comfortable; colectivo vans run along the coast; rent a car for cenotes."], ["Entry", "Canadian passport. Keep your immigration record handy for departure."], ["Money", "Mexican pesos; pay in pesos, not dollars, for better prices."]],
    sections: [
      { heading: "A 7-day plan", ordered: true, items: ["Days 1–2: Cancún or Playa del Carmen: beach, Isla Mujeres ferry and golf cart loop.", "Day 3: Bus to Tulum. Afternoon at the Tulum ruins above the sea.", "Day 4: Cenote day: Dos Ojos, Gran Cenote, or Casa Cenote by bike.", "Day 5: Early start for Chichén Itzá (beat the heat and the tour buses), swim at Ik Kil cenote.", "Day 6: Valladolid colonial town, or Sian Ka'an biosphere boat tour.", "Day 7: Last swim, back to Cancún airport."] },
      { heading: "Stay safe and smart", items: ["Use official taxis or pre-booked transfers from the airport.", "Drink bottled or filtered water.", "Read the Government of Canada advisory for Quintana Roo before you book.", "Seaweed (sargassum) can hit some beaches in summer; check reports."] },
    ],
    links: [{ label: "Visit Mexico (official tourism)", url: "https://www.visitmexico.com" }, ADVISORY("Mexico", "mexico"), PASSPORT],
    steps: ["Read the Mexico travel advisory", "Book flights to Cancún", "Split nights between the coast and Tulum", "Pre-book a Chichén Itzá early entry"],
  }),
  trip({
    id: "gd_trip-cdmx", title: "Mexico City: food capital week", place: "Mexico City, Mexico", days: "5–6 days", budget: "$1,400–2,100", bestTime: "Oct–Apr", flight: "~4 h 30 min from YYZ",
    summary: "Tacos al pastor at 1 a.m., world-class museums, Frida Kahlo's house, Teotihuacán pyramids at sunrise and lucha libre. A huge, friendly, walkable city.",
    photos: ["1787581078174-8df3b2487f19", "1580934738416-ad531f2920f7"], tags: ["big-trip", "mexico", "food", "city", "museums", "history"], costTier: 2,
    facts: [["Getting there", "Direct flights from Toronto Pearson to MEX."], ["Getting around", "Rideshare apps and the Metro are cheap; stay in Roma or Condesa to walk."], ["Entry", "Canadian passport."], ["Altitude", "2,240 m. Take it easy and drink water the first day."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Roma and Condesa: parks, cafés, a taco crawl.", "Day 2: Centro Histórico: Zócalo, Templo Mayor, Palacio de Bellas Artes.", "Day 3: Chapultepec: National Museum of Anthropology (give it 3 hours).", "Day 4: Coyoacán: Frida Kahlo Museum (book tickets ahead) and the market.", "Day 5: Teotihuacán pyramids early, or a hot-air balloon at sunrise.", "Day 6: Xochimilco boats with friends, lucha libre at night."] },
      { heading: "Eat this", items: ["Tacos al pastor", "Tlacoyos from a street stand", "Chilaquiles for breakfast", "Churros at El Moro", "Mezcal tasting"] },
    ],
    links: [{ label: "Visit Mexico (official tourism)", url: "https://www.visitmexico.com" }, ADVISORY("Mexico", "mexico"), PASSPORT],
    steps: ["Book Frida Kahlo Museum tickets early", "Stay in Roma Norte or Condesa", "Plan a sunrise at Teotihuacán", "Make a list of taco spots"],
  }),
  trip({
    id: "gd_trip-vallarta", title: "Puerto Vallarta: beach town + jungle", place: "Puerto Vallarta, Mexico", days: "6–7 days", budget: "$1,500–2,300", bestTime: "Nov–Apr", flight: "~5 h from YYZ",
    summary: "A real Mexican town on a big bay, with a seaside boardwalk, jungle waterfalls, boat-only beaches and whale watching in winter.",
    photos: ["1645556655631-9764270324fa", "1772065255160-60d98e8d7fb2"], tags: ["big-trip", "mexico", "beach", "hiking", "whales"],
    facts: [["Getting there", FROM_LONDON_SUN + " Fly into PVR."], ["Getting around", "Local buses and taxis; water taxis to the southern beaches."], ["Entry", "Canadian passport."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Walk the Malecón at sunset.", "Day 2: Zona Romántica: Los Muertos beach and the pier.", "Day 3: Water taxi to Yelapa, hike to the waterfall.", "Day 4: Whale watching (Dec–Mar) or snorkel at Los Arcos.", "Day 5: Sayulita surf town day trip.", "Day 6: Botanical garden, then a last taco night."] },
      { heading: "Tips", items: ["Bring cash for water taxis.", "Whale season is roughly December to March.", "Read the Jalisco advisory before you go."] },
    ],
    links: [{ label: "Official Puerto Vallarta tourism", url: "https://visitpuertovallarta.com" }, ADVISORY("Mexico", "mexico"), PASSPORT],
    steps: ["Pick whale season if you can", "Book a stay in Zona Romántica", "Plan a Yelapa day", "Learn a few Spanish phrases"],
  }),
  trip({
    id: "gd_trip-oaxaca", title: "Oaxaca: mole, mezcal and markets", place: "Oaxaca, Mexico", days: "5–6 days", budget: "$1,500–2,200", bestTime: "Oct–Mar (Day of the Dead, late Oct–Nov 2)", flight: "~6–7 h via Mexico City",
    summary: "Colourful colonial streets, seven kinds of mole, mezcal distilleries, the Monte Albán ruins and the petrified waterfalls of Hierve el Agua.",
    photos: ["1763824951292-b082ea414774", "1660670173026-ec491dd3dd1a"], tags: ["big-trip", "mexico", "food", "culture", "history"], costTier: 2,
    facts: [["Getting there", "Fly via Mexico City to Oaxaca (OAX)."], ["Getting around", "Walkable centre; tours or a driver for day trips."], ["Entry", "Canadian passport."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Wander the Zócalo and Santo Domingo church.", "Day 2: Mercado 20 de Noviembre smoke-filled meat aisle, a cooking class.", "Day 3: Monte Albán ruins in the morning.", "Day 4: Hierve el Agua, a mezcal distillery and the giant Tule tree.", "Day 5: Weaving village of Teotitlán del Valle.", "Day 6: Rooftop dinner, chocolate shopping."] },
      { heading: "Tips", items: ["Day of the Dead is magical and very busy: book months ahead.", "Take a cooking class; you'll make mole from scratch."] },
    ],
    links: [{ label: "Visit Mexico (official tourism)", url: "https://www.visitmexico.com" }, ADVISORY("Mexico", "mexico"), PASSPORT],
    steps: ["Decide if you want Day of the Dead dates", "Book a cooking class", "Plan the Hierve el Agua day", "Budget for mezcal and textiles"],
  }),
  trip({
    id: "gd_trip-toronto-weekend", title: "Toronto weekend without a car", place: "Toronto, Ontario", days: "2–3 days", budget: "$350–700", bestTime: "Year-round (May–Oct for patios and the Island)", flight: "No flight: about 2 h by VIA Rail from London",
    summary: "Take the train, drop your bag near Union Station and do Toronto on foot and by subway: markets, a game or a show, a castle, the Island and late-night food in Chinatown.",
    photos: ["1509118796018-30cc4ce216f1", "1625616257864-99f951b0b64b", "1641255122178-a5aa1f828ca7"], tags: ["big-trip", "toronto", "city", "weekend", "food", "nightlife"], costTier: 2,
    facts: [["Getting there", "VIA Rail from London to Union Station, about 2 hours. Book early for cheaper fares, or drive and park once."], ["Getting around", "Walk, TTC subway and streetcars. Tap a credit card or phone to pay."], ["Where to stay", "Downtown near King or Queen West, or a cheaper hotel near a subway stop."], ["Budget", "$350–700 per person for 2 nights sharing a room."]],
    sections: [
      { heading: "A 3-day plan", ordered: true, items: [
        "Friday: Morning train. Peameal bacon sandwich at St. Lawrence Market, wander the Distillery District, then a Leafs, Raptors or Jays game, or a show in the Entertainment District.",
        "Saturday: Kensington Market and Chinatown for lunch, the AGO (free under 26 with the annual pass), then a sunset CN Tower visit. Late night on Ossington or Queen West.",
        "Sunday: Brunch, then the Toronto Island ferry in summer or Casa Loma in winter. Afternoon train home.",
      ] },
      { heading: "Save money", items: ["Book VIA Escape fares weeks ahead.", "Ages 25 and under: the AGO annual pass is free.", "Buy a CityPASS only if you'll do 3+ paid attractions.", "Eat in Chinatown and Kensington: cheap and excellent."] },
      { heading: "Pack", items: ["Comfortable walking shoes", "A layer for the wind off the lake", "Your phone or a tap card for the TTC"] },
    ],
    links: [{ label: "Official Toronto tourism", url: "https://www.destinationtoronto.com" }, { label: "VIA Rail: London to Toronto", url: "https://www.viarail.ca/en/explore-our-destinations/trains/ontario-and-quebec/london-to-toronto" }, { label: "Toronto Island ferry", url: "https://www.toronto.ca/explore-enjoy/parks-gardens-beaches/toronto-island-park/ferries-to-toronto-island-park" }],
    steps: ["Pick a weekend and book the train", "Book one anchor: a game, a show or a concert", "Book a stay near a subway stop", "Plan one neighbourhood per half day"],
  }),
  trip({
    id: "gd_trip-nyc", title: "New York City long weekend", place: "New York, USA", days: "4 days", budget: "$1,200–2,000", bestTime: "Apr–Jun, Sep–Dec", flight: "~1 h 30 min from YYZ (or train/bus)",
    summary: "Central Park, a Broadway show, pizza slices, the High Line and a skyline view from a rooftop. Easy to do on a long weekend.",
    photos: ["1496588152823-86ff7695e68f", "1568515387631-8b650bbcdb90"], tags: ["big-trip", "city", "shows", "food", "museums"], energy: "high",
    facts: [["Getting there", "Fly YYZ or Billy Bishop (YTZ) to LGA/JFK/EWR; Amtrak from Toronto is slow but scenic."], ["Getting around", "Subway (tap your card or phone at the gate) and walking."], ["Entry", "Canadian passport."]],
    sections: [
      { heading: "A 4-day plan", ordered: true, items: ["Day 1: Midtown: Times Square at night, a Broadway show (TKTS booth for same-day deals).", "Day 2: Central Park by bike, The Met, Upper West Side.", "Day 3: Walk the Brooklyn Bridge to DUMBO, pizza in Brooklyn, sunset from a rooftop.", "Day 4: High Line, Chelsea Market, Greenwich Village."] },
      { heading: "Save money", items: ["Stay in Queens or Brooklyn near a subway line.", "Free: Staten Island Ferry for Statue of Liberty views.", "Check the TodayTix app for show lotteries."] },
    ],
    links: [{ label: "Official NYC tourism", url: "https://www.nyctourism.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Pick a show and enter lotteries", "Book a stay near a subway line", "Make a pizza and bagel list", "Plan one neighbourhood per day"],
  }),
  trip({
    id: "gd_trip-nashville", title: "Nashville road trip", place: "Nashville, Tennessee, USA", days: "4 days", budget: "$900–1,500", bestTime: "Apr–Jun, Sep–Oct", flight: "~9 h drive (or fly from YYZ/DTW)",
    summary: "Live music on every corner of Broadway, hot chicken, the Grand Ole Opry and a road trip through four states with friends.",
    photos: ["1776005907600-8b327adc3366", "1620785692226-cdcc1810a38a"], tags: ["big-trip", "road-trip", "music", "nightlife", "food"], costTier: 2, energy: "high",
    facts: [["Getting there", "About 9 h drive via Detroit (split it with a stop in Louisville), or fly."], ["Entry", "Canadian passport at the border."], ["Getting around", "Walk downtown; rideshare elsewhere."]],
    sections: [
      { heading: "A 4-day plan", ordered: true, items: ["Day 1: Drive down, stop in Louisville for bourbon trail history.", "Day 2: Broadway honky-tonks (free live music, tip the band), Country Music Hall of Fame.", "Day 3: Hot chicken lunch, Ryman Auditorium tour, Grand Ole Opry show at night.", "Day 4: East Nashville brunch, drive home."] },
      { heading: "Tips", items: ["Split gas and a rental house with 3–4 friends.", "Bring cash for tips at bars with live bands."] },
    ],
    links: [{ label: "Official Nashville tourism", url: "https://www.visitmusiccity.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Find 3 friends to split gas and a house", "Book Opry tickets", "Plan a stop on the way down", "Make a playlist"],
  }),
  trip({
    id: "gd_trip-chicago", title: "Chicago by car", place: "Chicago, Illinois, USA", days: "3–4 days", budget: "$700–1,300", bestTime: "May–Oct", flight: "~6 h drive",
    summary: "Architecture boat tours, deep-dish pizza, the Bean, a Cubs game at Wrigley Field and Lake Michigan beaches. The best big city you can drive to.",
    photos: ["1494522855154-9297ac14b55f", "1477959858617-67f85cf4f1df"], tags: ["big-trip", "road-trip", "city", "sports", "food"], costTier: 2,
    facts: [["Getting there", "About 6 h via Sarnia/Port Huron or Detroit."], ["Getting around", "The 'L' trains and walking; park the car for the weekend."], ["Entry", "Canadian passport."]],
    sections: [
      { heading: "A 3-day plan", ordered: true, items: ["Day 1: Drive, then Millennium Park and the Bean at sunset.", "Day 2: Chicago Architecture Center river cruise, deep-dish lunch, Art Institute.", "Day 3: Cubs game at Wrigley (Apr–Sep) or a lakefront bike ride, then drive home."] },
      { heading: "Tips", items: ["Hotel parking is expensive; use a parking app to pre-book a garage.", "Summer weekends have free festivals in Grant Park."] },
    ],
    links: [{ label: "Official Chicago tourism", url: "https://www.choosechicago.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Check the Cubs schedule", "Book the architecture river cruise", "Pre-book parking", "Pick a deep-dish spot"],
  }),
  trip({
    id: "gd_trip-vegas", title: "Las Vegas + Grand Canyon", place: "Nevada + Arizona, USA", days: "5 days", budget: "$1,500–2,500", bestTime: "Mar–May, Sep–Nov", flight: "~5 h from YYZ",
    summary: "Shows, pools and the Strip at night, then a road trip to Hoover Dam and the Grand Canyon's South Rim or Zion.",
    photos: ["1772314323794-1480138dd3f9", "1605833556294-ea5c7a74f57d"], tags: ["big-trip", "city", "nightlife", "hiking", "road-trip"], energy: "high",
    facts: [["Getting there", "Direct flights from Toronto to LAS."], ["Getting around", "Walk the Strip; rent a car for the canyon."], ["Entry", "Canadian passport."], ["Age", "Must be 21+ to gamble or drink in the US."]],
    sections: [
      { heading: "A 5-day plan", ordered: true, items: ["Day 1: Strip walk at night, Bellagio fountains.", "Day 2: Pool day, a big show (Cirque, a residency, or comedy).", "Day 3: Drive to the Grand Canyon South Rim (~4.5 h) via Hoover Dam; sunset at Mather Point.", "Day 4: Hike part of Bright Angel Trail at sunrise, drive back.", "Day 5: Fremont Street downtown, fly home."] },
      { heading: "Tips", items: ["Check hotel resort fees before booking.", "Summer is over 40 °C; don't hike midday.", "Buy an America the Beautiful pass if you'll visit 3+ national parks."] },
    ],
    links: [{ label: "Official Las Vegas tourism", url: "https://www.visitlasvegas.com" }, ADVISORY("United States", "united-states"), PASSPORT],
    steps: ["Pick your must-see show", "Book a car for the canyon days", "Reserve a Grand Canyon stay", "Pack sunscreen and a hat"],
  }),
  trip({
    id: "gd_trip-punta-cana", title: "Punta Cana all-inclusive (with adventures)", place: "Punta Cana, Dominican Republic", days: "7 days", budget: "$1,400–2,400", bestTime: "Dec–Apr", flight: "~4 h from YYZ or YXU",
    summary: "The classic Canadian winter week: white sand, turquoise water and an all-inclusive, plus a catamaran day, Saona Island and ziplining to make it memorable.",
    photos: ["1781901340491-4b7220d28f2f", "1705507972578-78537a2dda73"], tags: ["big-trip", "beach", "all-inclusive", "friends"], energy: "low",
    facts: [["Getting there", FROM_LONDON_SUN], ["Entry", "Canadian passport; fill in the free eTicket form online before you fly."], ["Money", "US dollars widely accepted; bring small bills for tips."]],
    sections: [
      { heading: "Make it more than the pool", items: ["Saona Island catamaran day with a natural pool stop.", "Zipline or buggy tour inland.", "Snorkel the reef off Bávaro.", "Hoyo Azul cenote at Scape Park."] },
      { heading: "Choosing an all-inclusive", items: ["Read recent reviews for food and the beach (seaweed season is summer).", "Adults-only resorts are quieter; family resorts have more activities.", "Package deals with flights are often cheapest; compare with booking separately."] },
    ],
    links: [{ label: "Official Dominican Republic tourism", url: "https://www.godominicanrepublic.com" }, ADVISORY("Dominican Republic", "dominican-republic"), PASSPORT],
    steps: ["Compare 3 package deals", "Book one excursion before you go", "Fill in the eTicket form", "Buy travel medical insurance"],
  }),
  trip({
    id: "gd_trip-jamaica", title: "Negril + Montego Bay, Jamaica", place: "Jamaica", days: "7 days", budget: "$1,500–2,400", bestTime: "Dec–Apr", flight: "~4 h from YYZ",
    summary: "Seven Mile Beach, cliff jumping at Rick's Café at sunset, jerk chicken, reggae and waterfalls you can climb.",
    photos: ["1612292063926-891ab31ebc85", "1588592997030-b842946c2023"], tags: ["big-trip", "beach", "music", "food", "waterfall"],
    facts: [["Getting there", FROM_LONDON_SUN + " Fly into Montego Bay (MBJ)."], ["Entry", "Canadian passport."], ["Getting around", "Licensed JUTA taxis or pre-booked transfers."]],
    sections: [
      { heading: "A 7-day plan", ordered: true, items: ["Day 1: Land in MoBay, transfer to Negril.", "Day 2: Seven Mile Beach and a glass-bottom boat.", "Day 3: Rick's Café cliffs at sunset.", "Day 4: YS Falls and the Pelican Bar on stilts in the sea.", "Day 5: Dunn's River Falls climb (long day) or a Blue Hole trip.", "Days 6–7: Beach, jerk chicken from a roadside drum, fly home."] },
    ],
    links: [{ label: "Official Jamaica tourism", url: "https://www.visitjamaica.com" }, ADVISORY("Jamaica", "jamaica"), PASSPORT],
    steps: ["Read the Jamaica advisory", "Choose Negril or Montego Bay as your base", "Book licensed transfers", "Plan one waterfall day"],
  }),
  trip({
    id: "gd_trip-costa-rica", title: "Costa Rica: volcano, jungle, beach", place: "Costa Rica", days: "8–10 days", budget: "$2,200–3,200", bestTime: "Dec–Apr (dry season)", flight: "~5 h from YYZ",
    summary: "Hot springs under Arenal Volcano, hanging bridges in cloud forest, sloths and monkeys, then surf or relax on the Pacific coast.",
    photos: ["1745208746272-8d3b979d5f92", "1705351978871-2b3316c25e6d"], tags: ["big-trip", "nature", "adventure", "hiking", "beach"], energy: "high",
    facts: [["Getting there", "Fly to Liberia (LIR) for the Pacific coast or San José (SJO)."], ["Getting around", "Rent a 4x4 or use shared shuttles between towns."], ["Entry", "Canadian passport valid for your stay; proof of onward travel."], ["Money", "Colones or US dollars."]],
    sections: [
      { heading: "A 9-day plan", ordered: true, items: ["Days 1–3: La Fortuna: Arenal hikes, hanging bridges, La Fortuna waterfall, hot springs at night.", "Days 4–5: Monteverde cloud forest: night walk, ziplining over the canopy.", "Days 6–8: Manuel Antonio or Tamarindo: national park wildlife, surf lesson, sunsets.", "Day 9: Fly home."] },
      { heading: "Tips", items: ["Book a guided night walk: you'll see frogs, sloths and tarantulas.", "Bring rain gear even in dry season.", "Pura vida: things move slower, plan buffers."] },
    ],
    links: [{ label: "Official Costa Rica tourism", url: "https://www.visitcostarica.com" }, ADVISORY("Costa Rica", "costa-rica"), PASSPORT],
    steps: ["Pick 3 bases max", "Decide car vs shuttles", "Book a zipline and a night walk", "Pack hiking shoes and rain gear"],
  }),
  trip({
    id: "gd_trip-iceland", title: "Iceland south coast road trip", place: "Iceland", days: "6–7 days", budget: "$2,500–3,500", bestTime: "Jun–Aug (midnight sun) or Sep–Mar (northern lights)", flight: "~5 h 30 min from YYZ",
    summary: "Drive past waterfalls you can walk behind, black-sand beaches, glacier lagoons with icebergs, and soak in geothermal pools. Northern lights in winter.",
    photos: ["1478382188900-5bb598fe27d3", "1621959721891-d297dfd9d6ee"], tags: ["big-trip", "road-trip", "nature", "hiking", "photography"],
    facts: [["Getting there", "Direct flights from Toronto to Keflavík (KEF) on Icelandair and others."], ["Getting around", "Rent a car (4x4 in winter); the Ring Road is easy to follow."], ["Entry", "Canadian passport; Europe's ETIAS travel authorization is planned, so check before you go."], ["Money", "Iceland is expensive: shop at Bónus grocery stores."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Land, Blue Lagoon or Sky Lagoon, Reykjavík.", "Day 2: Golden Circle: Þingvellir, Geysir, Gullfoss.", "Day 3: Seljalandsfoss (walk behind it) and Skógafoss.", "Day 4: Reynisfjara black-sand beach and Vík.", "Day 5: Jökulsárlón glacier lagoon and Diamond Beach.", "Day 6: Drive back, last night in Reykjavík."] },
      { heading: "Tips", items: ["Check road.is and vedur.is (weather) every morning.", "Never turn your back on the waves at Reynisfjara.", "Northern lights need dark, clear skies: September to March."] },
    ],
    links: [{ label: "Official Iceland tourism", url: "https://www.visiticeland.com" }, ADVISORY("Iceland", "iceland"), PASSPORT],
    steps: ["Choose summer (light) or winter (aurora)", "Book a car early", "Reserve guesthouses along the south coast", "Budget for food"],
  }),
  trip({
    id: "gd_trip-lisbon", title: "Lisbon + Sintra", place: "Lisbon, Portugal", days: "6–7 days", budget: "$1,900–2,800", bestTime: "Apr–Jun, Sep–Oct", flight: "~7 h from YYZ",
    summary: "Yellow trams up steep hills, pastéis de nata, fado music, fairy-tale palaces in Sintra and beaches a train ride away. Europe on a reasonable budget.",
    photos: ["1585208798174-6cedd86e019a", "1558102400-72da9fdbecae"], tags: ["big-trip", "europe", "city", "food", "history"],
    facts: [["Getting there", "Direct flights from Toronto to LIS (Air Transat, TAP, Air Canada)."], ["Getting around", "Metro, trams and trains; very walkable (wear good shoes)."], ["Entry", "Canadian passport; check ETIAS requirements for Europe before you go."], ["Money", "Euros."]],
    sections: [
      { heading: "A 6-day plan", ordered: true, items: ["Day 1: Alfama and a viewpoint (miradouro) at sunset.", "Day 2: Belém: the tower, the monastery and the original pastéis de Belém.", "Day 3: Sintra by train: Pena Palace and Quinta da Regaleira.", "Day 4: LX Factory, Time Out Market, a fado night.", "Day 5: Beach day in Cascais.", "Day 6: Day trip to Óbidos or a food tour."] },
      { heading: "Tips", items: ["Book Pena Palace tickets ahead for a timed entry.", "Tram 28 is packed; walk the route early instead.", "Dinner is late: 8 or 9 p.m."] },
    ],
    links: [{ label: "Official Lisbon tourism", url: "https://www.visitlisboa.com" }, ADVISORY("Portugal", "portugal"), PASSPORT],
    steps: ["Set a fare alert to Lisbon", "Book Sintra palace tickets", "Stay in Baixa or Príncipe Real", "Plan one beach day"],
  }),
];
