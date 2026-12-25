// The skills a video can be tagged with ("Gym, then Bench press", "Music, then Guitar"), and where each
// one lives in the app. Pure: no database here. Gym skills are the exercise guide's own moves, so a
// video lands beside the written how-to and inside every program that uses the move.
import { EXERCISES, MOVE_GROUPS } from "./programs/exercises";
import type { PostTopic } from "./postTopics";
import { MAX_PICKS } from "./skillLabels";

export type SkillArea = "gym" | "sports" | "dance" | "music" | "performing" | "art" | "making" | "food" | "outdoors" | "games" | "beauty" | "home" | "tech" | "learning";
const TOPIC: Record<SkillArea, PostTopic> = {
  gym: "fitness", sports: "fitness", dance: "fitness", music: "music", performing: "music", art: "making", making: "making",
  food: "food", outdoors: "outdoors", games: "making", beauty: "style", home: "learning", tech: "learning", learning: "learning",
};

/** What a video does for someone learning. "song" is only offered for music. */
export const VIDEO_KINDS = ["lesson", "song", "doing"] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];
export const isVideoKind = (v: unknown): v is VideoKind => VIDEO_KINDS.includes(v as VideoKind);
export const kindsFor = (area: SkillArea): VideoKind[] => (area === "music" ? ["lesson", "song", "doing"] : ["lesson", "doing"]);
export interface Skill {
  id: string; name: string; area: SkillArea;
  /** Kind of move, for gym skills. */ group?: string;
  /** Other words people use, for search and suggestions. */ also: string[];
  /** Ideas, guides and classes about this skill. Their pages show its videos. */ activities: string[];
}
/** The little the picker needs. */
export type SkillOption = Pick<Skill, "id" | "name" | "area" | "group" | "also">;

// "id | Name | other words | ideas it covers | other guides". No ideas listed: the idea with the same id. "-": none.
const LIST: Partial<Record<SkillArea, string>> = {
  sports: `
    soccer | Soccer | football skills, futsal | -
    basketball | Basketball | hoops, jump shot, dribbling | -
    volleyball | Volleyball | spiking, serving | beach-volleyball
    hockey | Hockey | skating, shinny, stickhandling | rec-ice-hockey-and-shinny, ball-hockey
    baseball | Baseball and softball | batting, pitching | -
    football | Football | throwing a football | flag-football
    rugby | Rugby | |
    cricket | Cricket | |
    curling | Curling | |
    ultimate-frisbee | Ultimate frisbee | |
    tennis | Tennis | |
    pickleball | Pickleball | |
    lawn-bowling | Lawn bowling and bocce | shuffleboard, lawn bowls | lawn-bowling, bocce-and-shuffleboard
    tai-chi | Tai chi | qigong |
    aquafit | Aquafit | water aerobics |
    barre | Barre | |
    badminton | Badminton | |
    squash | Squash and racquetball | | squash-and-racquetball
    table-tennis | Table tennis | ping pong |
    padel | Padel | |
    golf | Golf | golf swing, putting | golf
    disc-golf | Disc golf | |
    running | Running | 5k, 10k, half marathon | training-for-a-5k-half-marathon, trail-running, run-your-first-5k | gd_workout-couch-to-5k
    swimming | Swimming | front crawl, freestyle stroke | swimming-lessons-adult
    cycling | Cycling | road bike, spin | spin-and-cycling-classes, bike-touring-and-gravel-riding | gd_class-spin
    calisthenics | Calisthenics | handstand, muscle up |
    olympic-lifting | Olympic lifting | snatch, clean and jerk, powerlifting | powerlifting-and-olympic-lifting
    pilates | Pilates | reformer | pilates-mat-and-reformer | gd_class-pilates
    yoga | Yoga | stretching, chair yoga | yoga, gentle-yoga-and-stretching
    boxing | Boxing | | boxing | gd_class-boxing
    muay-thai | Muay Thai and kickboxing | | muay-thai-and-kickboxing | gd_class-muay-thai
    bjj | Brazilian jiu-jitsu | bjj, grappling | brazilian-jiu-jitsu | gd_class-bjj
    martial-arts | Karate, taekwondo and judo | martial arts | karate-taekwondo-judo | gd_class-karate-taekwondo
    fencing | Fencing | |
    archery | Archery | |
    climbing | Climbing | bouldering, rock climbing | rock-climbing-outdoors
    skateboarding | Skateboarding | ollie, kickflip | skateboarding, longboarding
    roller-skating | Roller and inline skating | rollerblading | roller-skating-and-roller-derby, inline-skating
    ice-skating | Ice skating | | outdoor-skating
    mountain-biking | BMX and mountain biking | | bmx-and-mountain-biking
    skiing | Skiing | | cross-country-skiing
    snowboarding | Snowboarding | | -`,
  dance: `
    salsa-bachata | Salsa and bachata | latin dance | salsa-and-bachata | gd_class-salsa-bachata
    hip-hop-dance | Hip-hop and street dance | breaking, popping | hip-hop-and-street-dance | gd_class-studio-dance
    k-pop-dance | K-pop dance covers | | k-pop-dance-covers
    swing-dance | Swing and lindy hop | | swing-and-lindy-hop
    ballroom | Ballroom | waltz, tango |
    ballet | Ballet and contemporary | | contemporary-and-ballet-adult-beginner
    line-dancing | Line dancing | country dance |
    folk-dancing | Folk and country dancing | square dancing, scottish country dancing | folk-and-country-dancing
    dance-fitness | Dance fitness | zumba |
    bollywood-dance | Belly dance and Bollywood | | belly-dance-and-bollywood
    pole-fitness | Pole fitness | | pole-fitness | gd_class-pole-fitness`,
  music: `
    guitar | Guitar | acoustic, electric guitar, chords, riff, strumming |
    piano | Piano and keyboard | | piano-and-keyboard
    drums | Drums | drumming |
    bass-guitar | Bass guitar | bassline |
    ukulele | Ukulele | uke |
    violin | Violin and fiddle | | violin-and-fiddle
    singing | Singing | vocals, voice lesson | singing-lessons, choirs, karaoke
    djing | DJing | beatmatching, mixing songs | djing | gd_hustle-dj
    music-production | Music production | ableton, fl studio, beats | music-production-ableton-fl-studio, synthesizers-and-modular | gd_hustle-music-production
    songwriting | Songwriting | |
    band-instruments | Band instruments | trumpet, clarinet, saxophone, flute, concert band | community-band
    rapping | Rapping and freestyle | | rapping-and-freestyle
    live-sound | Recording and live sound | audio engineering | audio-engineering-and-live-sound`,
  performing: `
    stand-up | Stand-up comedy | | stand-up-comedy-open-mic, do-your-first-stand-up-set
    improv | Improv | | improv-classes
    acting | Acting | theatre, monologue | community-theatre, musical-theatre
    voice-acting | Voice acting | |
    magic | Magic and card tricks | | magic-tricks-and-card-magic
    juggling | Juggling and flow arts | poi | juggling-poi-and-flow-arts
    aerial-silks | Aerial silks and circus | trapeze | aerial-silks-and-circus-arts
    public-speaking | Public speaking | speech, presentation | public-speaking-toastmasters, debate
    podcasting | Podcasting | |`,
  art: `
    drawing | Drawing and sketching | portrait | drawing-and-sketching, life-drawing-figure-drawing, urban-sketching
    watercolour | Watercolour | watercolor |
    painting | Acrylic and oil painting | | acrylic-painting, oil-painting, sip-and-paint-nights
    printmaking | Printmaking | lino | printmaking-lino-block
    easy-art | Colouring and paint by numbers | colouring books, diamond painting | adult-colouring-books, paint-by-numbers, diamond-painting
    street-art | Murals and street art | graffiti | mural-and-street-art
    digital-art | Digital illustration | procreate | digital-illustration-procreate
    tattoo-art | Tattoo art | flash | tattoo-art-flash-design
    calligraphy | Calligraphy and lettering | | calligraphy-and-hand-lettering
    photography | Photography | camera, portraits | photography-digital, photo-walks, nature-photography, photo-shoot-with-friends | gd_hobby-photo-walk, gd_biz-photography, gd_hustle-stock-photography
    film-photography | Film photography | 35mm, darkroom |
    astrophotography | Astrophotography | |
    video-making | Filming and video editing | videography, premiere, capcut, davinci | videography-and-editing, short-film-making, video-editing | gd_hustle-video-editing
    drone-flying | Drone flying | | drone-photography
    creative-writing | Creative writing | poetry, novel, screenwriting | creative-writing, poetry-and-spoken-word, screenwriting, nanowrimo-style-writing-sprints, letter-writing-and-pen-pals`,
  making: `
    pottery | Pottery | wheel throwing, ceramics | pottery-wheel-throwing, hand-building-pottery, make-your-first-mug-on-a-wheel
    knitting | Knitting | wool, scarves | knitting, charity-knitting-and-sewing
    rug-hooking | Punch needle and rug hooking | | punch-needle-and-rug-hooking
    crochet | Crochet | amigurumi |
    embroidery | Embroidery and cross-stitch | | embroidery, cross-stitch
    sewing | Sewing | | sewing-and-garment-making, sewing-repairs, upcycling-and-visible-mending
    quilting | Quilting | |
    macrame | Macramé | | macram
    rug-tufting | Rug tufting | | tufting-rugs
    screen-printing | Screen printing | | screen-printing-t-shirts
    woodworking | Woodworking | woodwork, joinery | woodworking, carpentry-basics
    wood-turning | Wood turning | lathe | wood-turning-lathe
    wood-carving | Wood carving | whittling | whittling-and-wood-carving, spoon-carving
    resin-art | Epoxy resin | | epoxy-resin-river-tables-and-art
    blacksmithing | Blacksmithing | forging | blacksmithing-and-forging
    welding | Welding | | welding-basics
    jewellery | Jewellery making | jewelry, silversmithing | jewellery-making-silversmithing, polymer-clay-jewellery, beading-and-friendship-bracelets
    leatherworking | Leatherworking | |
    stained-glass | Stained glass | |
    glass-blowing | Glass blowing | | glass-blowing, fused-glass
    bookbinding | Bookbinding | |
    paper-crafts | Scrapbooks and paper crafts | scrapbooking, card making, bullet journal, photo album | scrapbooking-and-junk-journaling, card-making, photo-albums, planners-and-bullet-journals, vision-board-night
    miniatures | Dollhouses and miniatures | book nook | dollhouses-and-miniature-rooms
    origami | Origami | |
    candle-making | Candle making | | candle-making | gd_hustle-candle-making
    soap-making | Soap making | |
    flower-arranging | Flower arranging | | flower-arranging-and-dried-flowers, wreath-making-seasonal
    furniture-flipping | Furniture flipping | refinishing |
    miniature-painting | Miniature painting | warhammer | miniature-painting-warhammer-d-d-minis, warhammer-40k-age-of-sigmar
    model-kits | Model kits | gunpla | model-kits-gunpla-tamiya
    cosplay | Cosplay making | | cosplay-making
    3d-printing | 3D printing | |
    laser-cutting | Laser cutting | |`,
  food: `
    cooking | Cooking | knife skills, recipe | cooking-basics, cooking-classes, meal-prep, cook-a-dinner-party-for-6, family-recipe-book, cookbook-club
    bread-baking | Bread baking | sourdough | sourdough-and-bread-baking
    cake-decorating | Cakes and baking | cake, cookies, pastry | cake-decorating, cookie-decorating | gd_hustle-home-baking
    bbq | BBQ and smoking | grilling, brisket | bbq-and-smoking
    preserving | Jam, pickles and preserving | canning | jam-pickles-and-preserving
    fermentation | Fermentation | kimchi, kombucha | fermentation-kimchi-kombucha
    pasta-making | Pasta making | |
    sushi-making | Sushi making | |
    coffee | Coffee and latte art | espresso | coffee-latte-art-home-espresso
    cocktails | Cocktails and mocktails | mixology, bartending | mixology
    home-brewing | Home brewing | | home-brewing-beer`,
  outdoors: `
    hiking | Hiking and camping | tent, backpacking | hiking, car-camping, camp-overnight
    paddling | Kayaking and canoeing | portage | kayaking-and-canoeing, backcountry-canoe-trips
    paddleboarding | Paddleboarding | sup | stand-up-paddleboarding
    sailing | Sailing | |
    surfing | Surfing | | surfing-great-lakes
    scuba-diving | Scuba diving | | scuba-diving-certification
    fishing | Fishing | fly fishing, casting | fishing, ice-fishing
    bushcraft | Bushcraft and survival | | bushcraft-and-survival-skills
    horseback-riding | Horseback riding | |
    birdwatching | Birdwatching | birding, bird feeder | birdwatching, backyard-bird-feeding
    gardening | Gardening | growing vegetables, pollinator garden | gardening-community-plots, growing-vegetables, cut-flower-garden, pollinator-garden, garden-clubs-and-flower-shows
    houseplants | Houseplants and bonsai | propagating | houseplants, bonsai, plants-rare-houseplants | gd_hobby-houseplants
    beekeeping | Beekeeping | |`,
  games: `
    chess | Chess | openings |
    card-games | Euchre, cribbage and bridge | card games | euchre, cribbage, bridge-card-game
    puzzles | Puzzles and crosswords | jigsaw, word search, sudoku | jigsaw-puzzles, crosswords-and-word-games, puzzles-jigsaw-cryptic-crosswords
    mahjong | Mahjong | | mahjong-nights, go-mahjong-and-backgammon
    crokinole | Crokinole | |
    speedcubing | Rubik's cube | speedcubing | rubik-s-cube-speedcubing
    dungeons-and-dragons | Dungeons & Dragons | dnd, d&d | dungeons-dragons, play-your-first-d-d-session
    trading-cards | Trading card games | pokemon, magic the gathering | pok-mon-tcg-league-play, pok-mon-tcg-collecting, magic-the-gathering-commander-draft-friday-night, one-piece-card-game, disney-lorcana, yu-gi-oh
    lego | LEGO building | moc | lego-mocs-my-own-creations, lego-building-sets, build-your-first-big-lego-set
    fighting-games | Fighting games | street fighter, tekken | fighting-game-locals
    rc-cars | RC cars, boats and planes | | rc-cars-boats-and-drones`,
  home: `
    home-repair | Home repair and DIY | drywall, plumbing, painting a room | home-repair-and-diy, basic-electrical-and-plumbing
    car-care | Car care and repair | oil change, detailing | basic-car-maintenance, auto-mechanics | gd_biz-detailing
    bike-repair | Bike repair | flat tire | bike-repair | gd_hustle-bike-flipping
    decorating | Decorating a room | interior design, room makeover | decorate-your-room`,
  beauty: `
    makeup | Makeup | | makeup-artistry
    nail-art | Nail art | nails, manicure |
    skincare | Skincare | skin care, face mask | skincare-routine, spa-night-at-home
    braiding | Braiding and hairstyling | braids, updo | braiding-and-hairstyling
    hair | Barbering and haircuts | haircut, fade | barbering-and-hair`,
  tech: `
    coding | Coding | python, javascript, programming | coding-python-web-dev | gd_skill-web-developer
    websites | Building a website | web design | building-a-website | gd_hustle-first-website-ai, gd_biz-web-design
    game-development | Game development | unity, godot | game-development, game-jams | gd_hustle-first-video-game
    graphic-design | Graphic and app design | figma, canva, ux | graphic-design-figma-canva, ux-ui-design
    3d-modelling | 3D modelling | blender | 3d-modeling-blender
    spreadsheets | Spreadsheets and data | excel, sql | data-analysis-excel-sql | gd_skill-data-analyst
    electronics | Electronics and Arduino | soldering, raspberry pi | electronics-and-arduino
    ai-tools | AI tools | | ai-tools-for-work | gd_skill-ai-at-work, gd_hustle-ai-automation
    content-creation | Making content | content creator, streaming | social-media-content-creation, streaming-twitch-youtube | gd_hustle-content-creator, gd_hustle-ugc-creator
    reselling | Reselling and thrifting | flipping, sneakers | reselling-thrift-flipping | gd_hustle-sneaker-reselling, gd_hustle-marketplace-flipping, gd_biz-reselling, gd_style-thrift-flip`,
  learning: `
    languages | Languages | french, spanish, korean | learn-a-new-language, language-exchange-meetups
    sign-language | Sign language | asl | asl-american-sign-language
    meditation | Meditation and breathing | breathwork | meditation-and-mindfulness, breathwork
    astronomy | Astronomy | stargazing, telescope | astronomy, stargazing
    first-aid | First aid and CPR | | first-aid-and-cpr, wilderness-first-aid | gd_cert-first-aid
    typing | Touch typing | | typing-speed
    memory | Memory training | | memory-training
    family-history | Family history | genealogy, memoir, life story | genealogy, write-your-life-story, record-family-stories`,
};

const split = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const listed: Skill[] = Object.entries(LIST).flatMap(([area, text]) => text.trim().split("\n").map((line) => {
  const [id, name, also, ideas, guides] = line.split("|").map((x) => x.trim());
  const keys = ideas === "-" ? [] : split(ideas || id);
  return { id, name, area: area as SkillArea, also: split(also), activities: [...keys.flatMap((k) => [`idea_${k}`, `tor_idea_${k}`]), ...split(guides)] };
}));
const GYM_ALSO: Record<string, string[]> = { ohp: ["shoulder press", "military press"], rdl: ["rdl"], bench: ["bench", "benching"], "db-bench": ["dumbbell bench"], deadlift: ["deadlifts"], "back-squat": ["squat", "squats"], "pull-up": ["pullup", "chin-up"], "push-up": ["pushup"], bulgarian: ["bulgarian split squat"] };
const gym: Skill[] = Object.entries(EXERCISES).map(([id, e]) => ({ id: gymSkill(id), name: e.name, area: "gym", group: e.group, also: GYM_ALSO[id] ?? [], activities: [] }));

/** The skill for a move in the exercise guide. */
export function gymSkill(exerciseId: string) { return `gym-${exerciseId}`; }
export const exerciseOf = (s: Skill) => (s.area === "gym" ? EXERCISES[s.id.slice(4)] : undefined);

export const SKILLS: Skill[] = [...gym, ...listed];
export const GYM_GROUPS: string[] = MOVE_GROUPS;
const BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
const BY_ACTIVITY = new Map(SKILLS.flatMap((s) => s.activities.map((a) => [a, s] as const)));
export const skillById = (id: string) => BY_ID.get(id);
export const skillForActivity = (activityId: string) => BY_ACTIVITY.get(activityId);
export const skillHref = (id: string) => `/skills/${id}`;
export const topicOf = (s: Skill): PostTopic => TOPIC[s.area];
export const skillOptions = (): SkillOption[] => SKILLS.map(({ id, name, area, group, also }) => ({ id, name, area, group, also }));

/** Lessons elsewhere, for a skill nobody on Lively has filmed yet. */
export const lessonSearch = (s: Pick<Skill, "name" | "area">, kind: VideoKind = "lesson") =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(s.area === "gym" ? `${s.name} exercise how to form` : kind === "song" ? `easy ${s.name} songs for beginners tutorial` : `${s.name} lesson for beginners`)}`;

/** Keeps real skills only, once each. */
export const cleanSkills = (v: unknown): Skill[] => [...new Set(Array.isArray(v) ? v : [])].map((x) => (typeof x === "string" ? BY_ID.get(x) : undefined)).filter((s) => !!s).slice(0, MAX_PICKS);
