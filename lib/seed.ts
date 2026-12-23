// Seeded DEMO data. Every business and activity here is fictional and marked
// isDemo: true. Prices, times and links are illustrative, not real offers.
import type { Activity, Business, Category, Energy, Social, User } from "./types";
import type { Database } from "./db";
import { insertActivities, insertActivity, insertBusiness, insertUser } from "./repo";
import { eateryActivities, EATERIES } from "./eateries";
import { gymActivities, GYMS } from "./gyms";
import { hobbyActivities, HOBBY_PLACES } from "./hobbies";
import { styleActivities, STYLE_SHOPS } from "./style";
import { ALL_GUIDES, guideActivities } from "./guides";
import { DAY_TRIPS, TRIP_PHOTO_FIX } from "./trips";
import { hashPassword } from "./password";
import { unsplash } from "./photos";
import { assignUsername } from "./social";
import { LONDON_PLACES, RELINK_DEMO_POSTS, SUPERSEDED_DEMO, type LondonPlace } from "./london";
import { seedLeagues } from "./leagues";
import { seedSpots } from "./spots";
import { seedToronto } from "./toronto";
import { MASTER_COUNT, masterActivities } from "./master";
import { seedCityEvents } from "./cityEvents";

const G: Record<Category, string> = {
  food: "linear-gradient(160deg,#ff9a62,#ff5e62)",
  movement: "linear-gradient(160deg,#43e97b,#38a3d1)",
  creative: "linear-gradient(160deg,#f7971e,#c86dd7)",
  collecting: "linear-gradient(160deg,#5f72bd,#9b23ea)",
  travel: "linear-gradient(160deg,#4facfe,#00c9a7)",
  learning: "linear-gradient(160deg,#fbc2eb,#7f7fd5)",
  community: "linear-gradient(160deg,#f6d365,#fd8064)",
  career: "linear-gradient(160deg,#30cfd0,#5b3f9c)",
  nightlife: "linear-gradient(160deg,#141e30,#7b4397)",
};

type Row = [
  title: string,
  category: Category,
  emoji: string,
  summary: string,
  tags: string[],
  costTier: 0 | 1 | 2 | 3,
  costText: string,
  timeText: string,
  energy: Energy,
  social: Social,
  location: string | undefined,
  howToBegin: string[],
];

const ROWS: Row[] = [
  // Food & cooking
  ["Hand-rolled pasta night", "food", "🍝", "Learn to make fresh tagliatelle from flour and eggs in a small evening class, then eat what you made.", ["cooking", "class", "hands-on", "italian"], 2, "~$65 per person", "2.5 hours, weeknights", "medium", "social", "Downtown London (Demo Kitchen Co.)", ["Pick a date that works", "Bring an apron if you have one", "Book a spot via the link"]],
  ["Sourdough from scratch", "food", "🍞", "Start a sourdough starter this week and bake your first loaf next weekend. Slow, satisfying, and cheap.", ["baking", "solo", "slow-hobby", "home"], 1, "~$15 in flour and a jar", "10 min/day for a week, then a baking afternoon", "low", "solo", undefined, ["Mix equal parts flour and water in a jar", "Feed it daily for 5–7 days", "Follow a beginner loaf recipe"]],
  ["Dumpling-folding workshop", "food", "🥟", "A friendly two-hour class on folding pleated dumplings, then eating them together.", ["cooking", "class", "hands-on", "asian-cuisine"], 2, "~$45", "2 hours, Saturday afternoons", "low", "social", "Old East Village (demo)", ["Book a Saturday session", "No experience needed", "Take leftovers home"]],
  ["Market-to-table Saturday", "food", "🥕", "Wander a farmers' market with $20, buy three things you have never cooked, and figure out dinner.", ["market", "cooking", "budget", "explore"], 1, "$20 budget", "Saturday morning + dinner", "medium", "either", "Any local farmers' market", ["Set a $20 cap", "Pick 3 unfamiliar ingredients", "Search one recipe per ingredient"]],
  ["Hot-sauce fermentation kit", "food", "🌶️", "Ferment your own hot sauce in a mason jar. Two weeks of anticipation, one very personal bottle.", ["fermentation", "home", "slow-hobby", "solo"], 1, "~$20", "30 min setup, 2 weeks waiting", "low", "solo", undefined, ["Buy peppers, salt, a jar", "Make a 3% brine", "Taste after 10 days"]],
  // Movement
  ["Intro to bouldering", "movement", "🧗", "Climbing without ropes on short walls. Beginners get a 20-minute safety intro and rental shoes.", ["climbing", "fitness", "puzzle", "beginner-friendly"], 2, "~$30 day pass + rentals", "1.5–2 hours, any evening", "high", "either", "Demo Boulder Gym, north London", ["Go on a weeknight when it's quieter", "Ask for the intro orientation", "Start on the easiest coloured routes"]],
  ["Thames Valley Trail sunrise walk", "movement", "🌅", "A free, gentle morning walk along the river trail. Bring a coffee and watch the city wake up.", ["hiking", "outdoors", "free", "nature", "quiet"], 0, "Free", "1 hour, early morning", "low", "either", "Thames Valley Parkway", ["Check sunrise time", "Pick a 3 km stretch", "Invite one friend, or don't"]],
  ["Rec-league pickleball", "movement", "🏓", "Drop-in pickleball is easy to learn in one evening and very social. Paddles available to borrow.", ["sports", "league", "social", "beginner-friendly"], 1, "~$8 drop-in", "2 hours, weeknights", "medium", "social", "Community centre (demo)", ["Find a drop-in night", "Wear court shoes", "Tell people it's your first time"]],
  ["Couch-to-5K with a run club", "movement", "🏃", "A beginner run club that meets weekly. Nobody gets left behind; the coffee after is mandatory.", ["running", "club", "fitness", "habit"], 0, "Free", "45 min, weekly", "high", "social", "Demo Run Club, Wortley Village", ["Show up to one Sunday run", "Walk breaks are allowed", "Track nothing for the first month"]],
  ["Golf simulator night", "movement", "⛳", "Swing at virtual courses around the world. Low pressure, great with friends, no dress code.", ["golf", "friends", "indoor", "night-out"], 2, "~$45/hour per bay (split it)", "1–2 hours", "low", "social", "Demo Swing Lounge", ["Book a bay for 3–4 people", "Ask staff for a quick lesson", "Try a famous course"]],
  ["Paddleboard the Fanshawe reservoir", "movement", "🏄", "Rent a board for an afternoon on calm water. Falling in is part of it.", ["water", "outdoors", "summer", "adventure"], 2, "~$40 rental", "Half day, summer weekends", "high", "either", "Fanshawe area (demo rental)", ["Check the weather", "Rent with a life jacket", "Stay close to shore at first"]],
  // Creative
  ["Pottery wheel taster", "creative", "🏺", "Get your hands muddy on a pottery wheel. You'll make something lopsided and love it.", ["pottery", "class", "hands-on", "art"], 2, "~$55, includes firing", "2 hours", "low", "either", "Forest City Clay Collective (demo)", ["Book a taster session", "Wear clothes that can get dirty", "Pick up your piece after firing"]],
  ["Film photography walk", "creative", "📷", "Shoot one roll of 35mm film around downtown. No screen, no retakes, real anticipation.", ["photography", "film", "walk", "slow-hobby"], 2, "~$35 film + developing", "Afternoon + 1 week wait", "low", "solo", "Downtown London", ["Buy a disposable or borrow a camera", "Shoot 24 frames in one walk", "Drop it at a lab"]],
  ["Open-mic as a listener (then a player)", "creative", "🎤", "Go to an open mic just to listen. If it pulls at you, sign up next month.", ["music", "live-music", "night-out", "courage"], 0, "Free–$5", "Evening", "medium", "social", "Demo Café & Stage", ["Go once to listen", "Talk to one performer", "Put your name down next time"]],
  ["Weekend woodworking: cutting board", "creative", "🪵", "Build an end-grain cutting board in a shared workshop with tools you don't need to own.", ["woodworking", "hands-on", "class", "tools"], 3, "~$120 incl. materials", "Two Saturday mornings", "medium", "either", "Demo Makerspace", ["Take the safety orientation", "Choose your wood", "Finish with food-safe oil"]],
  ["30-day sketchbook", "creative", "✏️", "One small drawing a day for a month. A cheap way to find out if you like drawing.", ["drawing", "art", "habit", "solo", "home"], 1, "~$15 sketchbook", "10 min/day", "low", "solo", undefined, ["Buy a pocket sketchbook", "Draw your coffee cup on day 1", "Skip days without guilt"]],
  ["Learn three chords on ukulele", "creative", "🎸", "Three chords unlock hundreds of songs. A borrowed ukulele and a free video course are all you need.", ["music", "instrument", "home", "beginner-friendly"], 1, "Free–$60", "15 min/day", "low", "solo", undefined, ["Borrow or buy a starter uke", "Learn C, G, Am", "Play one song badly, then well"]],
  // Collecting & niche
  ["Scale-model car build", "collecting", "🏎️", "If you like cars and detail work, a 1:24 model kit is a meditative, research-heavy rabbit hole.", ["cars", "models", "detail", "research", "home"], 2, "~$40 kit + paints", "Several evenings", "low", "solo", "Demo Hobby Shop", ["Pick a car you care about", "Buy a skill-level-2 kit", "Watch one build video first"]],
  ["Classic car show, as a spectator", "collecting", "🚗", "Walk a summer cruise-in, ask owners one question each, and discover restoration culture.", ["cars", "restoration", "outdoors", "community"], 0, "Free", "2 hours, summer evenings", "low", "either", "Demo cruise-in lot", ["Find a summer cruise-in", "Ask owners about their restore", "Note which era you love"]],
  ["Trading-card game night", "collecting", "🃏", "Card shops run beginner-friendly game nights with loaner decks. It's about play and people, not speculation.", ["cards", "games", "social", "strategy"], 1, "~$10 entry", "Weeknight evening", "low", "social", "Demo Card Shop", ["Ask for a loaner deck", "Learn one format", "Play for fun, not for value"]],
  ["Vintage thrift treasure hunt", "collecting", "🧥", "Give yourself $30 and an afternoon across three thrift shops. Find one thing with a story.", ["thrift", "vintage", "budget", "explore"], 1, "$30 budget", "Afternoon", "medium", "either", "Around London", ["Map 3 shops", "Set a theme (records? jackets?)", "Ask the staff what's weird today"]],
  ["Restore a thrifted bike", "collecting", "🚲", "Pick up a cheap old bike and bring it back to life at a community repair night.", ["bikes", "restoration", "tools", "hands-on"], 1, "~$50 bike + parts", "A few evenings", "medium", "either", "Demo Community Bike Shop", ["Find a used bike under $50", "Bring it to a repair night", "Learn brakes first"]],
  // Travel & anticipation
  ["Day trip to Port Stanley", "travel", "🏖️", "A 40-minute drive to a lake beach town. Fish & chips, a pier, and a sunset over Lake Erie.", ["day-trip", "beach", "summer", "friends"], 1, "Gas + ~$20 food", "Full day", "low", "either", "Port Stanley, ON", ["Pick a clear day", "Carpool with friends", "Stay for sunset"]],
  ["Plan a dream trip (just plan it)", "travel", "🗺️", "Pick a place you'd love to go and build a dreamy itinerary on your board. Anticipation counts as joy.", ["planning", "travel", "anticipation", "home", "free"], 0, "Free to plan", "An evening", "low", "solo", undefined, ["Pick a destination", "Save 5 things you'd do there", "Estimate a rough budget"]],
  ["Waterfall hunting near Hamilton", "travel", "💧", "Hamilton has dozens of waterfalls. Pick three on one loop and make a day of it.", ["day-trip", "hiking", "nature", "photography"], 1, "Gas + parking", "Full day", "high", "either", "Hamilton, ON", ["Check which trails are open", "Wear real shoes", "Go early on weekends"]],
  ["Toronto by train, no agenda", "travel", "🚆", "Take the train to Toronto and spend the day in one neighbourhood you have never walked.", ["day-trip", "city", "explore", "solo"], 2, "~$60 return + food", "Full day", "medium", "either", "Toronto, ON", ["Book an off-peak train", "Pick one neighbourhood", "Eat somewhere with a line"]],
  // Learning
  ["Language exchange café", "learning", "🗣️", "Trade 30 minutes of English for 30 minutes of Spanish (or French, or Mandarin) over coffee.", ["language", "social", "conversation", "free"], 0, "Free (buy a coffee)", "1.5 hours, weekly", "medium", "social", "Demo Library branch", ["Pick a language", "Learn 10 greetings first", "Show up and say it's your first time"]],
  ["Book club for people who don't finish books", "learning", "📚", "Short books, low pressure, honest conversation. Finishing is optional; showing up is the point.", ["books", "club", "conversation", "quiet"], 0, "Free", "Monthly evening", "low", "social", "Demo bookshop", ["Grab this month's short read", "Read what you can", "Come with one question"]],
  ["Stargazing with a free app", "learning", "🔭", "Drive 20 minutes out of the city on a clear night and learn five constellations.", ["astronomy", "outdoors", "night", "quiet", "free"], 0, "Free", "2 hours, clear nights", "low", "either", "Outside city lights", ["Check the cloud forecast", "Download a sky-map app", "Bring a blanket"]],
  ["Intro to coding a tiny game", "learning", "🕹️", "Make a playable mini-game in a weekend with a free beginner engine. Ship something silly.", ["coding", "games", "project", "home"], 0, "Free", "A weekend", "medium", "solo", undefined, ["Install a free beginner engine", "Follow one 1-hour tutorial", "Change one thing and make it yours"]],
  ["First aid certification", "learning", "⛑️", "A one-day course that makes you the useful person in an emergency. Practical and confidence-building.", ["skills", "course", "useful", "certification"], 3, "~$110", "1 full day", "medium", "social", "Demo training centre", ["Pick a Saturday course", "Bring lunch", "Keep the certificate current"]],
  // Community
  ["Volunteer at a community garden", "community", "🌱", "Spend a morning weeding, planting and chatting. Leave with dirt under your nails and new acquaintances.", ["volunteering", "outdoors", "gardening", "free"], 0, "Free", "3 hours, weekend mornings", "medium", "social", "Demo Community Garden", ["Sign up for one shift", "Wear gloves", "Ask what grows best here"]],
  ["Board-game café meetup", "community", "🎲", "Join a weekly table of strangers who are very excited to teach you a game.", ["games", "meetup", "social", "indoor"], 1, "~$8 table fee", "Evening", "low", "social", "Demo Game Café", ["Go to the newcomer table", "Ask for a 30-minute game", "Come back next week"]],
  ["Live music: a genre you never listen to", "community", "🎷", "Pick the show on this week's calendar you'd normally skip. Jazz, folk, metal: go anyway.", ["live-music", "night-out", "explore", "music"], 1, "$0–25", "Evening", "medium", "either", "Demo Music Hall", ["Scan this week's local listings", "Pick the least-you show", "Stay for one full set"]],
  ["Run a neighbourhood clean-up", "community", "🧹", "Gather a few people for an hour of litter pickup. Low commitment, visible impact.", ["volunteering", "outdoors", "leadership", "free"], 0, "Free", "1 hour", "medium", "social", undefined, ["Pick a park or street", "Bring bags and gloves", "Post a before/after photo"]],
  ["Rec-league trivia team", "community", "🧠", "Form a team of four for weekly pub trivia. Losing together is half the fun.", ["trivia", "friends", "night-out", "games"], 1, "~$5 per person", "Weeknight evening", "low", "social", "Demo Pub", ["Recruit three friends", "Pick a terrible team name", "Commit to four weeks"]],
  // Career & ambition
  ["Coffee with someone in a job you're curious about", "career", "☕", "Ask one person whose work intrigues you for 20 minutes. Most people say yes.", ["networking", "career-exploration", "conversation", "free"], 0, "Cost of a coffee", "30 minutes", "medium", "social", undefined, ["Pick a role you're curious about", "Send a short, specific ask", "Prepare 3 questions"]],
  ["Weekend side-project sprint", "career", "🚀", "Pick a tiny idea and build a first version in 48 hours: a zine, an app, a pop-up stall.", ["side-project", "entrepreneurship", "project", "solo"], 0, "Free–$50", "A weekend", "high", "solo", undefined, ["Write the idea in one sentence", "Define 'done' for Sunday night", "Show it to one person"]],
  ["Startup pitch night, as an audience member", "career", "🎙️", "Watch founders pitch and ask yourself which problem you'd want to solve.", ["entrepreneurship", "events", "networking", "learning"], 0, "Free", "Evening", "low", "social", "Demo Innovation Hub", ["Find the next pitch night", "Bring one question", "Talk to one founder after"]],
  ["Teach a free skill-share session", "career", "🧑‍🏫", "You know something others want to learn. Run a one-hour session at a library or café.", ["teaching", "leadership", "community", "confidence"], 0, "Free", "1 hour + prep", "medium", "social", "Demo Library branch", ["Pick one skill you know well", "Book a free room", "Plan for 5 people"]],
];

// Photos: Unsplash (free to use under the Unsplash License, https://unsplash.com/license).
// Loaded from images.unsplash.com, so an internet connection is needed to see them.
const PHOTO_IDS = [
  "1771360873707-f435ef9732ea",
  "1613396874083-2d5fbe59ae79",
  "1496116218417-1a781b1c416c",
  "1526399743290-f73cb4022f48",
  "1567539549213-cc1697632146",
  "1564769662533-4f00a87b4056",
  "1581241652427-de33ff7083e1",
  "1659318006095-4d44845f3a1b",
  "1552674605-db6ffd4facb5",
  "1762952078331-a680492cffe3",
  "1765737410226-821698e82cd9",
  "1595351298020-038700609878",
  "1516961642265-531546e84af2",
  "1511671782779-c97d3d27a1d4",
  "1788296817269-8df0458ab799",
  "1501618669935-18b6ecb13d6d",
  "1518190171695-bbbb69c4a901",
  "1751662918533-e2ec5bfaf08e",
  "1505691730847-e62da813ed0e",
  "1782762042643-5b8142e68fc3",
  "1520006403909-838d6b92c22e",
  "1675798227643-da319f8ee8f7",
  "1599229526921-4f29d42b0b41",
  "1484480974693-6ca0a78fb36b",
  "1501761095094-94d36f57edbb",
  "1782553449220-469db36a555b",
  "1582298538104-fe2e74c27f59",
  "1763896081109-ed6bf56ae955",
  "1628498188873-579210ce622e",
  "1542751371-adc38448a05e",
  "1624638760852-8ede1666ab07",
  "1775568109786-18598bf7b294",
  "1629760946220-5693ee4c46ac",
  "1415201364774-f6f0bb35f28f",
  "1758599668426-1cf242bb7667",
  "1558210598-89ba75b1724e",
  "1495474472287-4d71bcdd2085",
  "1772235231771-f17980e811e4",
  "1505373877841-8d25f7d46678",
  "1524178232363-1fb2b075b655",
];

// Varied aspect ratios give the grid its masonry rhythm.
const RATIOS = [1.25, 1.5, 1.0, 1.4, 1.6, 1.15, 1.33];
export function demoPhoto(index: number) {
  const id = PHOTO_IDS[index];
  return id ? { url: unsplash(id, 600, RATIOS[index % RATIOS.length]), large: unsplash(id, 1100) } : undefined;
}

const DEMO_BUSINESSES = [
  "Demo Kitchen Co.",
  "Demo Boulder Gym",
  "Forest City Clay Collective (demo)",
  "Demo Card Shop",
  "Demo Swing Lounge",
];

export const DEMO_ADMIN_EMAIL = "admin@demo.local";

export function buildSeed(): { admin: User | null; businesses: Business[]; activities: Activity[] } {
  const createdAt = new Date().toISOString();
  const adminId = "usr_admin";
  // Locally there is a default admin password; online, an admin exists only if ADMIN_PASSWORD is set.
  const adminPassword = process.env.ADMIN_PASSWORD || (process.env.DATABASE_URL ? "" : "change-me-admin");
  const businesses: Business[] = DEMO_BUSINESSES.map((name, i) => ({
    id: `biz_demo_${i + 1}`,
    name,
    contactEmail: `owner${i + 1}@example.com`,
    website: "https://example.com",
    ownerUserId: adminPassword ? adminId : undefined,
    createdAt,
  }));
  const activities: Activity[] = ROWS.map((r, i) => {
    const [title, category, emoji, summary, tags, costTier, costText, timeText, energy, social, location, howToBegin] = r;
    const biz = businesses.find((b) => location?.includes(b.name.replace(" (demo)", "")));
    return {
      id: `act_${String(i + 1).padStart(3, "0")}`,
      title,
      summary,
      category,
      tags,
      costTier,
      costText,
      timeText,
      skillLevel: "beginner",
      energy,
      social,
      location,
      howToBegin,
      bookingUrl: biz ? "https://example.com/book" : undefined,
      media: { kind: "image", emoji, gradient: G[category], ...demoPhoto(i) },
      sourceUrl: "https://unsplash.com/license",
      permission: "licensed",
      businessId: biz?.id,
      status: "published",
      isDemo: true,
      quality: 0.6 + ((i * 7) % 5) / 10,
      createdAt: new Date(Date.now() - i * 36e5 * 20).toISOString(),
    };
  });
  const admin: User | null = adminPassword
    ? { id: adminId, email: DEMO_ADMIN_EMAIL, name: "Admin", passwordHash: hashPassword(adminPassword), role: "admin", createdAt }
    : null;
  return { admin, businesses, activities };
}

/** Loads demo content into an empty database. Does nothing once any activity exists. */
/** Adds built-in content that is missing. False when some of it failed, so the caller knows to try again. */
export async function seedDatabase(db: Database): Promise<boolean> {
  const seed = buildSeed();
  // The admin account is created once, when ADMIN_PASSWORD (or the local default) is available.
  if (seed.admin) {
    const exists = await db.query("select 1 from users where id = $1 or email = $2", [seed.admin.id, seed.admin.email]);
    if (!exists.length) await insertUser(db, seed.admin).catch(() => {}); // another server instance may have just created it
  }
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from activities");
  if (n > 0) return seedExtras(db);
  try {
    await db.transaction(async (tx) => {
      for (const b of seed.businesses) await insertBusiness(tx, { ...b, ownerUserId: undefined });
      for (const a of seed.activities) await insertActivity(tx, a);
    });
  } catch (e) {
    // Two server instances starting at once can both try; one wins, which is fine.
    const [{ n: after }] = await db.query<{ n: number }>("select count(*)::int as n from activities");
    if (after === 0) throw e;
  }
  return seedExtras(db);
}

/** Things added after launch: demo social content, and usernames for older accounts. */
async function seedExtras(db: Database): Promise<boolean> {
  const done = [await seedLondon(db), await seedEateries(db), await seedToronto(db), await seedSpots(db), await seedLeagues(db), await seedCityEvents(db)];
  await seedSocial(db);
  // Brand rename (Firsts -> Lively) for databases seeded before it.
  await db.query(
    "update users set username = 'lively.community', name = 'Lively Community (demo)', email = 'lively.community@demo.local' where username = 'firsts.community' and is_demo and not exists (select 1 from users where username = 'lively.community')",
  );
  for (const u of await db.query("select id, name from users where username is null")) {
    await db.transaction((tx) => assignUsername(tx, u.id, u.name)).catch(() => {});
  }
  return done.every(Boolean);
}

// ---------- demo social accounts & posts ----------
// Fictional accounts (all marked demo) so Reels and profiles aren't empty on day one.
// Their posts reuse the activities' Unsplash photos. They can't be logged into.

type DemoAccount = { username: string; name: string; bio: string; type: "person" | "business"; posts: [activity: number, caption: string][] };

const DEMO_ACCOUNTS: DemoAccount[] = [
  { username: "forestcityclay", name: "Forest City Clay Collective (demo)", type: "business", bio: "Community pottery studio · beginner wheel nights every Thursday · London ON", posts: [
    [12, "Your first bowl will be wonky. That's the point. Thursday wheel taster, no experience needed"],
    [15, "Not clay, but our neighbours at the wood shop let us crash their cutting-board class. Hands-on > scrolling."],
    [16, "30 days, one sketch a day. Who's in for January?"],
  ] },
  { username: "demokitchenco", name: "Demo Kitchen Co. (demo)", type: "business", bio: "Hands-on cooking classes for people who mostly order in", posts: [
    [1, "Flour, eggs, a fork. That's the whole pasta recipe. Friday class has 4 spots left."],
    [3, "Dumpling night: we fold, you fold, everyone eats the ugly ones."],
    [2, "Day 1 of a sourdough starter looks like nothing. Day 7 looks like this."],
    [5, "Fermenting hot sauce sounds scary. It's salt, peppers and patience"],
  ] },
  { username: "demoboulder", name: "Demo Boulder Gym (demo)", type: "business", bio: "Bouldering for total beginners. Shoes included on your first visit.", posts: [
    [6, "Nobody's watching you fall. Everyone's busy falling. Intro session Sundays."],
    [9, "Run club leaves from the front door Wednesdays at 6. Walk breaks encouraged."],
    [11, "Off the wall and on the water: paddleboard meetup at Fanshawe this weekend."],
  ] },
  { username: "democardshop", name: "Demo Card Shop (demo)", type: "business", bio: "Card games, model kits and a very loud Friday night.", posts: [
    [20, "Friday game night. Loaner decks for first-timers, no judgment if you've never played."],
    [18, "Someone's first scale model, start to finish in two Saturdays. Swipe-worthy patience."],
    [33, "Board-game café takeover: 200 games, you pick."],
  ] },
  { username: "demoswinglounge", name: "Demo Swing Lounge (demo)", type: "business", bio: "Golf sims, live music and trivia. Come for one, stay for all three.", posts: [
    [10, "Never golfed? Perfect. The simulator doesn't judge your swing (much)."],
    [34, "Tonight's band plays a genre you've probably never searched for. Come anyway"],
    [36, "Trivia teams of 2–6. Solo? We'll put you on one."],
  ] },
  { username: "ldnoutdoors", name: "London Outdoors (demo)", type: "person", bio: "Getting outside around London ON, one small trip at a time", posts: [
    [7, "Sunrise on the Thames Valley Trail. Worth the 5:40 alarm, I promise."],
    [23, "Port Stanley day trip: beach, fries, back before dinner."],
    [25, "Waterfall season near Hamilton. Bring shoes you don't love."],
    [29, "Grabbed a free stargazing app, drove 20 minutes out of the city, saw Saturn"],
    [26, "Took the train to Toronto with no plan. Best Saturday this year."],
  ] },
  { username: "maya.makes", name: "Maya (demo)", type: "person", bio: "Trying one new thing a month. Currently: everything.", posts: [
    [13, "Film photo walk: 24 shots, no delete button, very good for overthinkers."],
    [17, "Three chords on a ukulele = about 400 songs. Week one"],
    [21, "Thrift haul for $14. The jacket is the whole personality now."],
    [22, "Restoring a $20 thrifted bike. YouTube is a great teacher."],
    [14, "Went to open mic just to listen. Signed up for next month"],
  ] },
  { username: "lively.community", name: "Lively Community (demo)", type: "business", bio: "Ideas, meetups and first tries around London ON.", posts: [
    [32, "The community garden needs hands on Saturday mornings. Zero experience needed"],
    [35, "Neighbourhood clean-up: an hour, a bag, and you'll know your street better."],
    [27, "Language exchange café: half English, half whatever you're learning."],
    [37, "Ask someone with a job you're curious about for 20 minutes over coffee. Most say yes."],
    [39, "Pitch night tip: go as an audience member first."],
  ] },
];

export async function seedSocial(db: Database) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from users where is_demo");
  if (n > 0) return;
  const acts = new Map((await db.query("select id, media from activities where is_demo")).map((r) => [r.id as string, r.media as { url?: string; large?: string }]));
  try {
    await db.transaction(async (tx) => {
      let t = Date.now();
      const postIds: string[] = [];
      for (const a of DEMO_ACCOUNTS) {
        const id = `usr_demo_${a.username.replace(/\W/g, "")}`;
        const first = acts.get(`act_${String(a.posts[0][0]).padStart(3, "0")}`);
        const avatar = first?.url?.replace(/w=\d+(&h=\d+)?/, "w=200&h=200");
        await tx.query(
          "insert into users (id,email,name,password_hash,role,username,bio,avatar_url,account_type,is_demo) values ($1,$2,$3,$4,'user',$5,$6,$7,$8,true)",
          [id, `${a.username}@demo.local`, a.name, "!demo-account-no-login", a.username, a.bio, avatar ?? null, a.type],
        );
        for (const [num, caption] of a.posts) {
          const actId = `act_${String(num).padStart(3, "0")}`;
          const media = acts.get(actId);
          if (!media?.large) continue;
          t -= 5 * 36e5;
          const pid = `pst_demo_${num}`;
          postIds.push(pid);
          await tx.query(
            "insert into posts (id,user_id,media_kind,media_url,caption,activity_id,is_demo,created_at) values ($1,$2,'image',$3,$4,$5,true,$6)",
            [pid, id, media.large, caption, RELINK_DEMO_POSTS[pid] ?? actId, new Date(t).toISOString()],
          );
        }
      }
      // A few likes and follows between demo accounts so counts aren't all zero.
      const ids = DEMO_ACCOUNTS.map((a) => `usr_demo_${a.username.replace(/\W/g, "")}`);
      for (const [i, uid] of ids.entries()) {
        for (const [j, other] of ids.entries()) if (i !== j && (i + j) % 3 !== 0) await tx.query("insert into follows (follower_id, followee_id) values ($1,$2) on conflict do nothing", [uid, other]);
        for (const [k, pid] of postIds.entries()) if ((k * 7 + i * 3) % 4 === 0) await tx.query("insert into post_likes (user_id, post_id) values ($1,$2) on conflict do nothing", [uid, pid]);
      }
    });
  } catch (e) {
    const [{ n: after }] = await db.query<{ n: number }>("select count(*)::int as n from users where is_demo");
    if (after === 0) throw e;
  }
}

// ---------- real London places ----------

export function londonActivities(): Activity[] {
  return [...LONDON_PLACES, ...DAY_TRIPS].map((p) => placeActivity(p, "ldn_"));
}

/** A hand-researched place (London or Toronto) as an activity. Photo "@n" means demo photo n. */
export function placeActivity(p: LondonPlace, prefix: string, createdAt = new Date().toISOString()): Activity {
    const id = p.photo?.startsWith("@") ? PHOTO_IDS[Number(p.photo.slice(1)) - 1] : p.photo;
    return {
      id: `${prefix}${p.key}`,
      title: p.title,
      summary: p.summary,
      category: p.category,
      tags: p.tags,
      costTier: p.costTier,
      costText: p.costText,
      timeText: p.timeText,
      skillLevel: "beginner",
      energy: p.energy,
      social: p.social,
      location: p.address,
      howToBegin: p.howToBegin,
      bookingUrl: p.website,
      media: { kind: "image", emoji: KIND_EMOJI[p.kind] ?? "📍", gradient: G[p.category], ...(id ? { url: unsplash(id, 600, 1.25), large: unsplash(id, 1100) } : {}) },
      sourceUrl: p.website,
      permission: "listing",
      status: "published",
      isDemo: false,
      quality: 0.85,
      createdAt,
      address: p.address,
      lat: p.lat,
      lng: p.lng,
      website: p.website,
      placeKind: p.kind,
    };
}
const KIND_EMOJI: Record<string, string> = { court: "🏀", park: "🌳", trip: "🚗", club: "🤝", venue: "📍" };

/** Adds any real places not yet in the database. The first time, it also retires the fictional duplicates. */
export async function seedLondon(db: Database): Promise<boolean> {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from activities where id like 'ldn\\_%'");
  if (n >= LONDON_PLACES.length + DAY_TRIPS.length) return true;
  return db.transaction(async (tx) => {
    await insertActivities(tx, londonActivities()); // "on conflict do nothing"
    for (const [id, photo] of Object.entries(TRIP_PHOTO_FIX)) {
      await tx.query("update activities set media = jsonb_set(jsonb_set(media, '{url}', to_jsonb($2::text)), '{large}', to_jsonb($3::text)) where id = $1", [id, unsplash(photo, 600, 1.25), unsplash(photo, 1100)]);
    }
    if (n === 0) {
      await tx.query("update activities set status = 'hidden' where id = any($1) and is_demo and status = 'published'", [SUPERSEDED_DEMO]);
      for (const [post, act] of Object.entries(RELINK_DEMO_POSTS)) await tx.query("update posts set activity_id = $2 where id = $1", [post, act]);
    }
  }).then(() => true).catch((e) => { console.error("seedLondon", e); return false; });
}

/**
 * Adds directory content that is not in the database yet: every place to eat (lib/eateries.ts),
 * gyms and pools (lib/gyms.ts) and the guides (lib/guides). Cheap when nothing is missing.
 */
export async function seedEateries(db: Database): Promise<boolean> {
  const [c] = await db.query<{ eat: number; gym: number; sty: number; hob: number; gd: number; mst: number }>(
    "select count(*) filter (where place_kind = 'eatery')::int as eat, count(*) filter (where place_kind = 'gym')::int as gym, count(*) filter (where id like 'sty\\_%')::int as sty, count(*) filter (where id like 'hob\\_%')::int as hob, count(*) filter (where id like 'gd\\_%')::int as gd, count(*) filter (where id like 'mst\\_%' or id like 'osm\\_%' or id like 'idea\\_%' or id like 'fest\\_%')::int as mst from activities",
  );
  const todo = [
    ...(c.eat < EATERIES.length ? eateryActivities() : []),
    ...(c.gym < GYMS.length ? gymActivities() : []),
    ...(c.sty < STYLE_SHOPS.length ? styleActivities() : []),
    ...(c.hob < HOBBY_PLACES.length ? hobbyActivities() : []),
    ...(c.gd < ALL_GUIDES.length ? guideActivities() : []),
    ...(c.mst < MASTER_COUNT ? masterActivities(demoPhoto) : []),
  ];
  if (!todo.length) return true;
  return db.transaction((tx) => insertActivities(tx, todo)).then(() => true).catch((e) => { console.error("seedDirectories", e); return false; });
}
