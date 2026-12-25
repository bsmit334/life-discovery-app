// What a thing is really about, in words people use. Listings come from many sources and name the same hobby in
// different ways ("trading-cards", "pok-mon-cards", "trading card shop"), and events carry almost no tags. A topic
// pulls them together, so liking one card shop also brings up the card show. Topics are shown to people in reasons
// and in Settings, so every label has to read well there. Never add one about who someone is, only what they do.

const TOPICS = {
  hiking: ["Hiking and nature", /\b(hik(e|es|ing)|trails?|nature|conservation areas?|birding|waterfalls?|national park|forest walk|old growth)\b/],
  camping: ["Camping", /\b(camping|campground|camp ?sites?|backpacking)\b/],
  water: ["Being on the water", /\b(kayak\w*|canoe\w*|paddl(e|ing)\w*|rowing|sailing|boat|scuba|surfing)\b/],
  swimming: ["Swimming", /\b(swim(ming)?|pools?|lane swim|aquafit|aquatic\w*)\b/],
  beach: ["Beaches", /\b(beach(es)?|lake huron|lake erie)\b/],
  fishing: ["Fishing", /\b(fishing|angling|tackle)\b/],
  snow: ["Skiing and snowboarding", /\b(ski|skiing|snowboard\w*|tubing|snowshoe\w*)\b/],
  skating: ["Skating and hockey", /\b(skat(e|ing)(?! ?(board|shop|park))|hockey|ice rink|arena rink|knights vs|curling)\b/],
  combat: ["Boxing and martial arts", /\b(boxing|muay thai|kick ?boxing|mma|bjj|jiu jitsu|martial arts?|karate|taekwondo|judo|wrestling|grappling|combat|combat sports|striking|self defence)\b/],
  strength: ["Strength training", /\b(strength|weight ?lifting|powerlifting|crossfit|hiit|squat|deadlift|pull up)\b/],
  running: ["Running", /\b(running|run club|runners?|5k|10k|marathon)\b/],
  cycling: ["Cycling", /\b(cycling|bikes?|bike shop|bicycle|spin)\b/],
  yoga: ["Yoga and pilates", /\b(yoga|pilates|barre|meditation|mobility|tai chi)\b/],
  racket: ["Racket sports", /\b(pickleball|tennis|badminton|squash|racket|table tennis|ping pong)\b/],
  team: ["Team sports", /\b(basketball|soccer|volleyball|baseball|softball|football|rugby|ultimate|lacrosse|team sports|dodgeball)\b/],
  golf: ["Golf", /\b(golf|driving range|mini golf)\b/],
  climbing: ["Climbing", /\b(climbing(?! and boards)|bouldering)\b/],
  dance: ["Dancing", /\b(danc(e|ing)|salsa|bachata|heels|ballet|ballroom|pole)\b/],
  watching: ["Watching live sports", /\b(watch sports|spectator|stadium|knights|mustangs|raptors|leafs|sports bar)\b/],
  games: ["Board games and tabletop", /\b(board ?games?|tabletop|game nights?|game store|puzzles?|chess|mah ?jong|crokinole|euchre|cribbage|bridge card game|card games|crosswords?|word games|bingo|warhammer|dungeons|d ?d|comics games)\b/],
  cards: ["Trading cards", /\b(trading cards?|sports cards?|magic cards|pok ?mon( cards)?|tcg|card (shows?|shops?|grading|game)|cards|comics cards|hockey cards)\b/],
  comics: ["Comics and collectibles", /\b(comics?|comic con|collectibles (expo|show|shop)|figures|lego|toy shop|hot wheels|diecast|memorabilia|coins?|stamps?)\b/],
  videogames: ["Video games", /\b(video ?games?|gaming|arcade|retro games|esports)\b/],
  vinyl: ["Records and vinyl", /\b(vinyl|record (store|shop|show)|records)\b/],
  antiques: ["Antiques and vintage", /\b(antiques?|vintage|flea market)\b/],
  thrift: ["Thrifting", /\b(thrift\w*|second hand|consignment)\b/],
  style: ["Style and fashion", /\b(sneakers?|capsule|personal style|menswear|streetwear|tailoring|boutique|outfits?|local brands)\b/],
  livemusic: ["Live music", /\b(live music|concerts?|gig night|gigs|music festival|rock festival|open mic|orchestra|symphony|jazz|blues|bands?|singer|busking)\b/],
  playmusic: ["Playing music", /\b(music lessons|instrument shop|guitar|piano|drums|singing lessons|rehearsal|music shop|ukulele|chords|make beats|music production)\b/],
  theatre: ["Theatre and shows", /\b(theatre|musical|shows|improv|nutcracker|opera)\b/],
  comedy: ["Comedy", /\b(comedy|stand up|yuk yuk s|comedian)\b/],
  film: ["Movies", /\b(cinema|film|movies?)\b(?! photography)/],
  museums: ["Museums and galleries", /\b(museums?|galler(y|ies)|art gallery|exhibits?|exhibitions?)\b/],
  family: ["Family history", /\b(genealogy|family stories|life story|family history)\b/],
  lawn: ["Lawn games", /\b(lawn bowling|lawn games|bocce|shuffleboard|horseshoes|croquet)\b/],
  beauty: ["Beauty and self-care", /\b(beauty|skincare|makeup|nail art|hairstyling|braiding|barbering|spa)\b/],
  decor: ["Decorating a home", /\b(decorating|interior design|vintage decor)\b/],
  history: ["History", /\b(history|historic|heritage|castle)\b/],
  photography: ["Photography", /\b(photograph\w*|photo walk|camera|photo and video)\b/],
  pottery: ["Pottery and clay", /\b(pottery|ceramics?|clay)\b/],
  textiles: ["Sewing and knitting", /\b(sew(ing)?|knit(ting)?|crochet|yarn|fibre|fabric|embroidery|cross stitch|punch needle|rug hooking|macram[eé]|weaving|quilt\w*)\b/],
  wood: ["Woodworking and building", /\b(wood ?work\w*|wood and metal|carpentry|diy|restoration|model (cars?|builds?|shop)|scale models?|metalwork\w*)\b/],
  art: ["Drawing and painting", /\b(paint(ing)?(?!ball)|drawing|art classes|sketch\w*|colouring|watercolou?r|visual|art shop|glass and paper|origami)\b/],
  paper: ["Paper crafts and journals", /\b(scrapbook\w*|junk journaling|card making|bullet journals?|planners|photo albums?|photo books|bookbinding|vision board|miniature rooms|dollhouses?)\b/],
  writing: ["Writing and reading", /\b(writing|poetry|book ?shops?|book club|bookstore|library|zine|journaling|novels|life story|letter writing|pen pals)\b/],
  cooking: ["Cooking", /\b(cooking|cook at home|recipes?|meal prep|preserving|pickles|cookbook|pasta|dumplings?)\b/],
  baking: ["Baking", /\b(baking|sourdough|cake decorating|cookie decorating)\b/],
  coffee: ["Coffee and cafes", /\b(coffee|caf[eé]s?|bubble tea|tea shop|latte)\b/],
  bakeries: ["Bakeries and desserts", /\b(bakery|sweets|desserts?|donuts?|ice cream|brunch)\b/],
  asianfood: ["East and Southeast Asian food", /\b(japanese|sushi|ramen|korean|chinese|vietnamese|pho|(?<!muay )thai|asian|dim sum)\b/],
  southasian: ["Indian and South Asian food", /\b(indian|pakistani|sri lankan)\b/],
  mideast: ["Middle Eastern and Mediterranean food", /\b(middle eastern|mediterranean|greek|lebanese|shawarma|turkish)\b/],
  latinfood: ["Mexican and Latin food", /\b(mexican( latin)?|tacos?|burritos?)\b/],
  afrocarib: ["African and Caribbean food", /\b(caribbean|ethiopian|jamaican|african food)\b/],
  italian: ["Italian food and pizza", /\b(italian|pizza)\b/],
  plantfood: ["Vegetarian and vegan food", /\b(vegan|vegetarian)\b/],
  markets: ["Markets", /\b(farmers market|markets?|makers market|craft fair|local food)\b/],
  drinks: ["Breweries and bars", /\b(brewer(y|ies)|taproom|wine(ry)?|cocktails?|bars?|bar pub|pubs?|cider\w*)\b/],
  nightlife: ["Clubs and late nights", /\b(night ?clubs?|dj|edm|nye|rave|karaoke|system saturdays)\b/],
  trivia: ["Trivia and pub games", /\b(trivia|darts|billiards|bowling|axe throwing|escape room|pub games)\b/],
  festivals: ["Festivals", /\b(festivals?|fest|carnival|parade|christmas market|cultural festival|food festival)\b/],
  gardening: ["Plants and gardening", /\b(plants?|houseplants|gardens?|gardening|flower shows?|garden clubs?|vegetables|flowers to cut|garden centre|florist)\b/],
  animals: ["Animals", /\b(animals?|dog park|horse riding|animal shelter|petting|zoo|wildlife|birds|birdwatching)\b/],
  cars: ["Cars", /\b(cars?|automotive|karting|car show)\b/],
  coding: ["Tech and coding", /\b(coding|tech|web development|programming|robotics|3d printing|ai)\b/],
  space: ["Science and space", /\b(science|astronomy|star ?gazing|observatory)\b/],
  languages: ["Languages", /\b(languages?|language school|french|spanish|asl)\b/],
  volunteering: ["Volunteering", /\b(volunteer(ing)?|helping people|food bank|civic)\b/],
  daytrips: ["Day trips", /\b(day trips?|small town|road trip|weekend trip|day trip)\b/],
  bigtrips: ["Bigger trips", /\b(big trip|bigger trips)\b/],
  thrills: ["Thrills", /\b(thrills|theme park|paintball|trampoline park|skydiv\w*|zipline|go karts?|archery)\b/],
  business: ["Starting something of your own", /\b(side business|side hustle|entrepreneur\w*|reselling|freelance)\b/],
} satisfies Record<string, [string, RegExp]>;

export type Topic = keyof typeof TOPICS;
const LIST = Object.entries(TOPICS) as [Topic, [string, RegExp]][];
export const isTopic = (t: string): t is Topic => Object.hasOwn(TOPICS, t);
export const topicLabel = (t: Topic) => TOPICS[t][0];

/** What a listing, event or post says about itself. */
export interface About { category?: string; tags?: string[]; title?: string }

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9é|]+/g, " ").trim(); // "|" keeps two tags from reading as one phrase

/** Topics mentioned in some text ("I want to get into hiking and cars"). */
export function topicsIn(text: string): Topic[] {
  const t = plain(text);
  return t ? LIST.filter(([, [, re]]) => re.test(t)).map(([k]) => k) : [];
}

const BROAD: Record<string, Topic> = { music: "livemusic", nightlife: "nightlife", sports: "watching" };

// Listings are kept in memory between pages (allPublished), so each one is only read for topics once.
const known = new WeakMap<object, Topic[]>();
export function topicsOf(a: About): Topic[] {
  let t = known.get(a);
  if (!t) {
    // Brackets list examples ("Sports cards (hockey, basketball)"), not what it's about.
    t = topicsIn(`${(a.tags ?? []).join(" | ")} | ${(a.title ?? "").replace(/\([^)]*\)/g, " ")}`);
    // Events often carry one broad tag. On its own it says enough; next to others ("music" on a spin class) it doesn't.
    if (!t.length && a.tags?.length === 1 && Object.hasOwn(BROAD, a.tags[0])) t = [BROAD[a.tags[0]]];
    known.set(a, t);
  }
  return t;
}
