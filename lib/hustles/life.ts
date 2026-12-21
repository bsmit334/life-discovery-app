// "What it's actually like" for each side hustle: a plain description of a normal week, who it
// suits and who should skip it. Written to be honest, not motivational. No new prices or
// figures here: money facts live in data.ts next to their sources.

export interface HustleLife {
  /** A typical week, in plain words: what you actually spend the hours doing. */
  week: string;
  /** Good fit if you... (2-3 short lines) */
  fit: string[];
  /** Probably skip it if you... (1-2 short lines) */
  skip: string[];
}

export const HUSTLE_LIFE: Record<string, HustleLife> = {
  "sneaker-reselling": {
    week: "Most of the work happens on your phone: watching release calendars, entering raffles, checking what pairs sold for last week, and messaging buyers. When a pair lands you photograph it, list it, and either ship it to a platform for authentication or meet a local buyer. Many raffles lose, so some weeks there's nothing to sell at all.",
    fit: ["Already follow sneaker releases for fun", "Like tracking prices and spotting patterns", "Can afford to have a few hundred dollars tied up in stock"],
    skip: ["Need steady weekly income", "Would be stressed holding a pair that drops below what you paid"],
  },
  "marketplace-flipping": {
    week: "A few evenings scrolling Marketplace and Kijiji for underpriced or free items, a pickup or two (you'll need a car or a friend with one), then an afternoon cleaning, tightening screws or sanding. Good photos in daylight and a clear price do most of the selling. Expect plenty of no-show buyers and lowball offers.",
    fit: ["Enjoy fixing up and cleaning things", "Have somewhere to store a dresser for a week", "Don't mind chatting with lots of strangers"],
    skip: ["Have no way to move bulky items", "Live somewhere with no storage space"],
  },
  "retro-games": {
    week: "Weekends at garage sales, flea markets and thrift stores, plus searching local listings for \"old games\" lots. Back home you test everything, clean contacts and cases, and look up recent sold prices before listing. Most finds are common titles worth little; the rare good lot pays for many empty trips.",
    fit: ["Grew up with the consoles and know what's what", "Like the hunt as much as the sale", "Are patient testing and cleaning hardware"],
    skip: ["Can't tell a reproduction from an original yet", "Want a predictable return on every trip"],
  },
  "scrap-metal": {
    week: "Mostly collecting and sorting: picking up old appliances, wiring and pipes people want gone, stripping insulation from copper, and separating metals into bins because clean, sorted metal pays far more. Then one trip to a scrap yard with ID, where it's weighed and paid the same day. Gloves, a truck or trailer, and a place to sort are the real requirements.",
    fit: ["Like physical, outdoor work", "Have access to a truck, trailer or big driveway", "Already get asked to haul old stuff away"],
    skip: ["Have nowhere to store and sort material", "Are hoping for big money from household scraps alone"],
  },
  empties: {
    week: "Collect bottles and cans from friends, parties, sports clubs or events, rinse and bag them, and drop them at a Beer Store return counter. It's a small, simple loop: maybe an hour or two a week. It works best as a team fundraiser or something you do alongside events you already go to.",
    fit: ["Want something you can start today with zero cost", "Run a club, team or event that creates lots of empties", "Like quick, no-skill tasks"],
    skip: ["Want it to become real income on its own"],
  },
  "content-creator": {
    week: "Planning ideas, filming, editing and posting, then reading what worked and doing it again. Editing usually takes longer than filming. For months the numbers are small and nobody is paying you, so it only lasts if you enjoy the subject and the making. The skills you build (filming, editing, writing hooks) are useful in plenty of jobs.",
    fit: ["Have a topic you could talk about for years", "Enjoy making things even when few people watch", "Are fine posting your face or voice publicly"],
    skip: ["Need money in the next few months", "Would feel crushed by low views or rude comments"],
  },
  "ugc-creator": {
    week: "Pitching brands by email or on UGC platforms, then filming short product videos at home: unboxings, tutorials, honest reactions. Each video means scripting, a few takes, good light and a quick edit, then delivering files and revisions on the brand's deadline. Finding clients is the hard part; the filming gets quick.",
    fit: ["Are comfortable on camera", "Can follow a brief and hit deadlines", "Like pitching and don't mind hearing no"],
    skip: ["Don't want to talk about products you only just met", "Hate cold emailing"],
  },
  "video-editing": {
    week: "Sitting with headphones and an editor (CapCut, DaVinci Resolve or Premiere), cutting long footage into tight clips, adding captions, music and pacing. Then sending drafts and handling revision notes. Once you have a few clients it's steady screen work you can do anywhere, on your own schedule.",
    fit: ["Notice pacing and cuts when you watch videos", "Can focus at a computer for hours", "Like making someone else's content look good"],
    skip: ["Have an old computer that struggles with video", "Get frustrated by revision requests"],
  },
  "first-website-ai": {
    week: "You describe what you want in plain English, look at what the AI builder made, then ask for changes, again and again. The first site can take a single evening. The real learning is in the details: fixing what breaks, getting it online, and making it look like something people trust.",
    fit: ["Have an idea for a site or tool you'd actually use", "Like experimenting and tweaking", "Are curious whether coding is for you"],
    skip: ["Expect AI to build a finished business with no effort"],
  },
  "first-video-game": {
    week: "Short, focused sessions in a free engine: following a tutorial, then changing it into your own idea. You will spend more time fixing small bugs than you expect, and that's normal. The goal of the first month is one tiny, finished game friends can play, not a dream project.",
    fit: ["Love games and wonder how they're made", "Enjoy puzzles and problem-solving", "Can keep a project small"],
    skip: ["Want to earn money from games soon: that's rare"],
  },
  "soccer-referee": {
    week: "Accepting games on the assignment app, showing up early in kit, checking the field and players' cards, then running a full match making quick calls. Evenings and weekends in the outdoor season. Some coaches and parents shout; good associations back their referees and newer refs often start with younger age groups.",
    fit: ["Played or love soccer", "Like running and being outside", "Can stay calm and make a call under pressure"],
    skip: ["Find confrontation really draining", "Need winter income: outdoor season is the busy one"],
  },
  "bike-flipping": {
    week: "Finding cheap used bikes in fall and winter, then evenings in a garage or shared workshop adjusting brakes and gears, replacing tires, cables and chains. In spring you list them with good photos and test rides. Learning the basics takes some trial and error, and free community bike shops are a big help.",
    fit: ["Like hands-on fixing", "Have a little space to store a few bikes", "Ride yourself and know what feels right"],
    skip: ["Have no storage at all", "Want even income all year: it's seasonal"],
  },
  "tech-help": {
    week: "Visiting people at home or meeting them at a library: setting up a new phone, moving photos, fixing email, connecting a printer, and showing them how to spot scam messages. Most of the job is patience and explaining things simply. Word of mouth through family, neighbours and seniors' groups brings repeat clients.",
    fit: ["Are the person your family calls for tech help", "Are patient and kind when explaining", "Like helping people one on one"],
    skip: ["Get impatient repeating the same step", "Don't want to go into strangers' homes"],
  },
  "home-baking": {
    week: "Before anything else: checking the health unit and zoning rules, because they decide whether you can sell from home at all. After that, baking in batches, packaging, labelling allergens, taking orders over messages and doing pickups or markets. Holidays and birthdays are busy; normal weeks can be quiet.",
    fit: ["Bake a lot already and people ask to buy", "Are organised with orders and dates", "Like markets and talking to customers"],
    skip: ["Can't meet the kitchen rules where you live", "Want something you can start this week"],
  },
  "delivery-apps": {
    week: "Turn on the app when you're free, accept the orders that look worth it, drive or bike to the restaurant, wait, deliver, repeat. Lunch and dinner rushes and bad weather pay best. Your real earnings are what's left after gas, wear on your car, phone data and taxes, so track them.",
    fit: ["Want to start fast with no client hunting", "Like being on the move alone", "Have flexible hours that match meal rushes"],
    skip: ["Have a car that's costly to run", "Need predictable pay every week"],
  },
  "moving-help": {
    week: "Carrying boxes up and down stairs, loading trucks, assembling flat-pack furniture and mounting TVs. Bookings cluster at month-end and around student move-out, so some weeks are packed and others empty. Being on time, careful with walls and furniture, and strong enough for a full day is most of the job.",
    fit: ["Are strong and like physical work", "Own a drill and basic tools", "Are reliable and on time"],
    skip: ["Have back or knee problems", "Can't do weekends or month-end"],
  },
  dj: {
    week: "Practising mixes at home, digging for new music, building playlists for different crowds, and recording sets to share. Gigs come from friends' parties first, then small paid events. On the night you're hauling gear, setting up, reading the room for hours, and packing up late.",
    fit: ["Already live in playlists and new music", "Like being the one who sets the mood", "Are fine with late nights"],
    skip: ["Want income fast: gigs build slowly", "Dislike hauling gear and late finishes"],
  },
  "music-production": {
    week: "Hours in a free or cheap music app making beats, finishing tracks (the hard part), learning mixing, and sharing work with other producers for feedback. Selling beats or licensing music usually comes much later and starts small, so treat the first year as practice.",
    fit: ["Hear music and wonder how it's built", "Can sit with one track for hours", "Like learning by trial and error"],
    skip: ["Need the hobby to pay for itself soon"],
  },
  "stock-photography": {
    week: "Shooting everyday scenes businesses actually need (people working, food, local places), then editing, keywording and uploading in batches. Every photo with a recognisable person needs a signed model release. Most uploads earn little, so it's best as practice that pays a small trickle.",
    fit: ["Already take lots of photos", "Like editing and organising", "Want practice with a small bonus"],
    skip: ["Want income you can count on"],
  },
  lifeguard: {
    week: "First the training: courses at a local pool over several weeks. After that, shifts on deck watching swimmers closely, enforcing rules, doing safety checks and teaching swimming lessons to kids or adults. Pools hire for school-year and summer schedules, and the certifications need renewing.",
    fit: ["Are a strong, confident swimmer", "Can stay alert for a full shift", "Like working with kids"],
    skip: ["Want to start earning this month: training comes first"],
  },
  "house-cleaning": {
    week: "Going to clients' homes with your own supplies, working through a checklist room by room, and leaving it spotless. Regular weekly or biweekly clients are the backbone; move-out cleans are longer, harder jobs. Being trustworthy and consistent matters more than speed.",
    fit: ["Find cleaning satisfying", "Are detail-minded and reliable", "Want repeat clients and a steady schedule"],
    skip: ["Have allergies to dust or cleaning products", "Don't want to work in other people's homes"],
  },
  "airbnb-cohost": {
    week: "Answering guest messages fast, coordinating check-ins, booking or doing turnover cleans, restocking supplies and fixing small problems, sometimes late at night. You need to live close to the units. Before any of that, check that each listing is allowed under the city's short-term rental rules.",
    fit: ["Are quick and friendly on messages", "Are organised with schedules", "Live near places that are legally rented short-term"],
    skip: ["Want evenings fully off", "Are uneasy relying on someone else's property"],
  },
  "candle-making": {
    week: "Pouring test batches, checking how each candle burns, adjusting wicks and fragrance amounts, and curing them before sale. Then photos, labels with safety warnings, and markets or local shops. The craft is quick to learn; getting a safe, clean burn and steady sales takes longer.",
    fit: ["Like crafts and careful testing", "Enjoy markets and packaging design", "Have a safe space to work with hot wax"],
    skip: ["Live somewhere you can't safely heat wax"],
  },
  "digital-products": {
    week: "Designing templates in Canva, Google Sheets or Notion, testing them, writing clear listings, and making mockup images. After launch, most of the work is marketing: posting about them, improving listings and making new versions. Sales usually start slowly because the shops are crowded.",
    fit: ["Make your own planners or spreadsheets anyway", "Like design and tidy layouts", "Are patient with slow early sales"],
    skip: ["Need money soon", "Dislike self-promotion"],
  },
  "ai-automation": {
    week: "Talking to small business owners to find the boring copy-paste work they repeat, then connecting their forms, email, calendar and spreadsheets with automation tools and AI. Testing carefully, writing simple instructions, and fixing things when an app changes. Finding the first client is the hardest step.",
    fit: ["Like building systems and solving puzzles", "Can explain tech to non-tech people", "Are comfortable reaching out to businesses"],
    skip: ["Don't want to be on the hook when something breaks"],
  },
};
