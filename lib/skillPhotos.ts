// A photo for each skill on "Learn a skill", and one for each kind of skill.
// From Unsplash (free under the Unsplash License). Each was checked by eye on a contact sheet, Dec 23, 2026:
// it has to show that skill, not something near it. A skill without a good match has no photo, and is
// listed by name instead, so nothing here is a stand-in.
import { unsplash } from "./photos";
import type { SkillArea } from "./skills";

export const SKILL_PHOTO_IDS: Record<string, string> = {
  // Gym
  "gym-bench": "1534368959876-26bf04f2c947", "gym-back-squat": "1761839258420-5c3e2f2e2a74", "gym-deadlift": "1758875569256-f37c438cac65",
  "gym-push-up": "1598971457999-ca4ef48a9a71", "gym-curl": "1581009146145-b5ef050c2e1e",
  // Sports
  soccer: "1770237711068-6aebf8e5d591", basketball: "1608245449230-4ac19066d2d0", volleyball: "1547347298-4074fc3086f0", hockey: "1580748141549-71748dbe0bdc",
  baseball: "1475440197469-e367ec8eeb19", football: "1566577739112-5180d4bf9390", rugby: "1480099225005-2513c8947aec", cricket: "1531415074968-036ba1b575da",
  curling: "1576720488416-cb0dc4735870", tennis: "1622279457486-62dcc4a431d6", badminton: "1626224583764-f87db24ac4ea", "table-tennis": "1609710228159-0fa9bd7c0827",
  pickleball: "1659318006095-4d44845f3a1b", "lawn-bowling": "1742416180117-f1b563cd1f7a", "tai-chi": "1511406850240-0ffe42effea8", aquafit: "1541689186060-3b08be2fd22f", barre: "1770012905139-713758ded6ec",
  padel: "1612534847738-b3af9bc31f0c", golf: "1535131749006-b7f58c99034b", running: "1552674605-db6ffd4facb5", swimming: "1530549387789-4c1017266635",
  cycling: "1541625602330-2277a4c46182", calisthenics: "1775850576250-d4296a7af153", "olympic-lifting": "1517963879433-6ad2b056d712", pilates: "1747239069226-55382c570116",
  yoga: "1544367567-0f2fcb009e0b", boxing: "1517438322307-e67111335449", "muay-thai": "1773289337835-7703c1f03d59", bjj: "1564415315949-7a0c4c73aab4",
  "martial-arts": "1555597408-26bc8e548a46", climbing: "1564769662533-4f00a87b4056", skateboarding: "1520045892732-304bc3ac5d8e", "roller-skating": "1622640338505-2ad7465bda17",
  "ice-skating": "1765760046539-6326f7ec6eb2", "mountain-biking": "1544191696-102dbdaeeaa0", skiing: "1551698618-1dfe5d97d256", snowboarding: "1522056615691-da7b8106c665",
  // Dance
  "hip-hop-dance": "1508700929628-666bc8bd84ea", ballet: "1555656220-46e30749d330", "k-pop-dance": "1537365587684-f490102e1225", "pole-fitness": "1746201609209-7b73d9686bf6",
  "salsa-bachata": "1504609813442-a8924e83f76e", "folk-dancing": "1667386426758-1036cf655323", "dance-fitness": "1524594152303-9fd13543fe6e",
  // Music
  guitar: "1536594527669-2f555de54e95", piano: "1552422535-c45813c61732", drums: "1519892300165-cb5542fb47c7", ukulele: "1761956330492-b45cd10215e8",
  violin: "1692553173440-bc496a6f5e19", singing: "1493225457124-a3eb161ffa5f", djing: "1470225620780-dba8ba36b745", "music-production": "1598488035139-bdbb2231ce04",
  songwriting: "1629196190111-b821fb6d4748", "live-sound": "1618609377864-68609b857e90", "band-instruments": "1773872884430-780cc22ff8a3",
  // Performing
  "stand-up": "1585347110520-7a8a5c77af09", acting: "1503095396549-807759245b35", "voice-acting": "1531651008558-ed1740375b39", "public-speaking": "1594122230689-45899d9e6f69",
  podcasting: "1589903308904-1010c2294adc",
  // Art and photography
  drawing: "1635183783375-98e857771351", painting: "1658301720419-d1c963f7993b", "street-art": "1601913463731-cfba9fd31ed3", "digital-art": "1599252441131-5aafffcf7740",
  "easy-art": "1761034036962-22e04edc8b22", "tattoo-art": "1597852075234-fd721ac361d3", calligraphy: "1597401989360-07ff2c24c8d2", photography: "1554080353-a576cf803bda", "film-photography": "1452587925148-ce544e77e70d",
  astrophotography: "1444703686981-a3abbc4d4fe3", "video-making": "1574717025058-2f8737d2e2b7", "drone-flying": "1473968512647-3e447244af8f", "creative-writing": "1772396867158-e26d9e6256b2",
  // Making and crafts
  pottery: "1609881583302-61548332039c", knitting: "1584992236310-6edddc08acff", embroidery: "1623605004748-3af12342204f", sewing: "1641320197434-6ae0ca235048",
  "rug-hooking": "1643190919067-6aab5356bc85", "paper-crafts": "1532072918578-b5583b5b585e", miniatures: "1708197695608-7ffe86da8b62",
  quilting: "1516707471165-777029111409", woodworking: "1659930087003-2d64e33181f7", "wood-carving": "1714762306090-04426596ead7", "resin-art": "1617638924751-cc232f82ecf9",
  blacksmithing: "1716469801932-3b1b5494615c", welding: "1504328345606-18bbc8c9d7d1", jewellery: "1599071338288-49173359e0fd", "candle-making": "1603905179139-db12ab535ca9",
  "flower-arranging": "1579101403207-44ff78d923f8", "furniture-flipping": "1747930838157-af9ca2fc974f", "model-kits": "1785837448801-3dbb99ec5df2", cosplay: "1735720518739-3f519a8b5a73",
  "3d-printing": "1611117775350-ac3950990985", "laser-cutting": "1615378809998-afc205e73bad",
  // Cooking and drinks
  cooking: "1556911220-dabc1f02913a", "bread-baking": "1509440159596-0249088772ff", bbq: "1529692236671-f1f6cf9683ba", fermentation: "1610602925036-1d81bb50065a",
  "pasta-making": "1556761223-4c4282c73f77", "sushi-making": "1579871494447-9811cf80d66c", coffee: "1541167760496-1628856ab772", cocktails: "1595751866979-de6e9d606220",
  preserving: "1640348784724-93f7b14d8047", "home-brewing": "1584225064536-d0fbc0a10f18",
  // Outdoors
  hiking: "1551632811-561732d1e306", paddling: "1480480565647-1c4385c7c0bf", sailing: "1500627964684-141351970a7f", surfing: "1644978616736-fd759a9f71da",
  "scuba-diving": "1544551763-46a013bb70d5", fishing: "1632862316541-0b75b0126544", "horseback-riding": "1779454199925-c0af273cefe3", birdwatching: "1444464666168-49d633b86797",
  gardening: "1416879595882-3373a0480b5b", houseplants: "1601985705806-5b9a71f6004f",
  // Games and collecting
  chess: "1529699211952-734e80c4d42b", speedcubing: "1591991731833-b4807cf7ef94", "trading-cards": "1616196334218-caffdc9b2317", lego: "1772920909185-05b854e3858f",
  "card-games": "1791318554884-5024e654fa8e", puzzles: "1612611741189-a9b9eb01d515", mahjong: "1762311413348-d89e9548997d", "fighting-games": "1541474583361-bc9527eb46d6",
  // Home and car
  "home-repair": "1623161551727-54c918bdcec1", "car-care": "1615906655593-ad0386982a0f", "bike-repair": "1675798225739-d8919b7a23f7", decorating: "1655990279200-33f044677fb8",
  // Beauty and style
  hair: "1599351431202-1e0f0137899a", makeup: "1487412947147-5cebf100ffc2", "nail-art": "1604654894610-df63bc536371", skincare: "1552046122-03184de85e08", braiding: "1472747624745-ce92d32d3c24",
  // Tech and work
  coding: "1461749280684-dccba630e2f6", websites: "1547658719-da2b51169166", "game-development": "1556438064-2d7646166914", "graphic-design": "1572044162444-ad60f128bdea",
  "3d-modelling": "1547194936-28214bd75193", spreadsheets: "1783115259399-3a5a3e0e4592", electronics: "1555664424-778a1e5e1b48", "content-creation": "1618228123700-a1c948bb2bd1",
  reselling: "1552346154-21d32810aba3",
  // Learning
  languages: "1742677259590-69bc3670c9f3", meditation: "1775169726139-82f78b87b8a4", astronomy: "1419242902214-272b3f66ee7a", "first-aid": "1622115297822-a3798fdbe1f6",
  typing: "1647154937102-f2d89755a2f8", memory: "1769577608140-9f91760aef04", "family-history": "1453828423292-392a660a502f",
};

/** One for each kind of skill. Not one of the photos on "Good ones to start with", so the page never repeats itself. */
export const AREA_PHOTO: Record<SkillArea, string> = {
  gym: "1741478551868-a17b1644228d", sports: "1774798154084-c2b861d8581d", dance: "1555656220-46e30749d330", music: "1519892300165-cb5542fb47c7",
  performing: "1503095396549-807759245b35", art: "1460661419201-fd4cecdf8a8b", making: "1584992236310-6edddc08acff", food: "1541167760496-1628856ab772",
  outdoors: "1551632811-561732d1e306", games: "1529699211952-734e80c4d42b", beauty: "1700918232124-f64da19e73eb", home: "1615906655593-ad0386982a0f", tech: "1461749280684-dccba630e2f6", learning: "1742677259590-69bc3670c9f3",
};

/** Our own picks for someone with no idea where to begin: a mix of kinds, most of them cheap to try. Not a claim about what's popular. */
export const STARTERS = ["guitar", "pottery", "card-games", "cooking", "photography", "climbing", "hip-hop-dance", "quilting", "basketball", "gardening", "bread-baking"] as const;

export const hasSkillPhoto = (id: string) => id in SKILL_PHOTO_IDS;
export const skillPhoto = (id: string, w: number, ratio?: number) => (hasSkillPhoto(id) ? unsplash(SKILL_PHOTO_IDS[id], w, ratio) : undefined);
export const areaPhoto = (a: SkillArea, w: number, ratio?: number) => unsplash(AREA_PHOTO[a], w, ratio);
