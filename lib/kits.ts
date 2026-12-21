// Starter kits: the gear a beginner actually needs for a hobby, class, sport or side hustle,
// as search links on stores with referral programs (lib/affiliate.ts). Search links, not single
// products, so we never show a stale price or a sold-out item. A kit only appears when the
// store's referral ID is set, and always with the commission note.
//
// Matching uses an activity's title and tags only (not its description), first match wins, so
// put specific kits before general ones. Eateries never get a kit.
import type { ProgramId } from "./affiliate";

export interface KitItem { label: string; query: string; store: Extract<ProgramId, "amazon" | "lego" | "indigo"> }
export interface Kit { id: string; title: string; match: RegExp; items: KitItem[] }

const a = (label: string, query = label): KitItem => ({ label, query, store: "amazon" });
const lego = (label: string, query = label): KitItem => ({ label, query, store: "lego" });
const book = (label: string, query = label): KitItem => ({ label, query, store: "indigo" });

export const KITS: Kit[] = [
  // side hustles (matched on the hustle's title)
  { id: "sneakers", title: "Starter kit", match: /sneaker/, items: [a("Sneaker cleaning kit", "sneaker cleaning kit"), a("Shoe boxes for shipping", "shoe shipping boxes"), a("Photo light box", "photo light box")] },
  { id: "flip", title: "Starter kit", match: /flip furniture|marketplace|resell/, items: [a("Tape measure", "tape measure"), a("Shipping supplies", "shipping boxes and mailers"), a("Furniture touch-up kit", "furniture touch up kit")] },
  { id: "retro-games", title: "Starter kit", match: /retro video game|video games/, items: [a("Cartridge cleaning kit", "game cartridge cleaning kit"), a("Security bit set", "gamebit screwdriver set")] },
  { id: "scrap", title: "Starter kit", match: /scrap metal/, items: [a("Work gloves", "cut resistant work gloves"), a("Wire stripper", "wire stripper tool"), a("Strong magnet", "magnet with handle")] },
  { id: "creator", title: "Starter kit", match: /creating content|ugc|youtube|tiktok|podcast|video editing/, items: [a("Ring light", "ring light with phone holder"), a("Clip-on mic", "wireless lavalier microphone"), a("Phone tripod", "phone tripod")] },
  { id: "bikes", title: "Starter kit", match: /flip bikes|bike repair|bike mechanic/, items: [a("Bike tool kit", "bike repair tool kit"), a("Bike stand", "bike repair stand"), a("Chain lube", "bike chain lube")] },
  { id: "bake-sell", title: "Starter kit", match: /baked goods|bake sale/, items: [a("Bakery boxes", "bakery boxes with window"), a("Kitchen scale", "digital kitchen scale"), a("Labels", "product labels")] },
  { id: "moving", title: "Starter kit", match: /moving help|furniture assembly/, items: [a("Furniture dolly", "furniture dolly"), a("Moving straps", "moving straps"), a("Cordless drill", "cordless drill kit")] },
  { id: "cleaning", title: "Starter kit", match: /cleaning|co-host/, items: [a("Microfibre cloths", "microfiber cleaning cloths"), a("Cleaning caddy", "cleaning caddy"), a("Cordless vacuum", "cordless vacuum")] },
  { id: "candles", title: "Starter kit", match: /candle/, items: [a("Candle making kit", "candle making kit"), a("Soy wax", "soy wax"), a("Wicks", "candle wicks")] },
  { id: "game-dev", title: "Learn it", match: /video game|game dev/, items: [book("Game design books", "game design"), a("Drawing tablet", "drawing tablet")] },
  { id: "stock-photo", title: "Starter kit", match: /stock photo|sell your photos/, items: [a("Beginner mirrorless camera", "mirrorless camera beginner kit"), a("Tripod", "camera tripod")] },
  { id: "lifeguard", title: "What to bring", match: /lifeguard|swim instructor/, items: [a("Whistle and lanyard", "lifeguard whistle lanyard"), a("Goggles", "swim goggles")] },
  { id: "referee", title: "What to bring", match: /referee/, items: [a("Referee whistle", "referee whistle"), a("Referee cards and wallet", "referee cards wallet")] },
  { id: "dj-gigs", title: "Starter kit", match: /\bdj\b|beats|produce music/, items: [a("Beginner DJ controller", "dj controller beginner"), a("Studio headphones", "studio headphones"), a("MIDI keyboard", "midi keyboard 25 key")] },
  // collecting and building
  { id: "lego", title: "Build it", match: /\blego\b/, items: [lego("LEGO Botanicals", "botanicals"), lego("LEGO Technic", "technic"), lego("LEGO Icons", "icons"), a("Display case for sets", "lego display case")] },
  { id: "cards", title: "Collector's kit", match: /trading card|pok[eé]mon|sports card|card shop|\bcards?\b.*collect|magic: the gathering|\bmtg\b/, items: [a("Card sleeves", "trading card sleeves"), a("Card binder", "trading card binder 9 pocket"), a("Top loaders", "top loaders card"), a("Pokemon booster packs", "pokemon booster packs")] },
  { id: "model-kits", title: "Starter kit", match: /model kit|gunpla|gundam|tamiya|warhammer|miniature painting/, items: [a("Hobby tool set", "model kit tool set nippers"), a("Gunpla starter kits", "gunpla high grade"), a("Model paint set", "model paint set")] },
  { id: "rc", title: "Starter kit", match: /\brc\b|drone|radio.controlled/, items: [a("Ready-to-run RC car", "rc car ready to run"), a("Beginner drone", "beginner drone")] },
  { id: "trains", title: "Starter kit", match: /model train|model railway/, items: [a("HO train starter set", "ho scale train set")] },
  { id: "figures", title: "Display it", match: /action figure|funko|anime figure|plush|squishmallow|jellycat|blind box|designer toy|hot wheels|diecast/, items: [a("Display shelves", "acrylic display shelf figures"), a("Funko Pop protectors", "funko pop protector"), a("Hot Wheels display case", "hot wheels display case")] },
  { id: "coins", title: "Starter kit", match: /coin|numismat|stamp collect/, items: [a("Coin album", "canadian coin album"), a("Magnifier loupe", "jeweler loupe"), a("Coin holders", "coin holders 2x2")] },
  { id: "comics", title: "Collector's kit", match: /comic|manga|graphic novel/, items: [a("Comic bags and boards", "comic book bags and boards"), book("Graphic novels", "graphic novels"), book("Manga starter series", "manga")] },
  { id: "tabletop", title: "Game night", match: /board game|tabletop|dungeons|d&d|\bdnd\b|game night|puzzle/, items: [a("Party board games", "party board games adults"), a("Strategy board games", "strategy board games"), a("D&D starter set", "dungeons and dragons starter set"), a("1000-piece puzzles", "1000 piece jigsaw puzzle")] },
  { id: "vinyl", title: "Start a record collection", match: /vinyl|record store|records\b/, items: [a("Beginner turntable", "turntable bluetooth beginner"), a("Record storage", "vinyl record storage"), a("Record cleaning kit", "vinyl record cleaning kit")] },
  // creative
  { id: "film-photo", title: "Starter kit", match: /film photo|35mm|darkroom/, items: [a("35mm film", "35mm film kodak"), a("Reusable film camera", "reusable 35mm film camera")] },
  { id: "photo", title: "Starter kit", match: /photo walk|photograph|camera/, items: [a("Beginner mirrorless camera", "mirrorless camera beginner kit"), a("Phone tripod", "phone tripod"), a("Camera bag", "camera sling bag"), book("Photography books", "photography for beginners")] },
  { id: "pottery", title: "Starter kit", match: /pottery|ceramic|clay|wheel throwing/, items: [a("Pottery tool set", "pottery tool set"), a("Air-dry clay", "air dry clay"), a("Apron", "pottery apron")] },
  { id: "knit", title: "Starter kit", match: /knit|crochet|embroider|sewing|fibre|fiber/, items: [a("Beginner knitting kit", "beginner knitting kit"), a("Crochet starter kit", "crochet kit beginner"), a("Embroidery kit", "embroidery kit beginner")] },
  { id: "paint", title: "Starter kit", match: /\bpaint(ing|s)?\b|watercolou?r|sketch|drawing|illustrat|art class|visual art/, items: [a("Watercolour set", "watercolor paint set"), a("Sketchbook", "sketchbook"), a("Drawing pencils", "sketching pencils set"), a("Acrylic paint set", "acrylic paint set")] },
  { id: "music", title: "Starter kit", match: /guitar|ukulele|piano|keyboard lesson|learn an instrument|music lesson|drum/, items: [a("Beginner acoustic guitar", "beginner acoustic guitar"), a("Ukulele starter pack", "ukulele beginner kit"), a("Clip-on tuner", "clip on tuner"), a("61-key keyboard", "61 key keyboard beginner")] },
  { id: "dj", title: "Starter kit", match: /\bdj\b|djing|music production|beat making/, items: [a("Beginner DJ controller", "dj controller beginner"), a("Studio headphones", "studio headphones")] },
  { id: "writing", title: "Starter kit", match: /journal|writing|poetry|calligraph/, items: [a("Notebook", "dotted journal notebook"), a("Calligraphy pens", "calligraphy pen set beginner"), book("Books on writing", "creative writing")] },
  // plants and home
  { id: "plants", title: "Starter kit", match: /houseplant|plant shop|gardening|garden centre|seed|terrarium/, items: [a("Pots with drainage", "plant pots with drainage"), a("Grow light", "grow light houseplants"), a("Potting mix", "indoor potting mix"), lego("LEGO Botanicals", "botanicals")] },
  { id: "coffee", title: "Brew it at home", match: /coffee(?! with)|espresso|latte|barista/, items: [a("Pour-over set", "pour over coffee set"), a("Burr grinder", "burr coffee grinder"), a("Milk frother", "milk frother")] },
  { id: "tea", title: "Brew it at home", match: /\btea\b|matcha/, items: [a("Matcha whisk set", "matcha whisk set"), a("Loose-leaf teapot", "loose leaf teapot infuser")] },
  { id: "cook", title: "Kitchen kit", match: /cooking class|learn to cook|baking|sourdough|pasta making|knife skills|\bcook\b/, items: [a("Cast iron skillet", "cast iron skillet"), a("Chef's knife", "chef knife"), a("Sourdough starter kit", "sourdough starter kit"), a("Pasta maker", "pasta maker machine")] },
  // movement
  { id: "boxing", title: "What to bring", match: /boxing|muay thai|kickbox/, items: [a("Boxing gloves", "boxing gloves 12 oz"), a("Hand wraps", "boxing hand wraps"), a("Mouthguard", "boxing mouthguard")] },
  { id: "grappling", title: "What to bring", match: /\bbjj\b|jiu.?jitsu|grappling|wrestl|\bmma\b|judo/, items: [a("BJJ gi", "bjj gi"), a("Rash guard", "rash guard"), a("Mouthguard", "mouthguard sports")] },
  { id: "karate", title: "What to bring", match: /karate|taekwondo|kung fu/, items: [a("Martial arts uniform", "karate uniform"), a("Sparring gear", "taekwondo sparring gear")] },
  { id: "yoga", title: "What to bring", match: /yoga|pilates|barre|stretch/, items: [a("Yoga mat", "yoga mat"), a("Yoga blocks", "yoga blocks"), a("Grip socks", "pilates grip socks")] },
  { id: "climb", title: "What to bring", match: /climb|boulder/, items: [a("Climbing shoes", "climbing shoes beginner"), a("Chalk bag", "climbing chalk bag"), book("Climbing guidebooks", "rock climbing")] },
  { id: "run", title: "What to bring", match: /\brun\b|running|5k|10k|marathon|parkrun/, items: [a("Running belt", "running belt phone"), a("Reflective vest", "reflective running vest"), book("Running books", "running for beginners")] },
  { id: "cycle", title: "What to bring", match: /(?<!re)cycling|\bbikes?\b|biking|\bspin\b|velodrome/, items: [a("Bike helmet", "bike helmet adult"), a("Bike lights", "bike lights rechargeable"), a("Padded shorts", "padded cycling shorts")] },
  { id: "swim", title: "What to bring", match: /swim|pool|aquatic/, items: [a("Goggles", "swim goggles"), a("Swim cap", "swim cap"), a("Quick-dry towel", "microfiber towel")] },
  { id: "skate", title: "What to bring", match: /skating|skate|rink|hockey/, items: [a("Skate guards", "skate guards"), a("Hockey stick", "hockey stick senior"), a("Helmet", "hockey helmet")] },
  { id: "ski", title: "What to bring", match: /\bski(ing|s)?\b|snowboard|toboggan|snowshoe/, items: [a("Ski goggles", "ski goggles"), a("Base layers", "thermal base layer"), a("Hand warmers", "hand warmers")] },
  { id: "racket", title: "What to bring", match: /tennis|pickleball|badminton|squash|table tennis/, items: [a("Pickleball paddles", "pickleball paddle set"), a("Tennis racket", "tennis racket adult beginner"), a("Badminton set", "badminton racket set")] },
  { id: "golf", title: "What to bring", match: /golf/, items: [a("Golf balls", "golf balls"), a("Golf glove", "golf glove"), a("Beginner club set", "golf club set beginner")] },
  { id: "dance", title: "What to bring", match: /dance|salsa|bachata|pole|hip hop/, items: [a("Dance sneakers", "dance sneakers"), a("Grip aid", "pole grip"), a("Water bottle", "insulated water bottle")] },
  { id: "gym", title: "What to bring", match: /\bgym\b|weights|strength|crossfit|workout|f45|fitness/, items: [a("Lifting gloves", "lifting gloves"), a("Resistance bands", "resistance bands set"), a("Shaker bottle", "shaker bottle")] },
  // outdoors
  { id: "fish", title: "Starter kit", match: /fishing|angling/, items: [a("Beginner rod and reel", "spinning rod and reel combo"), a("Tackle box kit", "fishing tackle box kit")] },
  { id: "camp", title: "Starter kit", match: /\bcamp(ing|ground|site)?\b|backcountry|canoe|kayak|paddl/, items: [a("Tent", "2 person tent"), a("Headlamp", "headlamp rechargeable"), a("Dry bag", "dry bag"), a("Camp stove", "backpacking stove")] },
  { id: "hike", title: "Starter kit", match: /hik|trail|nature walk|bruce trail/, items: [a("Daypack", "hiking daypack 20l"), a("Trekking poles", "trekking poles"), a("Water filter bottle", "water filter bottle"), book("Ontario trail guides", "ontario hiking")] },
  { id: "beach", title: "Pack for it", match: /\bbeach\b|lake day/, items: [a("Beach blanket", "sand free beach blanket"), a("Cooler bag", "cooler bag"), a("Reef-safe sunscreen", "reef safe sunscreen")] },
  // learning
  { id: "language", title: "Learn it", match: /language|learn (french|spanish|japanese|mandarin)|\basl\b/, items: [book("Language learning books", "language learning"), a("Flash cards", "language flash cards")] },
  { id: "code", title: "Learn it", match: /coding|programming|\bcode\b|web dev|python|\bai\b/, items: [book("Coding books", "learn python"), a("Raspberry Pi kit", "raspberry pi starter kit")] },
  { id: "chess", title: "Starter kit", match: /chess/, items: [a("Tournament chess set", "tournament chess set"), a("Chess clock", "chess clock"), book("Chess books", "chess for beginners")] },
];

/** The starter kit for an activity, guide or hustle, if one fits. */
export function kitFor(input: { title: string; tags?: string[]; placeKind?: string; category?: string }): Kit | undefined {
  if (input.placeKind === "eatery") return undefined;
  const hay = `${input.title} ${(input.tags ?? []).join(" ")}`.toLowerCase();
  return KITS.find((k) => k.match.test(hay));
}
