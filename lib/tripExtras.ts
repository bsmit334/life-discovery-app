// Optional extras for the big trips: places worth swapping in or adding. Each link is the place's own page
// (or the park service's or UNESCO's page for it), opened and read on Dec 23, 2026. No prices or hours: they change.
import type { TripIdea, TripStopKind } from "./tripPlan";

type Row = [title: string, about: string, link: string, kind?: TripStopKind];
const PARK = "https://www.floridastateparks.org/parks-and-trails/";
const EXTRAS: Record<string, Row[]> = {
  "gd_trip-miami": [
    ["Vizcaya Museum and Gardens", "A bayside mansion with formal gardens.", "https://vizcaya.org"],
    ["Pérez Art Museum Miami", "Modern and contemporary art on the water downtown.", "https://www.pamm.org"],
    ["Frost Science", "An aquarium, a planetarium and a science museum in one.", "https://www.frostscience.org"],
    ["Bill Baggs Cape Florida State Park", "A beach with a historic lighthouse on Key Biscayne.", `${PARK}bill-baggs-cape-florida-state-park`],
    ["Biscayne National Park", "Islands, reefs and clear water within sight of the city.", "https://www.nps.gov/bisc/index.htm"],
    ["Everglades National Park", "Wetlands, alligators and birds, west and south of Miami.", "https://www.nps.gov/ever/index.htm"],
  ],
  "gd_trip-orlando": [
    ["Kennedy Space Center Visitor Complex", "Rockets and space history on the coast.", "https://www.kennedyspacecenter.com"],
    ["Wekiwa Springs State Park", "Swim or paddle in a natural spring. Day visits need a reservation.", `${PARK}wekiwa-springs-state-park`],
    ["Gatorland", "An old-school alligator park.", "https://www.gatorland.com"],
    ["Harry P. Leu Gardens", "50 acres of gardens near downtown.", "https://www.leugardens.org"],
    ["Morse Museum", "The big Louis Comfort Tiffany glass collection, in Winter Park.", "https://morsemuseum.org"],
    ["ICON Park", "Rides, food and an observation wheel on International Drive.", "https://iconparkorlando.com"],
  ],
  "gd_trip-keys": [
    ["John Pennekamp Coral Reef State Park", "Coral reefs and mangroves in Key Largo.", `${PARK}john-pennekamp-coral-reef-state-park`],
    ["The Turtle Hospital", "Meet rescued sea turtles in Marathon.", "https://www.turtlehospital.org"],
    ["Dry Tortugas National Park", "A sea fort almost 70 miles west of Key West.", "https://www.nps.gov/drto/index.htm"],
    ["Hemingway Home & Museum", "The writer's house in Key West.", "https://www.hemingwayhome.com"],
    ["Fort Zachary Taylor State Park", "A historic fort with a beach in Key West.", `${PARK}fort-zachary-taylor-historic-state-park`],
    ["Key West Butterfly & Nature Conservatory", "Walk among hundreds of butterflies.", "https://keywestbutterfly.com"],
  ],
  "gd_trip-clearwater": [
    ["The Dalí Museum", "A huge collection of Salvador Dalí's work in St. Petersburg.", "https://thedali.org"],
    ["Honeymoon Island State Park", "White sand, sunsets and birds.", `${PARK}honeymoon-island-state-park`],
    ["Caladesi Island State Park", "An untouched island beach.", `${PARK}caladesi-island-state-park`],
    ["Busch Gardens Tampa Bay", "Roller coasters and animals.", "https://buschgardens.com/tampa"],
  ],
  "gd_trip-tulum": [
    ["Xcaret", "A big nature and culture park near Playa del Carmen.", "https://www.xcaret.com/en/"],
    ["MUSA Underwater Museum", "Sculptures under the sea off Cancún.", "https://musamexico.org"],
    ["Sian Ka'an", "A protected coast of forest, lagoons and reef.", "https://whc.unesco.org/en/list/410"],
    ["Chichén Itzá", "One of the great Mayan cities.", "https://whc.unesco.org/en/list/483"],
  ],
  "gd_trip-cdmx": [
    ["National Museum of Anthropology", "The country's best-known museum, in Chapultepec.", "https://www.mna.inah.gob.mx"],
    ["Frida Kahlo Museum", "The artist's home in Coyoacán.", "https://www.museofridakahlo.org.mx"],
    ["Museo Soumaya", "A curving silver building full of art.", "https://www.museosoumaya.org"],
    ["Museo Tamayo", "Contemporary art in Chapultepec park.", "https://www.museotamayo.org"],
    ["Templo Mayor", "Aztec temple ruins in the centre of the city.", "https://www.templomayor.inah.gob.mx"],
    ["Teotihuacán", "The pyramids outside the city.", "https://whc.unesco.org/en/list/414"],
  ],
  "gd_trip-vallarta": [["Vallarta Botanical Garden", "Orchids, trails and jungle south of town.", "https://www.vbgardens.org"]],
  "gd_trip-oaxaca": [
    ["Oaxaca's botanical garden", "Local plants beside Santo Domingo church.", "https://jardinoaxaca.mx"],
    ["Textile Museum of Oaxaca", "Weaving and fabric from the region and beyond.", "https://www.museotextildeoaxaca.org"],
    ["Monte Albán", "Hilltop ruins above the city.", "https://whc.unesco.org/en/list/415"],
    ["Caves of Yagul and Mitla", "Prehistoric caves in the valley east of the city.", "https://whc.unesco.org/en/list/1352"],
  ],
  "gd_trip-nyc": [
    ["MoMA", "Modern and contemporary art in Midtown.", "https://www.moma.org"],
    ["The Met", "One of the world's biggest art museums.", "https://www.metmuseum.org"],
    ["9/11 Memorial & Museum", "The memorial at the World Trade Center site.", "https://www.911memorial.org"],
    ["Tenement Museum", "Tours of the apartments immigrants lived in on the Lower East Side.", "https://www.tenement.org"],
    ["Governors Island", "A car-free island in the harbour, by ferry.", "https://www.govisland.com"],
    ["Staten Island Ferry", "A ride past the Statue of Liberty.", "https://www.siferry.com"],
  ],
  "gd_trip-nashville": [
    ["Country Music Hall of Fame", "The story of country music, downtown.", "https://www.countrymusichalloffame.org"],
    ["Ryman Auditorium", "A legendary stage. Take a tour or see a show.", "https://www.ryman.com"],
    ["Grand Ole Opry", "The long-running country music show.", "https://www.opry.com"],
    ["National Museum of African American Music", "The music that shaped American music.", "https://www.nmaam.org"],
    ["Cheekwood Estate & Gardens", "Gardens and art on a 55-acre estate.", "https://cheekwood.org"],
    ["Mammoth Cave National Park", "The world's longest known cave system, in Kentucky, on the way.", "https://www.nps.gov/maca/index.htm"],
  ],
  "gd_trip-chicago": [
    ["Art Institute of Chicago", "World-famous paintings by Millennium Park.", "https://www.artic.edu"],
    ["Field Museum", "Dinosaurs and natural history.", "https://www.fieldmuseum.org"],
    ["Chicago Architecture Center", "Exhibits and tours about the city's buildings.", "https://www.architecture.org"],
    ["Lincoln Park Zoo", "A free zoo, open every day.", "https://www.lpzoo.org"],
    ["Garfield Park Conservatory", "Big indoor gardens, good on a cold day.", "https://garfieldconservatory.org"],
    ["The Second City", "The comedy theatre. See a show.", "https://www.secondcity.com"],
    ["Indiana Dunes National Park", "Beaches and dunes on Lake Michigan, on the drive in.", "https://www.nps.gov/indu/index.htm"],
  ],
  "gd_trip-vegas": [
    ["Red Rock Canyon", "Red cliffs, a scenic drive and hikes just outside the city.", "https://www.redrockcanyonlv.org"],
    ["Valley of Fire State Park", "Bright red sandstone northeast of Las Vegas.", "https://parks.nv.gov/parks/valley-of-fire"],
    ["Hoover Dam", "Tours of the dam on the Colorado River.", "https://www.usbr.gov/lc/hooverdam/"],
    ["The Neon Museum", "Old casino signs, lit up at night.", "https://www.neonmuseum.org"],
    ["The Mob Museum", "Organized crime history downtown.", "https://themobmuseum.org"],
    ["Grand Canyon National Park", "Plan your visit on the park's own page.", "https://www.nps.gov/grca/index.htm"],
  ],
  "gd_trip-punta-cana": [
    ["Scape Park", "Ziplines, caves and a blue cenote in Cap Cana.", "https://www.scapepark.com"],
    ["Colonial City of Santo Domingo", "The oldest streets in the capital. A long day trip.", "https://whc.unesco.org/en/list/526"],
  ],
  "gd_trip-jamaica": [
    ["Dunn's River Falls", "Climb the waterfall in Ocho Rios.", "https://www.dunnsriverfallsja.com"],
    ["YS Falls", "Waterfalls and pools in the south of the island.", "https://ysfalls.com"],
    ["Rose Hall Great House", "A restored 18th-century house near Montego Bay.", "https://rosehall.com"],
    ["Bob Marley Museum", "The singer's home in Kingston, across the island.", "https://www.bobmarleymuseum.com"],
    ["Blue and John Crow Mountains", "Forested mountains in the southeast.", "https://whc.unesco.org/en/list/1356"],
  ],
  "gd_trip-costa-rica": [
    ["Mistico Hanging Bridges", "Walk above the forest near La Fortuna.", "https://misticopark.com"],
    ["Monteverde Cloud Forest Preserve", "Misty trails full of birds.", "https://cloudforestmonteverde.com"],
  ],
  "gd_trip-iceland": [
    ["Sky Lagoon", "A warm lagoon by the sea, close to Reykjavík.", "https://www.skylagoon.com"],
    ["Perlan", "Hands-on nature exhibits in Reykjavík.", "https://www.perlan.is"],
    ["Lava Show", "Watch real molten lava, indoors.", "https://icelandiclavashow.com"],
    ["Þingvellir National Park", "The first stop on the Golden Circle.", "https://www.thingvellir.is/en/"],
    ["Vatnajökull National Park", "Glaciers and the land around them.", "https://www.vatnajokulsthjodgardur.is/en"],
  ],
  "gd_trip-lisbon": [
    ["Oceanário de Lisboa", "A big aquarium by the river.", "https://www.oceanario.pt/en"],
    ["MAAT", "Art, architecture and technology in Belém.", "https://www.maat.pt/en"],
    ["Gulbenkian Museum", "A private art collection in a garden. Check that it's open.", "https://gulbenkian.pt/museu/en/"],
    ["Palaces and parks of Sintra", "Pena Palace and the others, with tickets.", "https://www.parquesdesintra.pt/en/"],
    ["LX Factory", "Shops and food in an old factory.", "https://lxfactory.com"],
  ],
};

export const extrasFor = (id: string): TripIdea[] => (EXTRAS[id] ?? []).map(([title, about, link, kind = "do"]) => ({ key: link, kind, title, about, link, address: "" }));
export const EXTRA_TRIPS = Object.keys(EXTRAS);
