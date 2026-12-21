// The side hustles and skills. Earnings are honest ranges for a beginner doing it part-time in
// Ontario; where a figure comes from a published source (fees, deposits, referee pay) it links to it.
// Fees and plans checked Dec 21, 2026: they change, so every one links to the official page.
import type { Hustle } from "./types";

const P = {
  sneakers: "1552346154-21d32810aba3",
  furniture: "1647426994723-ab685e4b8c77",
  games: "1550745165-9bc0b252726f",
  scrap: "1796214572131-35635318ddb9",
  cans: "1767459516949-cbc6d219a595",
  creator: "1764162051296-63c5cddf6ba6",
  ugc: "1795786845195-1b0a9b258ea4",
  editing: "1574717024653-61fd2cf4d44d",
  website: "1547658719-da2b51169166",
  game: "1556438064-2d7646166914",
  referee: "1757031298879-08c2aba66330",
  bike: "1675798225739-d8919b7a23f7",
  techhelp: "1758691030790-efe4c90a1ca6",
  baking: "1782150923899-fe27b23d0b98",
  delivery: "1526367790999-0150786686a2",
  moving: "1600518464441-9154a4dea21b",
  dj: "1470225620780-dba8ba36b745",
  studio: "1598488035139-bdbb2231ce04",
  camera: "1691052221186-15a16def3e86",
  swim: "1778145214610-9f3a5efd5760",
  cleaning: "1581578731548-c64695cc6952",
  apartment: "1790148574034-1d1756d1fcbf",
  candles: "1602874801007-bd458bb1b8b6",
  ai: "1682420636597-0786f3406a94",
  templates: "1576004283865-0d784ad39f59",
};
export const HUSTLE_PHOTO_IDS = P;

export const HUSTLES: Hustle[] = [
  {
    id: "sneaker-reselling", title: "Sneaker reselling", group: "resell", kind: "hustle", photo: P.sneakers,
    summary: "Buy sneakers below what people will pay, then sell them on StockX, GOAT, eBay or locally. Fun if you already know the culture, but margins are thinner than the hype.",
    tags: ["sneakers", "fashion", "online", "reselling"], startup: "$300–1,500 (1 to 5 pairs)", earn: "Often $0–50 profit per pair after fees; a few hundred a month for most people", firstDollar: "1–4 weeks", time: "A few hours a week", tier: 2, social: "solo",
    reality: [
      "Many new releases now resell at or below retail. Losing money on a pair is normal at first.",
      "Fees add up: StockX takes 7 to 9% plus 3% processing, GOAT about 12% plus a cash-out fee. Count shipping too.",
      "Used pairs (cleaned and photographed well) and older sizes are often better margins than hyped drops.",
      "Fakes are everywhere. Buy only what you can authenticate, or sell through a platform that checks.",
    ],
    phases: [
      { title: "Learn the market first", blurb: "Spend a week watching before you spend money.", steps: [
        { title: "Pick one lane: a brand, a model line or a size range", detail: "Knowing one corner well beats chasing every drop." },
        { title: "Track 10 pairs' sold prices for a week", detail: "Look at sold listings, not asking prices. Subtract fees and shipping to see real profit.", link: { label: "eBay Canada selling fees", url: "https://www.ebay.ca/help/selling-fees/selling/selling-fees?id=4822" } },
        { title: "Visit a local consignment shop and ask what moves", detail: "They'll tell you which sizes and models actually sell in your city." },
      ] },
      { title: "Make your first flip", blurb: "Start with one or two pairs you can afford to lose money on.", steps: [
        { title: "Buy one pair under market: used, a past release or a local deal", detail: "Facebook Marketplace and Kijiji are where underpriced pairs show up." },
        { title: "Clean, photograph in daylight and list honestly", detail: "Show flaws, the size tag and the box. Honest listings get fewer returns." },
        { title: "Compare payouts on StockX, GOAT and eBay before you list", link: { label: "StockX seller fees", url: "https://stockx.com/help/articles/What-are-StockXs-fees-for-Sellers" } },
        { title: "Write down your real profit after every fee", detail: "A simple spreadsheet: bought, sold, fees, shipping, profit." },
      ] },
      { title: "Grow or stop", blurb: "Decide with numbers, not vibes.", steps: [
        { title: "After 10 pairs, check your average profit per hour", detail: "If it's under minimum wage, change your lane or treat it as a hobby." },
        { title: "Add cleaning and restoration if you're good at it", detail: "Restored pairs and cleaning services can earn more than flipping." },
        { title: "Keep receipts and track income for tax time" },
      ] },
    ],
    resources: [
      { label: "StockX: seller fees", url: "https://stockx.com/help/articles/What-are-StockXs-fees-for-Sellers" },
      { label: "GOAT: fees", url: "https://www.goat.com/fees" },
      { label: "eBay Canada: selling fees (sneakers $150+ have lower fees)", url: "https://www.ebay.ca/help/selling-fees/selling/selling-fees?id=4822" },
      { label: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/" },
    ],
    local: ["sneakers", "markets"], rules: ["tax", "platforms", "hst"], related: ["gd_biz-reselling", "gd_style-sneaker-rotation", "gd_style-resell-closet"],
  },
  {
    id: "marketplace-flipping", title: "Flip furniture and electronics on Marketplace", group: "resell", kind: "hustle", photo: P.furniture,
    summary: "Pick up underpriced or free furniture, bikes and electronics, clean or fix them, and resell locally. Move-out season near campuses is the best time.",
    tags: ["reselling", "furniture", "local", "diy"], startup: "$50–300", earn: "Often $30–200 profit per piece; $100–800 a month part-time", firstDollar: "Days", time: "Evenings and weekends", tier: 1,
    reality: [
      "You need a way to move things. Without a vehicle, stick to small items like lamps, side tables and electronics.",
      "Storage is the hidden cost. Don't buy faster than you sell.",
      "Price to sell in a week. Items that sit for a month usually weren't a good buy.",
      "Meet buyers in public or with someone home, and take e-transfer before handing over.",
    ],
    phases: [
      { title: "Find your first piece", blurb: "Free and cheap stuff is everywhere if you look at the right time.", steps: [
        { title: "Search \"free\" and \"must go\" on Marketplace and Kijiji daily for a week", detail: "Late April to May and late August are student move-out weeks." },
        { title: "Learn what sells: search sold or recently listed similar items", detail: "Solid wood, name-brand chairs, bikes, monitors and game consoles move fast." },
        { title: "Pick up one free or cheap item you can clean in an evening" },
      ] },
      { title: "Fix it up and sell", blurb: "Small effort, big jump in price.", steps: [
        { title: "Clean it properly and fix the obvious problem", detail: "Tighten, glue, replace a knob, test every function on electronics." },
        { title: "Shoot 5 photos in daylight against a plain wall", detail: "Show the whole item, close-ups and any flaws." },
        { title: "List on Marketplace and Kijiji with dimensions and a fair price", link: { label: "Kijiji", url: "https://www.kijiji.ca" } },
        { title: "Track what you paid, what you spent and what you sold it for" },
      ] },
      { title: "Make it a system", blurb: "Repeatable beats lucky.", steps: [
        { title: "Focus on the 1 or 2 categories that earned the most per hour" },
        { title: "Learn one skill that adds value: refinishing, bike tune-ups or electronics repair", detail: "Tool libraries and community woodshops let you try without buying tools." },
        { title: "Set a monthly limit on how much stock you hold" },
      ] },
    ],
    resources: [
      { label: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/" },
      { label: "Kijiji", url: "https://www.kijiji.ca" },
      { label: "CRA: selling through online platforms", url: "https://www.canada.ca/en/revenue-agency/programs/about-canada-revenue-agency-cra/compliance/platform-economy/peer-to-peer.html" },
    ],
    local: ["makers", "markets"], rules: ["tax", "platforms"], related: ["gd_biz-reselling", "gd_biz-junk-removal"],
  },
  {
    id: "retro-games", title: "Buy and sell retro video games", group: "resell", kind: "hustle", photo: P.games,
    summary: "Old consoles and games turn up at garage sales and in closets. If you know the market, cleaning, testing and reselling them is satisfying and can pay.",
    tags: ["gaming", "collecting", "reselling"], startup: "$50–300", earn: "Usually $5–50 profit per item; bigger on rare finds", firstDollar: "1–2 weeks", time: "Flexible", tier: 1, social: "solo",
    reality: [
      "Everyone checks prices on their phone now, so true bargains are rarer than they used to be.",
      "Bundles and lots are where the margin is: buy the whole box, keep the good games, resell the rest.",
      "Test everything. \"Untested\" usually means broken.",
      "Local shops pay less than you'd get online, but it's instant and there's no shipping or scam risk.",
    ],
    phases: [
      { title: "Learn values", blurb: "Know prices before you shop.", steps: [
        { title: "Pick 1 or 2 systems you know well", detail: "Nintendo handhelds, PS2 and GameCube are common starting points." },
        { title: "Check sold prices for 20 common games on eBay", detail: "Loose cartridge, boxed and complete in box sell for very different amounts." },
        { title: "Visit a local game shop and see their buy and sell prices" },
      ] },
      { title: "Find and flip", blurb: "Garage sales, estate sales, Marketplace lots.", steps: [
        { title: "Buy one bundle or console lot under value", detail: "Saturday morning garage sales and \"old games\" posts on Marketplace." },
        { title: "Clean contacts, test every game and console", detail: "Isopropyl alcohol and a cotton swab fix most dirty cartridges." },
        { title: "Sell the valuable pieces online and trade the rest in locally" },
      ] },
      { title: "Build a reputation", blurb: "Repeat buyers make this worth it.", steps: [
        { title: "Get to 20 positive reviews on one platform" },
        { title: "Table at a local market or retro gaming meetup" },
        { title: "Track profit per hour and decide if it's a business or a hobby" },
      ] },
    ],
    resources: [
      { label: "eBay Canada: selling fees", url: "https://www.ebay.ca/help/selling-fees/selling/selling-fees?id=4822" },
      { label: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/" },
    ],
    local: ["games", "markets"], rules: ["tax", "platforms"],
  },
  {
    id: "scrap-metal", title: "Scrap metal recycling", group: "recycle", kind: "hustle", photo: P.scrap,
    summary: "Copper, brass and aluminum are worth real money by the pound. Old wiring, pipes, appliances and car parts from cleanouts can be sorted and sold to a scrap yard the same day.",
    tags: ["recycling", "hands-on", "local", "outdoor"], startup: "$20–100 (gloves, magnet, wire stripper)", earn: "Copper can pay a few dollars a pound; steel pays pennies. Most people make $20–200 a load", firstDollar: "Same day", time: "Flexible", tier: 0,
    reality: [
      "Sorting is everything. Clean copper pays several times more than copper with insulation or fittings still on.",
      "Steel and mixed appliances barely pay unless you have a truck and a lot of it.",
      "Stripping thin wire by hand rarely beats minimum wage. Thick wire is worth stripping; thin wire, sell as insulated.",
      "Only sell metal that's yours or that someone gave you. Yards check ID and record every sale.",
    ],
    phases: [
      { title: "Learn the metals", blurb: "A magnet and a price list are your whole toolkit.", steps: [
        { title: "Get a magnet: if it sticks, it's steel (low value); if not, it may be copper, brass, aluminum or stainless" },
        { title: "Check a local yard's posted prices", detail: "Compare clean copper, insulated wire, brass and aluminum.", link: { label: "London Salvage & Trading: prices", url: "https://www.londonsalvage.com/prices/" } },
        { title: "Set up bins at home: copper, brass, aluminum, insulated wire, steel" },
      ] },
      { title: "Collect and sell your first load", blurb: "Start with what's free.", steps: [
        { title: "Ask friends, family and neighbours for old cords, pipes, BBQs and appliances", detail: "Renovators and landlords often have scrap they'd love gone." },
        { title: "Strip, sort and clean before you go", detail: "Cut off brass fittings, remove plastic, separate clean from dirty." },
        { title: "Bring photo ID and sell to a public yard", detail: "Watch the weigh-in and keep the receipt." },
      ] },
      { title: "Make it worth your time", blurb: "Scale with free pickups, not by buying scrap.", steps: [
        { title: "Offer free pickup of old appliances and metal in local groups" },
        { title: "Track earnings per hour including driving" },
        { title: "If you have a truck, pair it with junk removal" },
      ] },
    ],
    resources: [
      { label: "London Salvage & Trading: posted prices", url: "https://www.londonsalvage.com/prices/" },
      { label: "City of London: salvage yard rules", url: "https://www.london.ca/newsroom/business-licensing-law-enforcement-salvage-yards" },
      { label: "City of Toronto: salvage yard licensing", url: "https://www.toronto.ca/services-payments/permits-licences-bylaws/second-hand-salvage-yards-shops/second-hand-salvage-yard/" },
    ],
    local: ["scrap"], rules: ["scrap", "tax"], related: ["gd_biz-junk-removal"],
  },
  {
    id: "empties", title: "Collect and return empties", group: "recycle", kind: "hustle", photo: P.cans,
    summary: "Every beer, wine, cider and spirits container sold in Ontario carries a 10 or 20 cent deposit. Collecting after parties, events and from friends adds up to pocket money, or a fundraiser.",
    tags: ["recycling", "local", "easy", "fundraiser"], startup: "$0", earn: "10¢ for most cans and bottles, 20¢ for big ones; about $20 per 200 cans", firstDollar: "Same day", time: "Flexible", tier: 0,
    reality: [
      "This is pocket money, not a living: $20 to $100 a month is realistic for most people.",
      "It works best as a pickup service for friends, house parties, restaurants that don't return their own, or a team fundraiser.",
      "Pop and water containers have no deposit in Ontario. Clean aluminum cans can still go to a scrap yard by weight, for much less.",
      "Most grocery stores send you to a Beer Store. Check the store finder before you load the car.",
    ],
    phases: [
      { title: "Set it up", blurb: "Bags, a routine and the right return spot.", steps: [
        { title: "Know the deposits: 10¢ for cans up to 1 L and bottles up to 630 mL; 20¢ for larger", link: { label: "The Beer Store: return empties", url: "https://www.thebeerstore.ca/return-empties" } },
        { title: "Find your nearest return location", link: { label: "Return location finder", url: "https://www.thebeerstore.ca/return-empties/empty-returns-operations" } },
        { title: "Sort as you collect: cans, glass, large bottles, Tetra Paks" },
      ] },
      { title: "Collect your first batch", blurb: "Ask first, collect second.", steps: [
        { title: "Offer to take empties after friends' parties and family gatherings" },
        { title: "Post a free empties pickup in your building or neighbourhood group" },
        { title: "Make your first return and note how long it took" },
      ] },
      { title: "Turn it into something", blurb: "Bigger volumes or a good cause.", steps: [
        { title: "Run a bottle drive for a team, club or charity", detail: "People give more when the money goes to a cause." },
        { title: "Ask a local bar or event organiser about collecting their empties" },
      ] },
    ],
    resources: [
      { label: "The Beer Store: return empties", url: "https://www.thebeerstore.ca/return-empties" },
      { label: "AGCO: grocery stores and the deposit return program", url: "https://www.agco.ca/en/news/all-grocery-store-licensees-required-participate-ontario-deposit-return-program-january-1-2026" },
    ],
    local: ["empties"], rules: ["tax"],
  },
  {
    id: "content-creator", title: "Start creating content (YouTube, TikTok, Instagram)", group: "create", kind: "hustle", photo: P.creator,
    summary: "Make videos about something you genuinely care about, post consistently and learn what people watch. The money comes late, but the skills (filming, editing, storytelling) pay off everywhere.",
    tags: ["content", "video", "social-media", "creative"], startup: "$0 (your phone)", earn: "Most creators earn $0 in year one; brand deals come before ad money", firstDollar: "3–12+ months", time: "5–10 hours a week", tier: 0, social: "solo",
    reality: [
      "YouTube ad money needs 1,000 subscribers plus 4,000 watch hours in a year (or 10 million Shorts views in 90 days).",
      "TikTok's Creator Rewards program isn't available in Canada, so TikTok income here comes from brand deals and LIVE gifts.",
      "Consistency beats gear. A phone, daylight and a cheap mic are enough for a long time.",
      "Use Lively's Creator account to post here too: your Studio shows views, saves and plans made from your posts.",
    ],
    phases: [
      { title: "Find your angle", blurb: "One topic, one kind of viewer.", steps: [
        { title: "Write down 3 topics you could make 50 videos about" },
        { title: "Watch 10 creators in that topic and note what their best videos have in common" },
        { title: "Pick one platform to focus on for 90 days" },
      ] },
      { title: "Make your first 10 videos", blurb: "Done beats perfect.", steps: [
        { title: "Film 10 short videos in two weekends", detail: "Hook in the first 2 seconds, one idea per video." },
        { title: "Edit in CapCut or DaVinci Resolve (both free)", link: { label: "DaVinci Resolve", url: "https://www.blackmagicdesign.com/products/davinciresolve" } },
        { title: "Post on a schedule you can keep, like 3 a week" },
        { title: "Book a free library studio if you need a quiet room, lights or a green screen" },
      ] },
      { title: "Learn and earn", blurb: "Data, then money.", steps: [
        { title: "Check analytics after 30 videos: what kept people watching?" },
        { title: "Build a one-page media kit (topic, audience, best videos)" },
        { title: "Pitch 5 local businesses you already like for a small paid collab" },
        { title: "Know the YouTube Partner Program rules", link: { label: "YouTube Partner Program requirements", url: "https://support.google.com/youtube/answer/72851" } },
      ] },
    ],
    resources: [
      { label: "YouTube Partner Program: requirements", url: "https://support.google.com/youtube/answer/72851" },
      { label: "CapCut", url: "https://www.capcut.com" },
      { label: "Canva", url: "https://www.canva.com" },
    ],
    local: ["studios"], rules: ["tax", "hst"], related: ["gd_biz-social-media-manager", "gd_biz-photography"],
  },
  {
    id: "ugc-creator", title: "UGC creator: make videos for brands", group: "create", kind: "hustle", photo: P.ugc,
    summary: "Brands pay creators to film short videos of their products that the brand posts as ads. You don't need followers, just good, natural-looking videos.",
    tags: ["content", "video", "marketing", "online"], startup: "$0–100", earn: "Beginners often get $50–300 per video; many start with free product only", firstDollar: "1–3 months", time: "Flexible", tier: 0, social: "solo",
    reality: [
      "Lots of people are trying this, so your first deals may be product-only. Set a date when you'll stop doing free work.",
      "Read usage rights: a brand running your face in paid ads for a year should pay more than a one-time post.",
      "Never pay to join a \"UGC agency\" or course that promises deals.",
    ],
    phases: [
      { title: "Build a portfolio", blurb: "Brands buy what they can see.", steps: [
        { title: "Film 3 sample ads with products you already own", detail: "An unboxing, a problem and solution, and a honest review. 15 to 30 seconds each." },
        { title: "Put them on a simple portfolio page (Canva site or a pinned post)" },
        { title: "Write your rates: one video, three videos, and usage rights" },
      ] },
      { title: "Land your first brand", blurb: "Start with small and local.", steps: [
        { title: "Email 10 small Canadian brands you actually use", detail: "Short message, link to samples, one clear offer." },
        { title: "Get a signed agreement: deliverables, deadline, payment, usage", detail: "Even an email that both of you confirm is better than nothing." },
        { title: "Deliver early and ask for a testimonial" },
      ] },
      { title: "Get repeat work", blurb: "Repeat clients are the whole business.", steps: [
        { title: "Offer monthly packages to brands you've worked with" },
        { title: "Track income for taxes and raise rates every few clients" },
      ] },
    ],
    resources: [
      { label: "Canva", url: "https://www.canva.com" },
      { label: "CapCut", url: "https://www.capcut.com" },
      { label: "Canadian Anti-Fraud Centre: job scams", url: "https://antifraudcentre-centreantifraude.ca/scams-fraudes/job-emploi-eng.htm" },
    ],
    local: ["studios"], rules: ["tax", "hst"], related: ["gd_biz-social-media-manager"],
  },
  {
    id: "video-editing", title: "Freelance video editing", group: "create", kind: "hustle", photo: P.editing,
    summary: "Creators, small businesses and podcasters all need short-form clips cut, captioned and posted. Learn one editor well and you can work from anywhere.",
    tags: ["video", "editing", "freelance", "online", "creative"], startup: "$0–300 (free software, a decent computer)", earn: "Beginners about $15–40 an hour, or $25–150 per batch of shorts", firstDollar: "2–8 weeks", time: "Flexible", tier: 0, social: "solo",
    reality: [
      "Work comes in bursts at first. One or two steady clients matter more than marketplace gigs.",
      "Upwork takes up to 15% and Fiverr takes 20%. Direct clients keep more in your pocket.",
      "Speed is your hourly rate: templates, presets and keyboard shortcuts are worth learning early.",
    ],
    phases: [
      { title: "Learn the tool", blurb: "Pick one editor and stick with it.", steps: [
        { title: "Install DaVinci Resolve (free) or CapCut desktop", link: { label: "DaVinci Resolve", url: "https://www.blackmagicdesign.com/products/davinciresolve" } },
        { title: "Recreate 3 edits you admire, cut for cut", detail: "Copying is how you learn pacing, captions and sound." },
        { title: "Learn captions, J and L cuts, colour basics and audio levels", detail: "Free LinkedIn Learning through your library card covers all of this." },
      ] },
      { title: "Build proof", blurb: "A short reel beats a long CV.", steps: [
        { title: "Edit 5 free or cheap pieces for friends, a club or a local business" },
        { title: "Make a 60-second showreel of your best moments" },
        { title: "Set a starting price per short and per long video" },
      ] },
      { title: "Get clients", blurb: "Go where creators already are.", steps: [
        { title: "Offer to edit 3 clips for a creator whose raw footage is good but edits are weak" },
        { title: "Make a profile on one freelance site", link: { label: "Upwork: fees", url: "https://www.upwork.com/resources/is-upwork-free" } },
        { title: "Turn your best client into a monthly retainer" },
      ] },
    ],
    resources: [
      { label: "DaVinci Resolve (free)", url: "https://www.blackmagicdesign.com/products/davinciresolve" },
      { label: "Upwork: how fees work", url: "https://www.upwork.com/resources/is-upwork-free" },
      { label: "Fiverr: how commission works", url: "https://blog.fiverr.com/post/so-how-does-fiverr-commission-work-anyway" },
    ],
    local: ["studios", "makers"], rules: ["tax", "hst"], related: ["gd_biz-social-media-manager"],
  },
  {
    id: "first-website-ai", title: "Build your first website with AI", group: "tech", kind: "skill", photo: P.website,
    summary: "Describe what you want in plain English and an AI builder like Base44, Lovable or Claude Code makes a working site or app. A great first project, and the start of a freelance skill if you like it.",
    tags: ["tech", "ai", "websites", "coding", "learning"], startup: "$0 on free plans; about $20–30 USD a month for more", earn: "A skill first. Freelance sites for small businesses often start at $300–1,500", firstDollar: "A working site in an afternoon; paid work after a few projects", time: "An afternoon to start", tier: 0, social: "solo",
    reality: [
      "Free plans are small: Base44 gives 25 message credits a month, Lovable 5 a day. Plan your prompts.",
      "AI gets you 80% fast. The last 20% (fixing bugs, making it look right on a phone) is where you actually learn.",
      "Don't put passwords, payment details or private customer data in an app you don't understand yet.",
      "Claude Code is for when you want to own and edit the real code. It needs a Claude Pro plan or higher.",
    ],
    phases: [
      { title: "Build something tiny today", blurb: "One page, one purpose.", steps: [
        { title: "Pick a simple project: a personal portfolio, a club page or a menu for a friend's business" },
        { title: "Try Base44 or Lovable on the free plan", detail: "Describe the page in a few sentences, then ask for one change at a time.", link: { label: "Lovable: plans and credits", url: "https://docs.lovable.dev/introduction/subscription-plans" } },
        { title: "Open it on your phone and fix what looks wrong" },
      ] },
      { title: "Make it real", blurb: "Learn what's happening under the hood.", steps: [
        { title: "Connect a custom domain (about $15–25 a year) or publish to a free subdomain" },
        { title: "Learn basic HTML and CSS so you can read what the AI wrote", detail: "Free courses at freeCodeCamp or through your library's LinkedIn Learning.", link: { label: "freeCodeCamp", url: "https://www.freecodecamp.org" } },
        { title: "Try Claude Code on a copy of your project to edit the real code", link: { label: "Claude Code docs", url: "https://code.claude.com/docs" } },
      ] },
      { title: "Turn it into a skill that pays", blurb: "Three real sites make a portfolio.", steps: [
        { title: "Build 3 sites for friends, clubs or local businesses" },
        { title: "Show them at a local tech meetup and ask for feedback" },
        { title: "Offer websites to small businesses (see the web design guide)" },
      ] },
    ],
    resources: [
      { label: "Base44: plans and credits", url: "https://docs.base44.com/Getting-Started/Billing-and-plans" },
      { label: "Lovable: plans and credits", url: "https://docs.lovable.dev/introduction/subscription-plans" },
      { label: "Claude Code docs", url: "https://code.claude.com/docs" },
      { label: "Claude Pro plan (includes Claude Code)", url: "https://support.claude.com/en/articles/8325606-what-is-the-pro-plan" },
      { label: "freeCodeCamp (free coding courses)", url: "https://www.freecodecamp.org" },
    ],
    local: ["tech", "makers"], rules: ["tax"], related: ["gd_biz-web-design", "gd_skill-web-developer", "gd_skill-ai-at-work"],
  },
  {
    id: "first-video-game", title: "Make your first video game", group: "tech", kind: "skill", photo: P.game,
    summary: "Start with a tiny game you can finish in a weekend, using a free engine like Godot or Scratch, and publish it on itch.io where friends can play it.",
    tags: ["gaming", "coding", "creative", "learning", "tech"], startup: "$0", earn: "A skill and portfolio project. Most first games earn $0–100", firstDollar: "Playable in a weekend; money is a bonus", time: "A weekend to start", tier: 0, social: "solo",
    reality: [
      "Finishing is the skill. Your first game should be small enough to finish in a weekend.",
      "Godot, Scratch and GameMaker are free to start. Unity Personal is free until your revenue gets large.",
      "Steam costs $100 USD per game (refunded after $1,000 in sales). itch.io is free and lets you pick its cut, 10% by default.",
      "Game jams are the fastest way to learn and meet people who'll team up with you.",
    ],
    phases: [
      { title: "Make something that moves", blurb: "Copy a classic to learn the basics.", steps: [
        { title: "Pick an engine: Scratch if you've never coded, Godot if you want to grow", link: { label: "Godot Engine (free)", url: "https://godotengine.org" } },
        { title: "Follow one beginner tutorial all the way to the end", detail: "Godot's official \"Your first 2D game\" tutorial is a good start." },
        { title: "Remake Pong or Flappy Bird with your own twist" },
      ] },
      { title: "Finish and publish", blurb: "Shipping is the whole lesson.", steps: [
        { title: "Write a one-sentence idea and cut everything that isn't needed" },
        { title: "Build it in one or two weekends: one level, a start screen, an end screen" },
        { title: "Publish it free on itch.io and send it to 5 friends", link: { label: "itch.io: open revenue sharing", url: "https://itch.io/updates/introducing-open-revenue-sharing" } },
      ] },
      { title: "Level up", blurb: "Community and bigger projects.", steps: [
        { title: "Join a game jam (online or local) and team up with someone" },
        { title: "Make a second game that fixes what players said about the first" },
        { title: "If you're hooked, look at game design programs or a dev portfolio" },
      ] },
    ],
    resources: [
      { label: "Godot Engine (free, open source)", url: "https://godotengine.org" },
      { label: "Scratch (free, beginners)", url: "https://scratch.mit.edu" },
      { label: "itch.io: publish and set your revenue share", url: "https://itch.io/updates/introducing-open-revenue-sharing" },
      { label: "Steam Direct fee", url: "https://partner.steamgames.com/doc/gettingstarted/appfee" },
      { label: "Unity Personal", url: "https://unity.com/products/unity-personal" },
    ],
    local: ["gamedev", "makers"], rules: ["tax"], related: ["gd_skill-web-developer"],
  },
  {
    id: "soccer-referee", title: "Referee youth soccer", group: "services", kind: "hustle", photo: P.referee,
    summary: "Ontario Soccer referees get paid per game, and the rates are good for a few hours of running. Take the entry clinic, then pick up games in your district.",
    tags: ["sports", "outdoor", "active", "seasonal"], startup: "About $100–200 (clinic and kit)", earn: "$55–65 per U13 game; $70–80 for U17/U18; $85–100 adult (Ontario Soccer 2025–27 fees)", firstDollar: "After certification, in season", time: "Weekends and evenings, spring to fall (indoor in winter)", tier: 1,
    reality: [
      "It's seasonal. Outdoor games run spring to fall; indoor pays less per game.",
      "Parents and coaches can be loud. Good associations back their referees, so ask how they handle abuse.",
      "You start with younger age groups and move up as you gain experience and assessments.",
    ],
    phases: [
      { title: "Get certified", blurb: "One clinic gets you started.", steps: [
        { title: "Find an entry-level referee clinic through Ontario Soccer or your local district" },
        { title: "Buy the basics: referee kit, whistle, watch, cards" },
        { title: "Know the pay so you can plan", link: { label: "Ontario Soccer 2025–2027 match official fees (PDF)", url: "https://cdn2.sportngin.com/attachments/document/54ca-2915568/2025-2027_OS_New_Match_Official_Game_Fees.pdf" } },
      ] },
      { title: "Your first games", blurb: "Start young and learn.", steps: [
        { title: "Sign up with your local club or district assignor" },
        { title: "Work assistant referee games first to learn positioning" },
        { title: "Ask a senior referee to watch one game and give feedback" },
      ] },
      { title: "Move up", blurb: "More experience, older ages, higher fees.", steps: [
        { title: "Take the next level clinic after a season" },
        { title: "Add indoor in winter to keep it going year-round" },
      ] },
    ],
    resources: [
      { label: "Ontario Soccer match official fees 2025–2027 (PDF)", url: "https://cdn2.sportngin.com/attachments/document/54ca-2915568/2025-2027_OS_New_Match_Official_Game_Fees.pdf" },
    ],
    rules: ["tax"], related: ["gd_cert-first-aid"],
  },
  {
    id: "bike-flipping", title: "Fix and flip bikes", group: "resell", kind: "hustle", photo: P.bike,
    summary: "Buy used bikes that need a tune-up, fix brakes, gears and tires, and sell them in spring when everyone wants one. A useful skill you'll keep forever.",
    tags: ["bikes", "hands-on", "reselling", "outdoor"], startup: "$100–300 (basic tools, first bike)", earn: "Usually $50–150 profit per bike", firstDollar: "2–4 weeks", time: "Evenings and weekends", tier: 1,
    reality: [
      "Spring sells; winter doesn't. Buy in fall and winter, sell April to June.",
      "Avoid bikes that might be stolen: no serial number, too-good prices, sellers who won't meet at home. Check the serial number on a stolen-bike registry.",
      "Department-store bikes are rarely worth fixing. Older name-brand bikes are.",
    ],
    phases: [
      { title: "Learn the basics", blurb: "Brakes, gears, tires.", steps: [
        { title: "Watch Park Tool's free repair guides for brakes, gears and flats", link: { label: "Park Tool repair help", url: "https://www.parktool.com/en-us/blog/repair-help" } },
        { title: "Tune up your own bike or a friend's" },
        { title: "Buy a basic tool kit: tire levers, hex keys, pump, chain lube" },
      ] },
      { title: "First flip", blurb: "One bike, start to finish.", steps: [
        { title: "Buy a name-brand used bike that needs a tune-up", detail: "Check the serial number on Bike Index before you buy.", link: { label: "Bike Index: check a serial number", url: "https://bikeindex.org" } },
        { title: "Fix it, clean it and test ride it" },
        { title: "List it with clear photos, the size and what you replaced" },
      ] },
      { title: "Grow it", blurb: "Repairs pay too.", steps: [
        { title: "Offer spring tune-ups to neighbours at a flat price" },
        { title: "Keep a log of parts and profit per bike" },
      ] },
    ],
    resources: [
      { label: "Park Tool repair help (free guides)", url: "https://www.parktool.com/en-us/blog/repair-help" },
      { label: "Bike Index (free stolen-bike registry)", url: "https://bikeindex.org" },
    ],
    local: ["makers"], rules: ["tax", "platforms"],
  },
  {
    id: "tech-help", title: "Tech help for seniors and neighbours", group: "services", kind: "hustle", photo: P.techhelp,
    summary: "Set up phones, fix email, move photos, connect printers and teach people how to spot scams. Patient, friendly help is in real demand.",
    tags: ["tech", "local", "helping-people", "teaching"], startup: "$0", earn: "About $30–50 an hour", firstDollar: "1–2 weeks", time: "Flexible, often daytime", tier: 0,
    reality: [
      "Trust is the product. Referrals from family, churches, community centres and retirement residences are how this grows.",
      "Never ask for or write down people's passwords or banking details. Teach them to use a password manager instead.",
      "Write a short how-to sheet after each visit. People love it and it brings repeat bookings.",
    ],
    phases: [
      { title: "Get ready", blurb: "Know the common problems.", steps: [
        { title: "List the 10 things you can fix: phone setup, email, photos, Wi-Fi, printers, video calls, scam spotting" },
        { title: "Learn the current scams to warn people about", link: { label: "Get Cyber Safe (Government of Canada)", url: "https://www.getcybersafe.gc.ca" } },
        { title: "Set a simple price: per hour or per visit" },
      ] },
      { title: "First clients", blurb: "Start with people who know you.", steps: [
        { title: "Help 3 relatives or neighbours and ask them to tell their friends" },
        { title: "Put up a notice at a library, community centre or place of worship" },
        { title: "Leave a one-page how-to sheet after each visit" },
      ] },
      { title: "Grow it", blurb: "Groups and regulars.", steps: [
        { title: "Offer a small group class at a retirement residence" },
        { title: "Offer a monthly check-up visit" },
      ] },
    ],
    resources: [
      { label: "Get Cyber Safe (Government of Canada)", url: "https://www.getcybersafe.gc.ca" },
      { label: "Canadian Anti-Fraud Centre", url: "https://antifraudcentre-centreantifraude.ca" },
    ],
    rules: ["tax"], related: ["gd_skill-it-support"],
  },
  {
    id: "home-baking", title: "Sell baked goods from home", group: "make", kind: "hustle", photo: P.baking,
    summary: "Cookies, breads and custom cakes for birthdays and events. Doable as a side business, but in Ontario the kitchen rules come first: check them before your first sale.",
    tags: ["baking", "food", "creative", "local"], startup: "$100–400 to start (ingredients, packaging, food handler course), plus kitchen rental if needed", earn: "Custom cakes often $40–150; cookie boxes $20–40. Ingredients eat a big share", firstDollar: "2–4 weeks", time: "Evenings and weekends", tier: 1,
    reality: [
      "Price for your time, not just ingredients. Most new bakers charge too little.",
      "Selling from a home kitchen isn't automatic: the health unit must be notified and inspect, and in London a home food business needs its own space with a separate entrance (and zoning may not allow it). Renting time in a licensed commercial kitchen is the common workaround.",
      "Cream, custard and cheesecake are higher-risk foods with stricter rules than breads and cookies.",
      "Label allergens clearly on every box.",
      "Markets often require liability insurance and a food handler certificate.",
    ],
    phases: [
      { title: "Do it properly", blurb: "Rules first, then recipes.", steps: [
        { title: "Get a food handler certificate", detail: "Short course, low cost, and markets ask for it." },
        { title: "Read your health unit's rules and decide: home kitchen or rented kitchen", detail: "Call a public health inspector before you spend money. They'll tell you what your space needs.", link: { label: "Middlesex-London Health Unit: starting a food business", url: "https://www.healthunit.com/businesses/food-businesses/starting-a-food-business/" } },
        { title: "Check zoning and a business licence with your city, then file the notice to operate", detail: "London uses its Service London Business guides; Toronto has its own rules.", link: { label: "Toronto Public Health: starting a food business", url: "https://www.toronto.ca/community-people/health-wellness-care/health-programs-advice/food-safety/food-safety-for-businesses/starting-a-food-business/regulations-and-licensing-requirements/" } },
      ] },
      { title: "Your first orders", blurb: "Three things you make really well.", steps: [
        { title: "Pick 3 products and nail them: same taste and look every time" },
        { title: "Work out cost per item, including packaging and your time" },
        { title: "Take pre-orders from friends and coworkers for a set pickup day" },
      ] },
      { title: "Grow it", blurb: "Markets and events.", steps: [
        { title: "Apply to a local market as a home baker" },
        { title: "Offer custom orders for birthdays, showers and offices" },
      ] },
    ],
    resources: [
      { label: "Ontario Food Premises regulation (O. Reg. 493/17)", url: "https://www.ontario.ca/laws/regulation/170493" },
      { label: "Middlesex-London Health Unit: starting a food business", url: "https://www.healthunit.com/businesses/food-businesses/starting-a-food-business/" },
      { label: "Toronto Public Health: starting a food business", url: "https://www.toronto.ca/community-people/health-wellness-care/health-programs-advice/food-safety/food-safety-for-businesses/starting-a-food-business/regulations-and-licensing-requirements/" },
    ],
    local: ["markets", "business"], rules: ["food", "licence", "tax", "insurance"], related: ["gd_cert-food-handler"],
  },
  {
    id: "delivery-apps", title: "Delivery apps (Uber Eats, DoorDash, Instacart)", group: "services", kind: "hustle", photo: P.delivery,
    summary: "Sign up, turn on the app and deliver when you want. Flexible and fast to start, but read the honest maths before you rely on it.",
    tags: ["gig", "flexible", "driving", "biking"], startup: "$0 with a bike; a car costs more than you think", earn: "At least $17.95/h while on an order (Ontario); real pay per logged-in hour is often lower after costs", firstDollar: "1–2 weeks (sign-up checks)", time: "Whenever you want", tier: 0, social: "solo",
    reality: [
      "Ontario's minimum wage guarantee only covers time on an assignment, not waiting between orders.",
      "With a car, gas, wear, depreciation and proper insurance can eat a big part of what you make. A bike or e-bike in a dense area costs much less.",
      "Track every kilometre and expense: they reduce your tax.",
      "Tips make a big difference; dinner rushes and bad weather pay best.",
    ],
    phases: [
      { title: "Before you sign up", blurb: "Do the maths.", steps: [
        { title: "Know your rights as an app worker", link: { label: "Ontario: digital platform workers' rights", url: "https://www.ontario.ca/page/rights-and-protections-digital-platform-workers" } },
        { title: "If you'll drive, call your insurer about delivery use" },
        { title: "Estimate your cost per km (gas plus wear) so you can turn down bad orders" },
      ] },
      { title: "Your first week", blurb: "Test the best hours.", steps: [
        { title: "Sign up with one or two apps", link: { label: "Uber Eats: deliver in Canada", url: "https://www.uber.com/ca/en/deliver/" } },
        { title: "Work 3 dinner rushes and track earnings, hours and km" },
        { title: "Work out your real hourly rate after costs" },
      ] },
      { title: "Decide", blurb: "Keep it as a backup or move on.", steps: [
        { title: "Compare it with a part-time job or another hustle here" },
        { title: "Set aside money for tax from every payout" },
      ] },
    ],
    resources: [
      { label: "Ontario: rights of digital platform workers", url: "https://www.ontario.ca/page/rights-and-protections-digital-platform-workers" },
      { label: "Ontario minimum wage", url: "https://www.ontario.ca/minimumwage" },
      { label: "CRA: gig economy", url: "https://www.canada.ca/en/revenue-agency/programs/about-canada-revenue-agency-cra/compliance/platform-economy/gig-economy.html" },
    ],
    rules: ["delivery", "rideshare", "tax", "insurance"],
  },
  {
    id: "moving-help", title: "Moving help and furniture assembly", group: "services", kind: "hustle", photo: P.moving,
    summary: "Carry boxes, assemble IKEA furniture and mount TVs. Strong arms, a drill and reliability are most of it. Student move-out weeks are packed with work.",
    tags: ["local", "hands-on", "active", "flexible"], startup: "$50–200 (drill, bits, dolly, straps)", earn: "About $25–50 an hour", firstDollar: "1–2 weeks", time: "Flexible, busiest at month-end", tier: 1, social: "either",
    reality: [
      "It's physical: lift properly and work in pairs for heavy items.",
      "Month-end and late April to early September are busy; mid-month is quiet.",
      "TV mounting and assembly pay better per hour than lifting. Quote by job, not by hour, once you're fast.",
      "Get liability insurance before you work in other people's homes regularly.",
    ],
    phases: [
      { title: "Get set up", blurb: "Tools and a simple offer.", steps: [
        { title: "Buy or borrow a drill, bits, level, stud finder and moving straps", detail: "Tool libraries are a cheap way to start." },
        { title: "Assemble one piece of furniture for practice and time yourself" },
        { title: "Write 3 prices: assembly per piece, TV mount, moving help per hour" },
      ] },
      { title: "First jobs", blurb: "Local and word of mouth.", steps: [
        { title: "Post your offer in neighbourhood and campus groups" },
        { title: "Create a profile on TaskRabbit if it covers your city", link: { label: "TaskRabbit", url: "https://www.taskrabbit.com" } },
        { title: "Ask every customer for a review" },
      ] },
      { title: "Grow it", blurb: "Partners and peak season.", steps: [
        { title: "Team up with a friend with a truck for full moves" },
        { title: "Ask landlords and property managers for move-in and move-out work" },
      ] },
    ],
    resources: [
      { label: "TaskRabbit", url: "https://www.taskrabbit.com" },
      { label: "Kijiji services", url: "https://www.kijiji.ca" },
    ],
    local: ["makers"], rules: ["insurance", "tax"], related: ["gd_biz-junk-removal"],
  },
  {
    id: "dj", title: "DJ house parties and small events", group: "create", kind: "hustle", photo: P.dj,
    summary: "Learn to mix on free software, build a few sets, and play friends' parties before small paid gigs: birthdays, club nights, school and work events.",
    tags: ["music", "nightlife", "events", "creative"], startup: "$0 to practise; $300–1,000 for a used controller and speakers", earn: "House parties often $100–300; weddings pay more but need experience and gear", firstDollar: "2–6 months", time: "Practice on weeknights, gigs on weekends", tier: 2, social: "social",
    reality: [
      "Gear costs add up fast once you play out: speakers, mic, lights, cables, backups.",
      "Most early gigs come from friends and people who saw you play, not from ads.",
      "Venues usually handle music licensing for public events, but check before you run your own ticketed night.",
      "Late nights and lifting speakers: it's physical work, not just playing songs.",
    ],
    phases: [
      { title: "Learn to mix", blurb: "Free software, any laptop.", steps: [
        { title: "Install free DJ software: Serato DJ Lite or rekordbox", link: { label: "Serato DJ Lite (free)", url: "https://serato.com/dj/lite" } },
        { title: "Practise beatmatching and smooth transitions 3 nights a week" },
        { title: "Record a 30-minute mix and listen back for rough transitions" },
      ] },
      { title: "Play for people", blurb: "Real crowds teach you the most.", steps: [
        { title: "DJ a friend's party for free and watch what makes people dance" },
        { title: "Make 3 sets for different crowds: chill, party, wedding-safe" },
        { title: "Post a short clip of a mix with the crowd in it" },
      ] },
      { title: "Get paid gigs", blurb: "Small and steady.", steps: [
        { title: "Set prices for a 3-hour party with and without your own speakers" },
        { title: "Ask a local bar or café about a weeknight slot" },
        { title: "Write a simple agreement: hours, price, deposit, what you bring" },
      ] },
    ],
    resources: [
      { label: "Serato DJ Lite (free)", url: "https://serato.com/dj/lite" },
      { label: "rekordbox (free)", url: "https://rekordbox.com" },
    ],
    local: ["studios"], rules: ["tax", "insurance"],
  },
  {
    id: "music-production", title: "Make beats and produce music", group: "create", kind: "skill", photo: P.studio,
    summary: "Start producing on a free app, finish one track a week, and learn to mix. Selling beats and royalties come later and are usually small at first.",
    tags: ["music", "creative", "audio", "learning"], startup: "$0 (free apps); $100–300 for headphones and a small keyboard", earn: "A skill first. Selling beats online usually brings little at the start", firstDollar: "6+ months, if ever", time: "A few hours a week", tier: 0, social: "solo",
    reality: [
      "Finishing tracks matters more than gear. Aim for many small finished songs.",
      "Beat stores and streaming pay very little per play. Most income comes from working directly with artists.",
      "Use only samples you have the rights to. Free sample packs say what you're allowed to do.",
      "If your music gets played or streamed, register it so you can collect royalties.",
    ],
    phases: [
      { title: "Make your first beat", blurb: "One loop, then a full track.", steps: [
        { title: "Start in a free app: BandLab in your browser, or GarageBand on a Mac", link: { label: "BandLab (free)", url: "https://www.bandlab.com" } },
        { title: "Recreate a beat you like to learn drums, bass and melody" },
        { title: "Finish one 2-minute track this week, even if it's rough" },
      ] },
      { title: "Get better, faster", blurb: "Weekly habit.", steps: [
        { title: "Finish one track a week for 8 weeks" },
        { title: "Book a free library recording studio to record vocals or instruments" },
        { title: "Ask 3 people for honest feedback on your best two tracks" },
      ] },
      { title: "Share and collect", blurb: "Small audience, real rights.", steps: [
        { title: "Release your best tracks or work with a local artist" },
        { title: "Register your songs to collect royalties", link: { label: "SOCAN (music royalties in Canada)", url: "https://www.socan.com" } },
      ] },
    ],
    resources: [
      { label: "BandLab (free, browser)", url: "https://www.bandlab.com" },
      { label: "Ableton Live (has a free trial)", url: "https://www.ableton.com" },
      { label: "SOCAN: royalties for songwriters", url: "https://www.socan.com" },
    ],
    local: ["studios"], rules: ["tax"],
  },
  {
    id: "stock-photography", title: "Sell your photos as stock", group: "create", kind: "hustle", photo: P.camera,
    summary: "Upload photos to stock sites where businesses license them. Good practice for photographers, but think of it as a slow trickle, not a paycheque.",
    tags: ["photography", "online", "creative", "passive"], startup: "$0 if you have a camera or good phone", earn: "Cents to a few dollars per download; most portfolios earn very little in year one", firstDollar: "1–3 months", time: "A few hours a week", tier: 0, social: "solo",
    reality: [
      "There are hundreds of millions of stock photos. Generic pictures rarely sell.",
      "Photos showing real local places, everyday Canadian life and specific topics sell better than sunsets.",
      "Anyone recognisable in your photo needs a signed model release. Logos and artwork can't be shown.",
      "It builds your eye and your portfolio, which can lead to paid shoots.",
    ],
    phases: [
      { title: "Set up", blurb: "Learn what sells.", steps: [
        { title: "Make a contributor account on one stock site", link: { label: "Adobe Stock contributors", url: "https://contributor.stock.adobe.com" } },
        { title: "Read its rules on releases, logos and quality" },
        { title: "Search the site for your city and note what's missing" },
      ] },
      { title: "Upload your first 50", blurb: "Volume and keywords.", steps: [
        { title: "Shoot a themed set: your neighbourhood, a local event, people working" },
        { title: "Edit lightly and keyword every photo carefully" },
        { title: "Upload 50 and track which ones get downloads" },
      ] },
      { title: "Decide", blurb: "Use what you learned.", steps: [
        { title: "Shoot more of whatever sold" },
        { title: "Use your portfolio to pitch paid shoots to local businesses" },
      ] },
    ],
    resources: [
      { label: "Adobe Stock: contributors", url: "https://contributor.stock.adobe.com" },
      { label: "Shutterstock: contributors", url: "https://submit.shutterstock.com" },
    ],
    local: ["makers"], rules: ["tax"], related: ["gd_biz-photography", "gd_hobby-photo-walk"],
  },
  {
    id: "lifeguard", title: "Get certified as a lifeguard or swim instructor", group: "teach", kind: "hustle", photo: P.swim,
    summary: "Pools and camps hire certified lifeguards and swim instructors every year. The courses take time and money, but they lead to steady part-time work.",
    tags: ["swimming", "fitness", "certification", "summer"], startup: "Several hundred dollars across the prerequisite courses", earn: "Part-time hourly work at city pools, gyms and camps, usually above minimum wage", firstDollar: "3–6 months (courses first)", time: "Evenings and weekends; full-time in summer", tier: 3,
    reality: [
      "National Lifeguard needs prerequisites first, like Bronze Cross and first aid, so it's several courses, not one.",
      "Certifications expire and must be renewed.",
      "It's responsible work: you're the person in charge if something goes wrong.",
      "Hiring for summer starts early in the year, so plan ahead.",
    ],
    phases: [
      { title: "Check you're ready", blurb: "Strong swimmer, right age.", steps: [
        { title: "Read the National Lifeguard requirements", link: { label: "Lifesaving Society: National Lifeguard", url: "https://www.lifesavingsociety.com/lifeguarding/national-lifeguard/" } },
        { title: "Swim laps twice a week to build endurance" },
        { title: "Find course dates at your local pool or recreation centre" },
      ] },
      { title: "Get certified", blurb: "In order.", steps: [
        { title: "Take Bronze Medallion and Bronze Cross" },
        { title: "Get Standard First Aid with CPR" },
        { title: "Take National Lifeguard, and a swim instructor course if you like teaching" },
      ] },
      { title: "Get hired", blurb: "Apply early.", steps: [
        { title: "Apply to city aquatics, Ys and summer camps in winter for summer jobs" },
        { title: "Add private swim lessons once you're an instructor" },
      ] },
    ],
    resources: [
      { label: "Lifesaving Society: National Lifeguard", url: "https://www.lifesavingsociety.com/lifeguarding/national-lifeguard/" },
      { label: "Canadian Red Cross: first aid courses", url: "https://www.redcross.ca/training-and-certification/course-descriptions/first-aid-training/standard-first-aid-cpr" },
    ],
    rules: ["tax"], related: ["gd_cert-first-aid"],
  },
  {
    id: "house-cleaning", title: "House and move-out cleaning", group: "services", kind: "hustle", photo: P.cleaning,
    summary: "Reliable cleaners are always in demand, especially move-out cleans when tenants want their deposit back. Low startup, steady repeat clients.",
    tags: ["cleaning", "local", "flexible", "student-moves"], startup: "$100–200 (supplies, vacuum if clients don't have one)", earn: "About $25–40 an hour; move-out cleans often $150–400", firstDollar: "1–2 weeks", time: "Flexible, daytime", tier: 1,
    reality: [
      "It's physical and repetitive. Your speed sets your real hourly rate.",
      "Trust is everything. Clients give you their keys, so references and insurance matter.",
      "Month-end move-outs are the busiest days of the year near campuses.",
      "Quote move-out cleans after seeing photos. Ovens and fridges take longer than people think.",
    ],
    phases: [
      { title: "Set up", blurb: "Supplies and a checklist.", steps: [
        { title: "Buy basic supplies and write a room-by-room checklist" },
        { title: "Clean one home free or cheap for a friend and time it" },
        { title: "Set prices: per hour for regular cleans, per job for move-outs" },
      ] },
      { title: "First clients", blurb: "Local and word of mouth.", steps: [
        { title: "Post in neighbourhood and student housing groups before month-end" },
        { title: "Ask landlords and property managers about move-out cleans" },
        { title: "Get liability insurance before working in homes regularly" },
      ] },
      { title: "Grow it", blurb: "Regulars.", steps: [
        { title: "Offer a discount for every-two-weeks regulars" },
        { title: "Team up with a friend for bigger jobs" },
      ] },
    ],
    resources: [
      { label: "Kijiji services", url: "https://www.kijiji.ca" },
      { label: "Insurance Bureau of Canada: business coverage", url: "https://www.ibc.ca/insurance-basics/business/types-of-business-insurance-coverage" },
    ],
    rules: ["insurance", "tax"], related: ["gd_biz-junk-removal"],
  },
  {
    id: "airbnb-cohost", title: "Airbnb co-hosting", group: "services", kind: "hustle", photo: P.apartment,
    summary: "Manage listings for hosts who don't have time: messages, check-ins, cleaning and restocking, for a share of the booking. Local rules are strict, so learn them first.",
    tags: ["hospitality", "local", "flexible"], startup: "$0–200", earn: "Co-hosts often take a percentage of each booking; a few hundred dollars a month per listing", firstDollar: "1–2 months", time: "On call around check-ins", tier: 0,
    reality: [
      "Toronto only allows short-term rentals (under 28 days) in the host's own principal residence. Hosts must register with the City every year and collect a 6% accommodation tax, and whole-home rentals have a yearly night limit.",
      "Only work with hosts who are properly registered. An illegal listing can get fined and taken down.",
      "Guests message at all hours. Fast, friendly replies drive reviews.",
      "London has its own rules: check the City before you take on a listing there.",
    ],
    phases: [
      { title: "Learn the rules", blurb: "Before anything else.", steps: [
        { title: "Read Toronto's short-term rental rules", link: { label: "City of Toronto: short-term rental hosts", url: "https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts" } },
        { title: "In London, check the City's business licence list for short-term rentals", link: { label: "City of London business licences", url: "https://london.ca/business-development/business-licences" } },
        { title: "Agree with the host which parts you'll handle: messages, check-ins, cleaning, pricing" },
      ] },
      { title: "Your first listing", blurb: "Someone who trusts you.", steps: [
        { title: "Offer to co-host for a friend or family member who already hosts" },
        { title: "Write a checklist for turnovers: cleaning, linens, supplies, photos" },
        { title: "Agree in writing on your share and what you're responsible for" },
      ] },
      { title: "Grow it", blurb: "Reviews and referrals.", steps: [
        { title: "Improve photos and the listing description" },
        { title: "Ask happy hosts to refer other hosts" },
      ] },
    ],
    resources: [
      { label: "City of Toronto: short-term rental hosts", url: "https://www.toronto.ca/community-people/housing-shelter/short-term-rentals/short-term-rental-operators-hosts" },
    ],
    rules: ["licence", "tax", "platforms", "hst"],
  },
  {
    id: "candle-making", title: "Make and sell candles", group: "make", kind: "hustle", photo: P.candles,
    summary: "A craft you can learn in a weekend. Selling takes more: safe recipes, honest labels, good photos and markets that fit.",
    tags: ["crafts", "making", "markets", "creative"], startup: "$100–300 (wax, wicks, fragrance, jars, a thermometer)", earn: "Margins are thin: often a few dollars profit per candle after materials and market fees", firstDollar: "1–2 months", time: "Weekends", tier: 1,
    reality: [
      "Lots of people sell candles. A clear style or local theme helps you stand out.",
      "Test burn every recipe for hours before selling. Wick size changes everything.",
      "Canadian product safety law applies to anything you sell: candles must be safe in normal use, and the Candles Regulations ban ones that relight by themselves. Add clear burn warnings.",
      "Market booth fees can wipe out a slow day's profit. Start with one market and track it.",
    ],
    phases: [
      { title: "Learn the craft", blurb: "Safety first.", steps: [
        { title: "Make 5 test candles in one jar size and burn-test them fully" },
        { title: "Read the rules for selling candles in Canada", link: { label: "Candles Regulations (SOR/2016-165)", url: "https://laws-lois.justice.gc.ca/eng/regulations/SOR-2016-165/" } },
        { title: "Write down cost per candle: wax, wick, fragrance, jar, label" },
      ] },
      { title: "First sales", blurb: "Friends, then a market.", steps: [
        { title: "Make a small batch of 3 scents with clean labels and warnings" },
        { title: "Sell to friends and coworkers first and ask for feedback" },
        { title: "Apply to one local market and track what sells" },
      ] },
      { title: "Grow it", blurb: "Repeat buyers.", steps: [
        { title: "Offer custom candles for weddings, showers and gifts" },
        { title: "List on Etsy once your photos and recipes are consistent", link: { label: "Etsy fee basics", url: "https://help.etsy.com/hc/en-us/articles/360035902374-Etsy-Fee-Basics" } },
      ] },
    ],
    resources: [
      { label: "Candles Regulations (Government of Canada)", url: "https://laws-lois.justice.gc.ca/eng/regulations/SOR-2016-165/" },
      { label: "Etsy fee basics", url: "https://help.etsy.com/hc/en-us/articles/360035902374-Etsy-Fee-Basics" },
    ],
    local: ["markets", "makers"], rules: ["tax", "platforms", "insurance"],
  },
  {
    id: "digital-products", title: "Sell digital templates and planners", group: "make", kind: "hustle", photo: P.templates,
    summary: "Design resume templates, planners, budgets or social media templates once and sell them as downloads. Low cost, but crowded and slow to start.",
    tags: ["design", "online", "canva", "passive"], startup: "$0–50", earn: "Most shops sell little at first; a good niche can bring steady small sales", firstDollar: "1–3 months", time: "A few hours a week", tier: 0, social: "solo",
    reality: [
      "Thousands of shops sell the same planners. Pick a specific audience, like Ontario nursing students or first-time renters.",
      "Etsy charges $0.20 USD per listing plus 6.5% per sale, plus payment processing.",
      "Don't copy other sellers' designs or use fonts and images you don't have rights to sell.",
    ],
    phases: [
      { title: "Find a niche", blurb: "Specific beats pretty.", steps: [
        { title: "List 5 audiences you understand and what they'd print or download" },
        { title: "Search Etsy for each and note gaps and reviews' complaints" },
        { title: "Pick one product to make first" },
      ] },
      { title: "Make and list", blurb: "Three products, done well.", steps: [
        { title: "Design 3 templates in Canva or Google Sheets" },
        { title: "Make clear preview images showing what's inside" },
        { title: "List them on Etsy with honest, specific titles", link: { label: "Etsy fee basics", url: "https://help.etsy.com/hc/en-us/articles/360035902374-Etsy-Fee-Basics" } },
      ] },
      { title: "Learn and adjust", blurb: "Data after 30 days.", steps: [
        { title: "After a month, look at views versus sales and fix the weakest listing" },
        { title: "Share your templates where your audience already hangs out" },
      ] },
    ],
    resources: [
      { label: "Etsy fee basics", url: "https://help.etsy.com/hc/en-us/articles/360035902374-Etsy-Fee-Basics" },
      { label: "Canva", url: "https://www.canva.com" },
    ],
    rules: ["tax", "platforms"], related: ["gd_biz-print-on-demand"],
  },
  {
    id: "ai-automation", title: "Set up AI and automation for small businesses", group: "tech", kind: "hustle", photo: P.ai,
    summary: "Many small businesses waste hours on copy-paste work. Connect their forms, email, calendar and spreadsheets with tools like Zapier and AI assistants, and charge per project.",
    tags: ["ai", "tech", "freelance", "business"], startup: "$0 (free tiers to learn)", earn: "Small projects often $200–1,500 once you have examples", firstDollar: "1–3 months", time: "Flexible", tier: 0, social: "solo",
    reality: [
      "Businesses pay for saved time, not for AI. Start by asking what eats their week.",
      "Customer data is sensitive. Canadian privacy law applies, so only connect what's needed and never paste private data into tools you don't control.",
      "Automations break when apps change. Offer a small monthly check-up plan.",
    ],
    phases: [
      { title: "Learn by fixing your own week", blurb: "Automate something you do.", steps: [
        { title: "Build 3 automations for yourself: form to spreadsheet, email to calendar, a weekly summary", link: { label: "Zapier (free plan)", url: "https://zapier.com" } },
        { title: "Learn to write clear instructions for AI tools", detail: "The Use AI at work guide in Lively covers the basics." },
        { title: "Read the basics of Canadian privacy law for businesses", link: { label: "Office of the Privacy Commissioner of Canada", url: "https://www.priv.gc.ca/en/" } },
      ] },
      { title: "First client", blurb: "One business, one problem.", steps: [
        { title: "Ask a local business owner what repetitive task they hate" },
        { title: "Fix it for free or cheap and measure the hours saved" },
        { title: "Write a one-page case study with before and after" },
      ] },
      { title: "Make it a service", blurb: "Packages and care plans.", steps: [
        { title: "Offer 2 or 3 fixed packages with clear prices" },
        { title: "Add a monthly maintenance plan" },
      ] },
    ],
    resources: [
      { label: "Zapier", url: "https://zapier.com" },
      { label: "Office of the Privacy Commissioner of Canada", url: "https://www.priv.gc.ca/en/" },
    ],
    local: ["tech", "business"], rules: ["tax", "hst"], related: ["gd_skill-ai-at-work", "gd_biz-web-design"],
  },
];
