// Fashion and style guides written for the app (Dec 2026). The London shops that fit each
// guide are linked on its page (lib/related.ts matches them by tag). Brand links go to each
// brand's own site; we state no prices for brands because they change.
import type { Guide, GuideSection } from "./types";

type S = {
  id: string; title: string; summary: string; photos: string[]; tags: string[];
  cost: string; costTier: 0 | 1 | 2 | 3; time: string; social?: "solo" | "social" | "either";
  facts: [string, string][]; sections: GuideSection[]; steps: string[]; links?: { label: string; url: string }[];
};
function sty(s: S): Guide {
  return {
    id: `gd_style-${s.id}`, kind: "style", category: "creative", title: s.title, summary: s.summary, photos: s.photos,
    tags: ["fashion", "style", ...s.tags], costTier: s.costTier, costText: s.cost, timeText: s.time,
    energy: "low", social: s.social ?? "either", facts: s.facts, sections: s.sections, links: s.links ?? [], steps: s.steps,
  };
}

export const BRANDS: { name: string; city: string; what: string; url: string }[] = [
  { name: "Naked & Famous Denim", city: "Montreal", what: "Raw and selvedge jeans in wild fabrics (glow-in-the-dark, scratch-and-sniff). A denim nerd's gateway.", url: "https://nakedandfamousdenim.com" },
  { name: "Reigning Champ", city: "Vancouver", what: "Heavyweight fleece hoodies and sweats, the kind that last ten years.", url: "https://reigningchamp.com" },
  { name: "Kotn", city: "Toronto", what: "Clean everyday basics made from Egyptian cotton, sourced directly from farms.", url: "https://kotn.com" },
  { name: "Province of Canada", city: "Montreal", what: "Made-in-Canada sweats, tees and underwear with a cozy cottage feel.", url: "https://provinceofcanada.com" },
  { name: "Peace Collective", city: "Toronto", what: "Graphic sweatshirts (the 'Home is Canada' crewneck) that give back with each purchase.", url: "https://peacecollective.com" },
  { name: "Manitobah", city: "Winnipeg", what: "Indigenous-owned maker of mukluks, moccasins and winter boots.", url: "https://www.manitobah.com" },
  { name: "Viberg", city: "Victoria", what: "Hand-built work boots, family-made since 1931. A forever pair to save up for.", url: "https://www.viberg.com" },
  { name: "Dime", city: "Montreal", what: "Skate brand with a sense of humour: graphic tees, fleece and caps.", url: "https://dimemtl.com" },
  { name: "Frank And Oak", city: "Montreal", what: "Modern everyday wardrobe with a sustainability focus.", url: "https://www.frankandoak.com" },
  { name: "Encircled", city: "Toronto", what: "Versatile, made-in-Canada pieces designed to work for travel and the office.", url: "https://www.encircled.co" },
  { name: "DUER", city: "Vancouver", what: "Stretch performance denim you can actually bike or hike in.", url: "https://shopduer.com" },
  { name: "Roots", city: "Toronto", what: "The classic: sweatpants, leather bags and cabin style since 1973. Worth a second look.", url: "https://www.roots.com" },
];

export const STYLE_GUIDES: Guide[] = [
  sty({
    id: "find-your-style", title: "Find your personal style in 30 days", photos: ["1523398002811-999ca8dec234", "1787682912838-4d0edf47cfbe"], tags: ["personal-style", "life-board"],
    summary: "Stop buying random things you never wear. Save 30 looks you love to your Life Board, spot the patterns, and you'll have a style you can name in three words.",
    cost: "Free", costTier: 0, time: "30 days, 10 minutes a day", social: "solo",
    facts: [["Cost", "Free"], ["Time", "10 minutes a day"], ["You'll end with", "Three style words and a short wish list"], ["Good for", "Anyone who feels like they have nothing to wear"]],
    sections: [
      { heading: "Week 1: collect", items: ["Save one outfit a day to your Life Board: from Reels here, street style, films, people you see downtown.", "Don't judge yet. Save anything that makes you stop scrolling.", "Take a photo of the outfit you feel best in this week."] },
      { heading: "Week 2: spot patterns", items: ["Look at your board all at once. What colours keep showing up?", "Which shapes: baggy or fitted, long or cropped?", "Write three words that describe it (for example: relaxed, earthy, 90s)."] },
      { heading: "Week 3: audit your closet", items: ["Pull out everything that matches your three words. That's your core.", "Bag anything you haven't worn in a year that doesn't fit the words; sell or donate it.", "Make a wish list of 3 to 5 missing pieces."] },
      { heading: "Week 4: hunt", items: ["Go thrifting or vintage shopping with only your wish list.", "Try one outfit that's a little braver than usual.", "Post it as a Reel and tag the shop you found it at."] },
    ],
    steps: ["Save today's first look to your Life Board", "Set a daily 10-minute reminder", "On day 14, write your three style words"],
  }),
  sty({
    id: "oev-thrift-crawl", title: "Old East Village thrift crawl", photos: ["1759630814559-f9fffe187384", "1699898016940-ac6892b79171"], tags: ["thrift", "vintage", "second-hand", "crawl"],
    summary: "A Saturday walk along Dundas Street East through London's best cluster of second-hand and vintage shops, ending at a two-floor vintage market.",
    cost: "Bring $20–60", costTier: 1, time: "3–4 hours on a Saturday", social: "social",
    facts: [["Where", "Dundas St from Adelaide to Elias St"], ["Best day", "Saturday (the vintage market is weekends only)"], ["Bring", "Cash, a tote bag, comfy shoes"], ["Good for", "A cheap afternoon with a friend"]],
    sections: [
      { heading: "The route (west to east)", ordered: true, items: ["Funky Find, 636 Dundas: mid-century furniture and decor. Look, even if you're not buying.", "Silk Road, 662 Dundas: clothes, shoes and odd finds. Say hi to the shop cat.", "Old East Exchange, 784 Dundas: a real mix, clothing at the back.", "Old East Vintage Market, 1100 Dundas: two floors of vendors, weekends only.", "The Vintage Showroom, 1025 Elias St (one block north): The Sentimentalist for clothing, Back to the Fuchsia for decor."] },
      { heading: "Make it a day", items: ["Refuel on Dundas, or walk a few minutes south to the Western Fair farmers' market on Saturday mornings.", "Set a group challenge: best find under $15 wins, loser buys coffee.", "Post your haul as a Reel and tag where you found each piece."] },
      { heading: "Before you go", items: ["Hours change, especially for small shops: check their pages the morning of.", "Small shops often prefer cash or have card minimums."] },
    ],
    steps: ["Pick a Saturday and invite one friend", "Set your budget and one thing you're hunting for", "Start at 636 Dundas around 11 am"],
  }),
  sty({
    id: "vintage-101", title: "How to spot great vintage", photos: ["1559551409-dadc959f76b8", "1614990354198-b06764dcb13c"], tags: ["vintage", "second-hand", "thrift"],
    summary: "The difference between a $10 treasure and $10 of junk is in the tag, the seams and the fabric. Here's what vintage sellers check in five seconds.",
    cost: "Free to learn", costTier: 0, time: "15 minute read, a lifetime of hunting",
    facts: [["Check first", "Fabric tag, seams, zips"], ["Best fabrics", "Wool, cotton, linen, silk, leather"], ["Skip", "Pilled synthetics, stains in armpits"], ["Good for", "Thrifters who want better finds"]],
    sections: [
      { heading: "Five-second checks", ordered: true, items: ["Fabric tag: 100% wool, cotton, linen or silk ages well. Acrylic and polyester pill.", "Seams: tug gently. Tight, even stitching means it was made to last.", "Zips and buttons: metal zips are a good sign; check they run smoothly.", "Armpits and collar: stains there rarely come out.", "Smell: musty can wash out, smoke often can't."] },
      { heading: "Clues to age", items: ["Made in Canada or USA labels are often older pieces.", "Single-stitch hems on t-shirt sleeves usually mean pre-late-90s.", "Metal zips with a brand stamped on the pull (Talon, YKK) can help date jackets.", "Union labels in the seam suggest North American-made garments."] },
      { heading: "Sizing", items: ["Vintage sizes run small: ignore the number and measure.", "Carry a soft tape measure and know your chest, waist and inseam.", "Tailors can take in, but rarely let out. Buy a little big, not small."] },
      { heading: "Care", items: ["Wash wool by hand in cold water, lay flat to dry.", "Leather: wipe clean, condition once a season.", "Freeze a wool sweater in a bag overnight to kill anything living in it."] },
    ],
    steps: ["Save this guide to your board", "Put a soft tape measure in your bag", "Try the five-second check at the next thrift store"],
  }),
  sty({
    id: "canadian-brands", title: "Canadian brands you haven't heard of yet", photos: ["1445205170230-053b83016050", "1558769132-cb1aea458c5e"], tags: ["local-brands", "boutique", "brands"],
    summary: "Twelve Canadian labels worth knowing, from Montreal denim with scratch-and-sniff jeans to hand-built boots from Victoria. Save the ones that fit your style.",
    cost: "Varies by brand", costTier: 2, time: "Browse in 20 minutes", social: "solo",
    facts: [["Brands", "12 Canadian labels"], ["From", "Montreal, Toronto, Vancouver, Winnipeg, Victoria"], ["Tip", "Many have outlet sales in January"], ["Good for", "Buying fewer, better things"]],
    sections: [
      ...BRANDS.map((b) => ({ heading: `${b.name} (${b.city})`, text: b.what })),
      { heading: "How to shop them", items: ["Sign up for one or two newsletters only: sales are where you'll save.", "Check thrift stores for these labels too; Roots and Reigning Champ turn up often.", "Buy one piece, wear it 30 times, then decide if you want more."] },
    ],
    links: BRANDS.map((b) => ({ label: b.name, url: b.url })),
    steps: ["Open two brands that match your style words", "Save a favourite piece to your Life Board", "Look for it second-hand before buying new"],
  }),
  sty({
    id: "capsule", title: "Build a 20-piece capsule wardrobe", photos: ["1490481651871-ab68de25d43d", "1558769132-cb1aea458c5e"], tags: ["capsule", "personal-style", "budget"],
    summary: "Twenty pieces that all go together make more outfits than a packed closet. Here's the formula, built for London's four seasons.",
    cost: "Start with what you own", costTier: 1, time: "An afternoon to plan", social: "solo",
    facts: [["Pieces", "About 20, plus shoes and outerwear"], ["Colours", "3 neutrals + 1–2 accent colours"], ["Outfits", "50+ combinations"], ["Good for", "Fast mornings, less spending"]],
    sections: [
      { heading: "The formula", items: ["5 tops for everyday (tees, a knit, a button-up)", "2 layering pieces (sweater, overshirt or cardigan)", "4 bottoms (two jeans, one trouser, one wildcard)", "2 jackets (a light one, a real Canadian winter coat)", "3 pairs of shoes (sneakers, boots, something nicer)", "4 wildcard pieces that make it yours"] },
      { heading: "Pick your colours", items: ["Choose three neutrals (black, cream, navy, grey, olive, brown).", "Add one or two accent colours you love on your board.", "Every top should work with every bottom. That's the test."] },
      { heading: "London seasons", items: ["Winter: thermal base layer, warm boots, a coat that covers your hips.", "Spring and fall: layers. Overshirts earn their spot.", "Summer: swap knits for linen and shorts, same colours."] },
    ],
    steps: ["Pull everything out of your closet and pick your 3 neutrals", "Choose the 20 pieces you already own that fit", "List the 2 or 3 gaps and hunt them second-hand"],
  }),
  sty({
    id: "ten-by-ten", title: "The 10x10 challenge: 10 pieces, 10 days", photos: ["1787682912838-4d0edf47cfbe", "1523398002811-999ca8dec234"], tags: ["challenge", "personal-style", "capsule"],
    summary: "Pick 10 pieces from your closet, make 10 outfits in 10 days, and post each one. It's the fastest way to find out what you actually love wearing.",
    cost: "Free", costTier: 0, time: "10 days", social: "social",
    facts: [["Rules", "10 pieces (shoes count), 10 days, no repeats of the full outfit"], ["Cost", "Free"], ["Do it with", "A friend, for accountability"], ["Good for", "Getting dressed with more confidence"]],
    sections: [
      { heading: "How it works", ordered: true, items: ["Pick 10 items: about 4 tops, 3 bottoms, 2 shoes and 1 layer.", "Each day, make a new outfit using only those 10.", "Take a mirror photo or a quick Reel every day.", "On day 10, look back: which outfits felt most like you?"] },
      { heading: "Make it fun", items: ["Do it with a friend and compare on day 10.", "Theme a day: monochrome, all thrifted, dress like your favourite film character.", "Accessories are free: hats, jewellery and bags don't count."] },
      { heading: "What you learn", items: ["Which pieces do the most work (buy more like those).", "Which ones you avoided (sell or donate them).", "What's actually missing from your closet."] },
    ],
    steps: ["Pick your 10 pieces tonight", "Post day 1 as a Reel", "Invite a friend to do it with you"],
  }),
  sty({
    id: "thrift-flip", title: "Thrift flip: alter and upcycle your finds", photos: ["1578353022142-09264fd64295", "1773511237767-0e324389922a"], tags: ["upcycle", "sewing", "thrift", "diy"],
    summary: "Turn a $5 thrift find into something no one else has: crop it, dye it, patch it or tailor it. Start with no sewing machine at all.",
    cost: "$5–30 in supplies", costTier: 1, time: "An evening per project", social: "solo",
    facts: [["Start with", "Needle, thread, fabric scissors, pins"], ["First project", "Hemming jeans or cropping a tee"], ["Next", "Fabric dye, patches, visible mending"], ["Good for", "Making your style truly one-of-a-kind"]],
    sections: [
      { heading: "Five beginner flips", ordered: true, items: ["Crop a tee or crewneck: cut, then roll or hem the edge.", "Hem jeans to the right length (cut, fold twice, stitch).", "Dye a faded piece a deeper colour with fabric dye in a bucket.", "Add patches or embroider a small design on a jacket.", "Visible mending: patch a hole with a contrasting fabric on purpose."] },
      { heading: "Level up", items: ["Pick up a basic sewing machine second-hand: they show up at thrift stores.", "Turn oversized men's shirts into fitted ones by taking in the side seams.", "Swap boring buttons for vintage ones."] },
      { heading: "Rules", items: ["Practise on something that cost $3, not your favourite piece.", "Wash and dry it first so it doesn't shrink after you alter it.", "Measure twice, cut once."] },
    ],
    steps: ["Buy one cheap piece to practise on", "Watch one tutorial for that exact flip", "Post the before and after"],
  }),
  sty({
    id: "first-suit", title: "Buy your first suit (and make it fit)", photos: ["1775880306927-7fa1a20dfa0d", "1763771444795-85740205e3e9"], tags: ["menswear", "tailoring", "boutique"],
    summary: "Weddings, interviews, grad. A well-fitted suit beats an expensive one every time. Here's what to check in the mirror and what a tailor can fix.",
    cost: "Suit + about $40–100 tailoring", costTier: 3, time: "2 shop visits + tailoring", social: "either",
    facts: [["First colour", "Navy or charcoal"], ["Must fit off the rack", "Shoulders"], ["Tailor can fix", "Sleeves, trouser length, waist"], ["Good for", "Weddings, interviews, grad"]],
    sections: [
      { heading: "Fit checklist", ordered: true, items: ["Shoulders: the seam ends where your shoulder ends. No dimple, no overhang. This can't be fixed.", "Jacket button: closes without pulling into an X.", "Length: covers most of your seat.", "Sleeves: show about 1 cm of shirt cuff.", "Trousers: a slight break or none at the shoe."] },
      { heading: "Smart buying", items: ["Navy or charcoal works for almost anything.", "Go to a menswear shop and ask them to show you good fit, even if you buy elsewhere.", "Vintage and thrift suits can be great: check shoulders first, then budget for tailoring.", "Allow two to three weeks for alterations before your event."] },
    ],
    steps: ["Decide what it's for and your budget", "Try on at a London menswear shop to learn your size and fit", "Book tailoring at least two weeks before your event"],
  }),
  sty({
    id: "sneaker-rotation", title: "Start a sneaker rotation (and keep them clean)", photos: ["1542291026-7eec264c27ff", "1608231387042-66d1773070a5"], tags: ["sneakers", "streetwear"],
    summary: "Three pairs on rotation last longer than one pair worn every day. Plus how to clean white soles, store them and avoid fakes.",
    cost: "Cleaning kit about $15–25", costTier: 1, time: "20 minutes a clean", social: "solo",
    facts: [["Rotation", "3 pairs: everyday, sport, statement"], ["Clean", "Soft brush, warm water, mild soap"], ["Avoid", "The washing machine and the dryer"], ["Good for", "Sneakerheads in the making"]],
    sections: [
      { heading: "Build a rotation", items: ["Everyday: a clean white or neutral low-top.", "Sport: something you actually run or train in.", "Statement: the colourway you saved to your board."] },
      { heading: "How to clean", ordered: true, items: ["Take out laces and insoles.", "Dry brush the dirt off.", "Scrub with warm water and a little mild soap; use a toothbrush on soles.", "Wash laces in a bowl of soapy water.", "Stuff with paper and air dry away from heaters."] },
      { heading: "Avoid fakes", items: ["Buy from the brand or an authorized store when you can.", "For resale, use platforms that authenticate, or meet in person and check carefully.", "If the price is far below everyone else's, it's probably fake."] },
      { heading: "Second-hand finds", items: ["DugOut Vintage at Covent Garden Market carries vintage sneakers.", "Thrift stores get barely-worn pairs: check the shoe wall every visit."] },
    ],
    steps: ["Save the pair you want next to your board", "Give your everyday pair a proper clean this weekend", "Check DugOut Vintage downtown"],
  }),
  sty({
    id: "resell-closet", title: "Resell your closet, fund your next find", photos: ["1582719188393-bb71ca45dbb9", "1520006403909-838d6b92c22e"], tags: ["resell", "thrift", "budget", "side-hustle"],
    summary: "Clothes you don't wear are money sitting in a drawer. Sell them, then spend it on pieces you'll actually love.",
    cost: "Free to start", costTier: 0, time: "A weekend to start", social: "solo",
    facts: [["Fastest", "Bring it to a buy-and-sell store"], ["Best price", "Sell it yourself online"], ["Photos", "Daylight, plain wall, show the tag"], ["Good for", "Clearing space and funding new finds"]],
    sections: [
      { heading: "Three ways to sell", items: ["Fastest: a buy-and-sell store like Plato's Closet pays on the spot for in-style pieces.", "Best price: list it yourself online with clear photos and measurements.", "Easiest: donate what won't sell to a charity thrift store."] },
      { heading: "Listings that sell", items: ["Photograph in daylight against a plain wall, front, back and the tag.", "Give measurements, not just the size.", "Price by checking what the same item actually sold for.", "Meet in a public place for local sales."] },
      { heading: "Turn it into a habit", items: ["One in, one out: every new piece means one goes.", "Keep a 'sell' bag in your closet and empty it each month."] },
    ],
    steps: ["Pull five things you haven't worn in a year", "Photograph them in daylight", "List or bring them in this week"],
  }),
];
