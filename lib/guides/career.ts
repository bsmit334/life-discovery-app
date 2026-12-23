// Career, skills and side-business guides (written Dec 2026 for Ontario, Canada).
// Pay and price figures are rough ranges to set expectations, not promises: they vary by
// experience and market. Every program and certification links to its official page.
import type { Guide } from "./types";

const PH = {
  laptop: "1763568258320-c954a19683e3",
  macbook: "1525547719571-a2d4ac8945e2",
  numbers: "1529078155058-5d716f45d604",
  excel: "1658203897339-0b8c64a42fba",
  office: "1505373877841-8d25f7d46678",
  learning: "1763896081109-ed6bf56ae955",
  trades: "1621905251189-08b45d6a269e",
  health: "1624727828489-a1e03b79bba8",
  papers: "1771758249853-415175dc29b9",
  detailing: "1780558852670-3f49298ecc1f",
  lawn: "1780419748459-075ce111534a",
  camera: "1542038784456-1ea8e935640e",
  thrift: "1582719188393-bb71ca45dbb9",
  coffee: "1495474472287-4d71bcdd2085",
  bar: "1470337458703-46ad1756a187",
  gym: "1761839258420-5c3e2f2e2a74", // a gym workout (was a climbing photo)
  socialMedia: "1563986768494-4dee2763ff3f", // laptop + phone, managing a feed
  tutoring: "1758685733907-42e9651721f5", // tutor helping a student with math
  pressureWash: "1677956787377-a0f32c0974af", // worker using a pressure washer
  junk: "1781425009053-2baffa997d8c", // pickup truck loaded with trash bags
  printShop: "1773525912476-213bff96b8a4", // screen printing a shirt design
  dogWalk: "1782218948504-2fe2efd680a7", // people walking dogs on a park path
};

const ADMIN = {
  heading: "Running it legally in Ontario",
  items: [
    "Using a name other than your own legal name? Register it on the Ontario Business Registry (about $60 for 5 years).",
    "Track every dollar in and out (a spreadsheet is fine) and keep receipts. Side income is taxable and goes on your tax return.",
    "You must register for GST/HST once you earn over $30,000 in four consecutive quarters. Under that, it's optional.",
    "Some business types need a City of London business licence: check the list before you start.",
    "Get liability insurance once you work on other people's property or cars.",
  ],
};
const ADMIN_LINKS = [
  { label: "Ontario Business Registry", url: "https://www.ontario.ca/page/ontario-business-registry-all-services" },
  { label: "CRA: when to register for GST/HST", url: "https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/when-register-charge" },
  { label: "City of London business licences", url: "https://london.ca/business-development/business-licences" },
  { label: "Starter Company Plus (Ontario grants and training for new businesses)", url: "https://www.ontario.ca/page/starter-company-plus" },
];

// ---------- Skill paths for jobs ----------
type Skill = { id: string; title: string; summary: string; photo: string; tags: string[]; pay: string; time: string; cost: string; tier: 0 | 1 | 2 | 3; learn: string[]; plan: string[]; prove: string[]; links: { label: string; url: string }[] };
const skill = (s: Skill): Guide => ({
  id: `gd_skill-${s.id}`, kind: "skill", category: "career", title: s.title, summary: s.summary, photos: [s.photo],
  tags: ["skills", "career", ...s.tags], costTier: s.tier, costText: s.cost, timeText: s.time, energy: "medium", social: "solo",
  facts: [["Typical starting pay", s.pay], ["Time to job-ready", s.time], ["Cost", s.cost]],
  sections: [
    { heading: "Skills to learn", items: s.learn },
    { heading: "A step-by-step plan", items: s.plan, ordered: true },
    { heading: "How to prove it to employers", items: s.prove },
  ],
  links: s.links, steps: s.plan.slice(0, 3),
});

const SKILLS: Guide[] = [
  skill({
    id: "it-support", title: "Break into IT support", photo: PH.laptop, tags: ["tech", "it", "entry-level"], pay: "$40k–55k", time: "3–6 months", cost: "$0–500", tier: 1,
    summary: "Help desk and IT support is one of the most reliable ways into tech without a degree. Learn to fix computers, networks and accounts, then grow into cloud or security.",
    learn: ["Windows and macOS troubleshooting", "Networking basics (IP, DNS, Wi-Fi)", "Microsoft 365 and Google Workspace admin", "Ticketing and explaining tech to non-tech people", "Security basics: passwords, MFA, phishing"],
    plan: ["Start the Google IT Support certificate or CompTIA A+ study", "Build a home lab: an old PC, install Linux, set up a router", "Volunteer to fix friends' and family's tech and write down each problem you solved", "Apply to help desk roles at schools, hospitals, and managed service providers in London", "After a year, add a cloud cert (AWS or Azure) or Security+"],
    prove: ["A cert (A+ or Google IT)", "A short write-up of 10 problems you solved", "A home-lab project on GitHub or a blog"],
    links: [{ label: "Google Career Certificates", url: "https://grow.google/certificates/" }, { label: "CompTIA A+", url: "https://www.comptia.org/certifications/a" }],
  }),
  skill({
    id: "web-developer", title: "Learn to code: web developer path", photo: PH.macbook, tags: ["tech", "coding", "web"], pay: "$50k–70k", time: "9–18 months", cost: "Free", tier: 0,
    summary: "Build websites and apps with HTML, CSS and JavaScript. Free courses are excellent; the hard part is building real projects and sticking with it.",
    learn: ["HTML and CSS (layout, responsive design)", "JavaScript fundamentals", "A framework: React", "Git and GitHub", "Basic back end: Node.js and a database", "Using AI coding tools well, and checking what they write"],
    plan: ["Do The Odin Project or freeCodeCamp for 1 hour a day", "Rebuild a site you like, from scratch", "Build 3 real projects (one for a local business or club)", "Put them on GitHub with live links", "Join a local meetup or hackathon and apply to junior and co-op roles"],
    prove: ["A portfolio site with 3 live projects", "A GitHub profile with steady commits", "A real client or volunteer project"],
    links: [{ label: "The Odin Project (free)", url: "https://www.theodinproject.com" }, { label: "freeCodeCamp (free)", url: "https://www.freecodecamp.org" }],
  }),
  skill({
    id: "data-analyst", title: "Become a data analyst", photo: PH.numbers, tags: ["data", "excel", "sql"], pay: "$50k–65k", time: "6–9 months", cost: "$0–300", tier: 1,
    summary: "Every company has data and too few people who can turn it into answers. Excel, SQL and a dashboard tool will get you very far.",
    learn: ["Excel: formulas, XLOOKUP, pivot tables, charts", "SQL: SELECT, JOIN, GROUP BY", "A dashboard tool: Power BI or Tableau", "Basic statistics", "Telling a clear story with a chart"],
    plan: ["Master Excel pivot tables this month", "Learn SQL with a free course and practise on real datasets", "Take the Google Data Analytics certificate", "Do 3 projects on public data (e.g. City of London or Statistics Canada open data)", "Apply for analyst, reporting and operations roles"],
    prove: ["3 dashboard projects with write-ups", "A cert", "A one-page case study: question, analysis, recommendation"],
    links: [{ label: "Google Career Certificates (Data Analytics)", url: "https://grow.google/certificates/" }, { label: "Microsoft Learn (Power BI, Excel)", url: "https://learn.microsoft.com/en-us/training/" }],
  }),
  skill({
    id: "digital-marketing", title: "Digital marketing skills", photo: PH.office, tags: ["marketing", "social-media", "business"], pay: "$42k–55k", time: "3–6 months", cost: "Free", tier: 0,
    summary: "Social media, ads, email and analytics. Useful for any job and for your own side business, and local businesses need help with it.",
    learn: ["Writing posts and short videos that get watched", "Google Ads and Meta ads basics", "Email marketing", "Google Analytics", "Simple SEO for local businesses"],
    plan: ["Get the free Google Ads certification on Skillshop", "Take HubSpot Academy's free Inbound Marketing course", "Run social for a club, friend's business or yourself for 60 days", "Track results: followers, clicks, sales", "Pitch 3 local businesses with a simple plan"],
    prove: ["Before-and-after numbers from a real account", "Google Ads and HubSpot certifications", "3 sample content calendars"],
    links: [{ label: "Google Ads certification (Skillshop)", url: "https://support.google.com/google-ads/answer/7539883" }, { label: "HubSpot Academy (free)", url: "https://academy.hubspot.com" }],
  }),
  skill({
    id: "skilled-trades", title: "Start a skilled trade apprenticeship", photo: PH.trades, tags: ["trades", "apprenticeship", "hands-on"], pay: "$20–28/h as an apprentice, rising to $35–50/h licensed", time: "4–5 years (paid while you learn)", cost: "Low (earn while learning)", tier: 1,
    summary: "Electricians, plumbers, HVAC and welders are in demand across Ontario. You get paid while you train, and many go on to run their own business.",
    learn: ["Safety (Working at Heights, WHMIS)", "Math and blueprint reading", "Hands-on technical skills for your trade", "Customer communication"],
    plan: ["Explore trades on Skilled Trades Ontario and pick 2 that fit you", "Consider a pre-apprenticeship or college program (Fanshawe has many)", "Find an employer sponsor: call local contractors and unions", "Register as an apprentice", "Complete in-school blocks and hours, then write your Certificate of Qualification exam"],
    prove: ["A safety certificate or two", "References from any hands-on work", "Showing up on time, every time (seriously)"],
    links: [{ label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" }, { label: "Fanshawe College", url: "https://www.fanshawec.ca" }],
  }),
  skill({
    id: "healthcare-entry", title: "Get into healthcare: PSW and beyond", photo: PH.health, tags: ["healthcare", "helping-people"], pay: "$22–27/h as a PSW", time: "6–8 months", cost: "College tuition (aid often available)", tier: 2,
    summary: "Personal Support Workers are needed everywhere, the training is short, and it's a stepping stone to nursing and other health careers.",
    learn: ["Personal care and safe lifting", "Communication with patients and families", "Infection control", "First aid and CPR"],
    plan: ["Get Standard First Aid & CPR", "Volunteer at a hospital or long-term care home to see if you like it", "Enrol in a PSW certificate (Fanshawe or another college)", "Do your placement and ask for a reference", "Later, bridge to Practical Nursing if you want more"],
    prove: ["PSW certificate", "First aid", "Volunteer hours and references"],
    links: [{ label: "Red Cross Standard First Aid & CPR", url: "https://www.redcross.ca/training-and-certification/course-descriptions/first-aid-training/standard-first-aid-cpr" }, { label: "Fanshawe College", url: "https://www.fanshawec.ca" }],
  }),
  skill({
    id: "sales", title: "Sales and communication skills", photo: PH.office, tags: ["sales", "communication", "business"], pay: "$45k–70k+ with commission", time: "1–3 months to start", cost: "Free", tier: 0,
    summary: "Sales is the skill behind every business, raise and side hustle. Learn to ask good questions, handle 'no' and follow up.",
    learn: ["Asking questions and listening", "Writing short, clear emails", "Handling objections", "Following up without being annoying", "Using a simple CRM"],
    plan: ["Read one classic sales book and take notes", "Practise: sell something small (reselling counts)", "Call 20 businesses for a cause or club and track results", "Apply for SDR, inside sales or retail-to-sales roles", "Ask top performers if you can shadow a call"],
    prove: ["Real numbers: calls made, meetings booked, sales closed", "A story of turning a 'no' into a 'yes'"],
    links: [{ label: "HubSpot Academy sales courses (free)", url: "https://academy.hubspot.com" }],
  }),
  skill({
    id: "real-estate", title: "Become a real estate agent in Ontario", photo: PH.papers, tags: ["real-estate", "sales", "licensing"], pay: "Commission-based; first year is often slow", time: "6–12 months", cost: "~$3,000–4,000 in courses and fees", tier: 3,
    summary: "Ontario agents are licensed by RECO after completing the Real Estate Salesperson Program through Humber. Great for self-starters who like people.",
    learn: ["Ontario real estate law and contracts", "Pricing and market analysis", "Lead generation and networking", "Negotiation"],
    plan: ["Read RECO's 'becoming a real estate agent' page", "Enrol in Humber's Real Estate Salesperson Program", "Pass the course exams", "Join a brokerage and register with RECO", "Build your network and content before your first listing"],
    prove: ["Your licence", "A local market newsletter or video series"],
    links: [{ label: "RECO: becoming a real estate agent", url: "https://reco.on.ca/agents-and-brokerages/becoming-a-real-estate-agent" }, { label: "Humber Real Estate", url: "https://humber.ca/realestate" }],
  }),
  skill({
    id: "ai-at-work", title: "Use AI tools well at any job", photo: PH.laptop, tags: ["ai", "productivity", "tech"], pay: "Boosts any role", time: "2–4 weeks", cost: "Free", tier: 0,
    summary: "Knowing how to use AI assistants to write, research, analyse and automate, and how to check their work, is now a skill employers ask about.",
    learn: ["Writing clear instructions with context and examples", "Fact-checking and spotting confident mistakes", "Summarising, drafting and editing", "Analysing spreadsheets with AI help", "Privacy: never paste confidential data into tools your employer hasn't approved"],
    plan: ["Pick one task you do weekly and try doing it with an AI assistant", "Take a free AI course", "Build a small prompt library for your job", "Share one time-saving workflow with your team"],
    prove: ["A before/after example: time saved, quality improved", "A short course certificate"],
    links: [{ label: "Google AI Essentials", url: "https://grow.google/ai-essentials/" }],
  }),
];

// ---------- Certifications ----------
type Cert = { id: string; title: string; summary: string; photo: string; tags: string[]; cost: string; time: string; good: string; tier: 0 | 1 | 2 | 3; how: string[]; link: { label: string; url: string } };
const cert = (c: Cert): Guide => ({
  id: `gd_cert-${c.id}`, kind: "cert", category: "learning", title: c.title, summary: c.summary, photos: [c.photo],
  tags: ["certification", ...c.tags], costTier: c.tier, costText: c.cost, timeText: c.time, energy: "low", social: "solo",
  facts: [["Cost", c.cost], ["Time", c.time], ["Good for", c.good]],
  sections: [{ heading: "How to get it", items: c.how, ordered: true }],
  links: [c.link], steps: c.how.slice(0, 3),
});

const CERTS: Guide[] = [
  cert({ id: "smart-serve", title: "Smart Serve (serve alcohol in Ontario)", photo: PH.bar, tags: ["hospitality", "bartending", "quick-win"], cost: "~$40", time: "3–4 hours online", good: "Bartending, serving, events", tier: 1,
    summary: "Required to serve alcohol in Ontario. A fast, cheap way to qualify for better-paying restaurant, bar and event jobs.",
    how: ["Sign up on the Smart Serve website", "Do the online training", "Pass the exam", "Add it to your resume right away"], link: { label: "Smart Serve Ontario", url: "https://www.smartserve.ca" } }),
  cert({ id: "food-handler", title: "Food Handler certificate", photo: PH.coffee, tags: ["hospitality", "food", "quick-win"], cost: "Low cost", time: "1 day", good: "Cafés, restaurants, food trucks", tier: 1,
    summary: "Ontario food premises need a certified food handler on every shift. Having it makes you easier to hire and promote.",
    how: ["See the Middlesex-London Health Unit's program", "Take the course (in person or online)", "Pass the exam", "Keep the certificate with your resume"], link: { label: "MLHU Food Handler Certification", url: "https://www.healthunit.com/businesses/food-businesses/food-handler-certification/" } }),
  cert({ id: "first-aid", title: "Standard First Aid & CPR", photo: PH.health, tags: ["safety", "healthcare", "quick-win"], cost: "~$100–150", time: "2 days (or blended online)", good: "Coaching, childcare, gyms, healthcare, trades", tier: 2,
    summary: "A life skill and a resume boost for dozens of jobs. Lasts 3 years.",
    how: ["Find a Red Cross course in London", "Do the online part if it's blended", "Attend the in-person skills session", "Renew every 3 years"], link: { label: "Canadian Red Cross: Standard First Aid & CPR", url: "https://www.redcross.ca/training-and-certification/course-descriptions/first-aid-training/standard-first-aid-cpr" } }),
  cert({ id: "google-career", title: "Google Career Certificates", photo: PH.laptop, tags: ["tech", "data", "marketing", "online"], cost: "Monthly subscription on Coursera", time: "3–6 months part-time", good: "IT support, data analytics, UX design, project management, digital marketing", tier: 1,
    summary: "Online, self-paced certificates designed for people without degrees, in fields with lots of entry-level jobs.",
    how: ["Pick one certificate that matches a job you want", "Study 5–10 hours a week", "Build the portfolio projects included", "Apply with the certificate on LinkedIn"], link: { label: "Google Career Certificates", url: "https://grow.google/certificates/" } }),
  cert({ id: "comptia-a", title: "CompTIA A+", photo: PH.macbook, tags: ["tech", "it"], cost: "~$350 USD per exam (2 exams)", time: "2–4 months", good: "Help desk, IT technician", tier: 3,
    summary: "The classic entry-level IT certification, recognised by employers everywhere.",
    how: ["Study with free videos and practice tests", "Book exam 1 (Core 1), then exam 2 (Core 2)", "Pass both to earn A+", "Apply for help desk roles"], link: { label: "CompTIA A+", url: "https://www.comptia.org/certifications/a" } }),
  cert({ id: "aws-cloud", title: "AWS Certified Cloud Practitioner", photo: PH.laptop, tags: ["tech", "cloud"], cost: "~$100 USD", time: "4–8 weeks", good: "Cloud, IT, tech sales", tier: 2,
    summary: "A beginner cloud certification from Amazon Web Services. A good second cert after IT support basics.",
    how: ["Do AWS's free Skill Builder course", "Take practice exams", "Book the online or in-person exam", "Build one small project on AWS free tier"], link: { label: "AWS Certified Cloud Practitioner", url: "https://aws.amazon.com/certification/certified-cloud-practitioner/" } }),
  cert({ id: "azure-fundamentals", title: "Microsoft Azure Fundamentals (AZ-900)", photo: PH.laptop, tags: ["tech", "cloud"], cost: "~$100–140 CAD", time: "3–6 weeks", good: "IT, cloud, business roles at Microsoft shops", tier: 2,
    summary: "Microsoft's beginner cloud cert. Free learning paths on Microsoft Learn cover everything.",
    how: ["Do the free Microsoft Learn path", "Take the free practice assessment", "Book the exam", "Add the badge to LinkedIn"], link: { label: "Microsoft Azure Fundamentals", url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/" } }),
  cert({ id: "google-ads", title: "Google Ads certification", photo: PH.office, tags: ["marketing", "free"], cost: "Free", time: "1–2 weeks", good: "Marketing jobs, freelancing for local businesses", tier: 0,
    summary: "Free certifications from Google's Skillshop that show you understand search, video and display ads.",
    how: ["Create a Skillshop account", "Do the Google Ads Search course", "Pass the assessment", "Run a tiny real campaign ($20) to learn hands-on"], link: { label: "Google Ads training on Skillshop", url: "https://support.google.com/google-ads/answer/7539883" } }),
  cert({ id: "hubspot-inbound", title: "HubSpot Inbound Marketing", photo: PH.office, tags: ["marketing", "free"], cost: "Free", time: "A weekend", good: "Marketing, content, social media roles", tier: 0,
    summary: "A free, well-known course on attracting customers with content, email and social media.",
    how: ["Sign up for HubSpot Academy", "Watch the lessons", "Pass the exam", "Post your certificate on LinkedIn"], link: { label: "HubSpot Academy", url: "https://academy.hubspot.com" } }),
  cert({ id: "capm", title: "PMI CAPM (project management)", photo: PH.papers, tags: ["business", "project-management"], cost: "~$225–300 USD", time: "2–3 months", good: "Coordinator and junior project manager roles", tier: 3,
    summary: "The entry-level project management certification from PMI, the people behind the PMP.",
    how: ["Complete 23 hours of project management education", "Apply on PMI's site", "Study the exam content outline", "Book and pass the exam"], link: { label: "PMI CAPM", url: "https://www.pmi.org/certifications/certified-associate-capm" } }),
  cert({ id: "csc", title: "Canadian Securities Course (CSC)", photo: PH.numbers, tags: ["finance", "banking", "investing"], cost: "~$1,000+", time: "3–6 months", good: "Banking, financial advising, investment firms", tier: 3,
    summary: "The standard entry course for working in Canadian investment and banking roles. Also a great way to understand markets for yourself.",
    how: ["Enrol through the Canadian Securities Institute", "Study the two volumes", "Pass exam 1 and exam 2", "Apply to bank and investment roles"], link: { label: "Canadian Securities Institute", url: "https://www.csi.ca/en/explore" } }),
  cert({ id: "canfitpro-pts", title: "canfitpro Personal Training Specialist", photo: PH.gym, tags: ["fitness", "coaching", "gym"], cost: "~$500–800", time: "1–3 months", good: "Personal trainer jobs, starting a coaching side business", tier: 3,
    summary: "A widely recognised Canadian personal training certification. Pairs perfectly with a love of the gym.",
    how: ["Get First Aid & CPR (required)", "Register for the canfitpro PTS course", "Study and pass the theory and practical exams", "Start training clients at a gym or on your own"], link: { label: "canfitpro: get certified as a personal trainer", url: "https://www.canfitpro.com/personal-training-specialist/" } }),
];

// ---------- Side businesses ----------
type Biz = { id: string; title: string; summary: string; photo: string; tags: string[]; startup: string; earn: string; time: string; tier: 0 | 1 | 2 | 3; need: string[]; start: string[]; first: string[]; grow: string[]; social?: "solo" | "social" | "either" };
const biz = (b: Biz): Guide => ({
  id: `gd_biz-${b.id}`, kind: "business", category: "career", title: b.title, summary: b.summary, photos: [b.photo],
  tags: ["side-business", "entrepreneur", ...b.tags], costTier: b.tier, costText: `Startup: ${b.startup}`, timeText: b.time, energy: "medium", social: b.social ?? "either",
  facts: [["Startup cost", b.startup], ["What people charge", b.earn], ["Time", b.time]],
  sections: [
    { heading: "What you need", items: b.need },
    { heading: "How to start, step by step", items: b.start, ordered: true },
    { heading: "Getting your first customers", items: b.first },
    { heading: "How to grow it", items: b.grow },
    ADMIN,
  ],
  links: ADMIN_LINKS, steps: b.start.slice(0, 3),
});

const BUSINESSES: Guide[] = [
  biz({ id: "lawn-snow", title: "Lawn care + snow removal", photo: PH.lawn, tags: ["outdoor", "seasonal", "local"], startup: "$500–2,000", earn: "$35–60 per lawn cut; $40–80 per driveway clear or seasonal contracts", time: "Weekends + evenings", tier: 2,
    summary: "Two seasons, one customer list. Recurring weekly lawns in summer and snow contracts in winter make steady income in London's suburbs.",
    need: ["Mower, trimmer, blower (used is fine)", "Snow shovels or a used snowblower", "A way to move equipment (car + trailer, or work in your own neighbourhood)", "Liability insurance"],
    start: ["Pick 2–3 neighbourhoods close together", "Set simple prices (per lawn size) and seasonal snow packages", "Make door hangers and a Facebook/Kijiji post", "Book customers on a fixed weekly route", "Ask every customer for a review and a referral"],
    first: ["Door-knock on Saturday mornings when people are outside", "Offer the first cut at a discount", "Post before-and-after photos in neighbourhood groups"],
    grow: ["Upsell: aeration, leaf cleanup, gutter cleaning", "Sell seasonal snow contracts in October", "Hire a friend when you hit 30 customers"] }),
  biz({ id: "detailing", title: "Mobile car detailing", photo: PH.detailing, tags: ["cars", "local", "hands-on"], startup: "$400–1,500", earn: "$100–250 per full detail", time: "Weekends", tier: 2,
    summary: "Go to customers' driveways and make their cars look new. Low startup, great before-and-after content, and repeat customers.",
    need: ["Shop vac, buckets, quality soap, microfibre towels", "Interior cleaner, brushes, glass cleaner", "A polisher once you're good", "Water and power access (or a portable tank)"],
    start: ["Practise on your own and friends' cars, film before and after", "Make 3 packages: interior, exterior, full", "Create an Instagram and a Google Business Profile", "Book on weekends, show up exactly on time", "Hand every customer a card asking for a review"],
    first: ["Post transformations in local Facebook groups", "Offer a friends-and-family launch price", "Partner with a used car dealer for prep work"],
    grow: ["Add ceramic coating once trained", "Sell monthly maintenance plans", "Target fleets: real estate agents, contractors"] }),
  biz({ id: "reselling", title: "Thrift flipping and reselling", photo: PH.thrift, tags: ["fashion", "online", "flexible"], startup: "$50–300", earn: "Often 2–5x what you paid on good finds", time: "Flexible", tier: 1, social: "solo",
    summary: "Buy underpriced clothing, sneakers, vintage and electronics at thrift stores, garage sales and Marketplace, then resell online.",
    need: ["Starting cash ($100 is enough)", "A phone for photos with good light", "Accounts on Marketplace, Poshmark, eBay or Depop", "Storage space and shipping supplies"],
    start: ["Pick a niche you know (vintage sportswear, sneakers, Lego, video games)", "Learn prices by searching 'sold' listings", "Hit thrift stores and garage sales weekly", "Photograph on a clean background and write honest descriptions", "Reinvest profits into more inventory"],
    first: ["List 20 items before judging results", "Price competitively for fast first sales and reviews"],
    grow: ["Track profit per item in a spreadsheet", "Buy bulk lots", "Do pop-ups at local markets"] }),
  biz({ id: "photography", title: "Photography: grads, events, small businesses", photo: PH.camera, tags: ["creative", "photography"], startup: "$600–2,000 (used camera + lens)", earn: "$150–400 per session; more for events", time: "Evenings + weekends", tier: 3,
    summary: "Grad photos, couples, product shots and events. A creative side business with a huge local market of students and businesses.",
    need: ["A used camera with a 50mm lens", "Editing software (Lightroom)", "A portfolio site or Instagram", "A simple contract and invoice template"],
    start: ["Do 10 free or cheap shoots to build a portfolio", "Pick a lane: grads, couples, products or events", "Post your best 12 photos on Instagram and a simple website", "Set packages (time + number of edited photos)", "Deliver fast: within a week wins referrals"],
    first: ["Offer grad shoots around Western and Fanshawe in spring", "Shoot for local restaurants and trade photos for a feature", "Ask happy clients to tag you"],
    grow: ["Raise prices every 10 clients", "Add video reels for businesses", "Second-shoot weddings to learn from pros"] }),
  biz({ id: "social-media-manager", title: "Social media manager for local businesses", photo: PH.socialMedia, tags: ["marketing", "online", "creative"], startup: "$0–200", earn: "$300–1,000 per client per month", time: "5–10 h per client per month", tier: 0, social: "solo",
    summary: "Many London restaurants, salons and trades are too busy to post. Plan, shoot and post for them on a monthly retainer.",
    need: ["A phone with a good camera", "Canva (free) and CapCut for video", "A scheduling tool (Meta Business Suite is free)", "A simple monthly report template"],
    start: ["Get the free Google Ads and HubSpot certifications", "Run one account well for free for a month and track results", "Package it: 12 posts + 4 reels + monthly report", "Pitch 10 local businesses in person with sample content", "Sign a simple monthly agreement"],
    first: ["Walk into businesses whose Instagram is dormant and offer a free first week", "Ask your first client for a testimonial and referral"],
    grow: ["Add paid ads management", "Specialise (restaurants or gyms) to charge more", "Bring on a friend as a videographer"] }),
  biz({ id: "tutoring", title: "Tutoring", photo: PH.tutoring, tags: ["teaching", "students", "online"], startup: "$0", earn: "$25–60 per hour", time: "Evenings", tier: 0,
    summary: "If you were good at math, science, French or a university course, high school and university students will pay for help.",
    need: ["Strong knowledge of 1–2 subjects", "A quiet space or video call setup", "A way to take payment (e-transfer)"],
    start: ["Choose subjects and grades you're confident in", "Set a rate and a free 15-minute first call", "Post on Facebook parent groups, Kijiji and campus boards", "Make a simple session plan for each student", "Send parents a short progress note after sessions"],
    first: ["Offer a free first session", "Ask teachers or friends with younger siblings for referrals"],
    grow: ["Run small group sessions before exams", "Raise rates when your schedule is full"] }),
  biz({ id: "pressure-washing", title: "Pressure washing + window cleaning", photo: PH.pressureWash, tags: ["outdoor", "seasonal", "local"], startup: "$400–1,500", earn: "$150–400 per driveway or house wash", time: "Weekends, spring to fall", tier: 2,
    summary: "Driveways, decks, siding and windows. Before-and-after videos sell themselves and the work is fast and satisfying.",
    need: ["A gas or electric pressure washer and surface cleaner", "Squeegees, extension poles, soap", "Liability insurance", "A ladder and safety training"],
    start: ["Learn safe pressures for each surface (wood and siding damage easily)", "Practise on your own driveway and film it", "Set prices by square footage", "Door-hang one neighbourhood at a time", "Post every job as a short video"],
    first: ["Offer a deal for 3 neighbours booking the same day", "Partner with realtors for pre-listing cleanups"],
    grow: ["Add gutter cleaning and window cleaning", "Sell yearly spring packages"] }),
  biz({ id: "junk-removal", title: "Junk removal + small moves", photo: PH.junk, tags: ["local", "hands-on", "student-moves"], startup: "$0–1,000 (truck or trailer access)", earn: "$100–400 per load", time: "Flexible", tier: 1,
    summary: "Student move-out season in London is huge. Haul furniture, clean out garages and do small moves with a truck or trailer.",
    need: ["A pickup or trailer", "Dollies, straps, gloves", "A friend for heavy lifting", "Know the City of London's EnviroDepot and landfill rules"],
    start: ["Check disposal fees so your prices cover them", "Price by load size", "Post on Kijiji, Marketplace and campus groups", "Schedule pickups in clusters", "Donate usable items to charity stores"],
    first: ["Target April–May and late August student moves near Western and Fanshawe", "Ask landlords and property managers for repeat work"],
    grow: ["Add a second truck in peak season", "Partner with real estate agents for estate cleanouts"] }),
  biz({ id: "personal-training", title: "Personal training + online coaching", photo: PH.gym, tags: ["fitness", "coaching", "gym"], startup: "$600–1,000 (certification)", earn: "$40–80 per session; $100–250/month online", time: "Flexible", tier: 3,
    summary: "Turn your gym knowledge into income: coach people in person or online with programs and weekly check-ins.",
    need: ["A certification (e.g. canfitpro PTS) and First Aid/CPR", "Insurance", "A gym that allows independent trainers, or outdoor space", "A simple app or spreadsheet for programs"],
    start: ["Get certified", "Train 3 friends free for 6 weeks and record their results", "Create 2 packages (in-person and online)", "Post useful tips, not just physique pics", "Do free consults and ask for referrals"],
    first: ["Run a free 4-week beginner group in a park", "Partner with a local gym for new members"],
    grow: ["Specialise (beginners, athletes, strength)", "Small group training for higher hourly rates"] }),
  biz({ id: "print-on-demand", title: "Custom merch + print-on-demand store", photo: PH.printShop, tags: ["creative", "online", "design"], startup: "$0–100", earn: "Profit is often $5–15 per item", time: "Flexible", tier: 0, social: "solo",
    summary: "Design shirts, hoodies, stickers or posters and sell online without holding inventory. Local designs (London, Western, Forest City) do well.",
    need: ["Design skills (Canva works)", "A print-on-demand partner and an Etsy or Shopify store", "Photos or mock-ups"],
    start: ["Pick a niche with a community (a sport, a hobby, a city)", "Make 10 designs and get feedback", "Set up the store with mock-up photos", "Order samples to check quality", "Promote in niche communities"],
    first: ["Sell to friends, clubs and teams first", "Do a limited drop with a deadline"],
    grow: ["Do custom orders for teams and events", "Move best sellers to bulk printing for better margins"] }),
  biz({ id: "web-design", title: "Websites for small businesses", photo: PH.macbook, tags: ["tech", "design", "online"], startup: "$0–200", earn: "$500–3,000 per site + monthly care plans", time: "Flexible", tier: 0, social: "solo",
    summary: "Many local businesses still have no website or an old one. Build clean sites with Squarespace, Wix, Shopify or code.",
    need: ["A builder you know well", "A portfolio of 3 sites (can be practice)", "A simple contract and deposit"],
    start: ["Build 3 sample sites for imaginary or friends' businesses", "Make a one-page offer: price, what's included, timeline", "Find businesses with no site on Google Maps", "Take a 50% deposit before starting", "Offer a monthly care plan for updates"],
    first: ["Build one site free for a well-known local business in exchange for a testimonial"],
    grow: ["Add Google Business Profile setup and SEO", "Specialise in one industry"] }),
  biz({ id: "pet-care", title: "Dog walking + pet sitting", photo: PH.dogWalk, tags: ["animals", "local", "flexible"], startup: "$0–100", earn: "$20–30 per walk; $40–70 per night sitting", time: "Flexible", tier: 0,
    summary: "If you love animals, it's one of the easiest businesses to start. Reliability is everything.",
    need: ["Leashes, bags, treats", "A pet first aid course (optional but great)", "References"],
    start: ["Walk friends' and family's dogs first", "Set rates for walks, drop-ins and overnight", "Join an app (like Rover) or post locally", "Send owners a photo and update every visit", "Ask for reviews"],
    first: ["Post in neighbourhood groups with your references", "Offer a free meet-and-greet"],
    grow: ["Group walks for more per hour", "Holiday pet-sitting packages booked months ahead"] }),
];

export const CAREER_GUIDES: Guide[] = [...SKILLS, ...CERTS, ...BUSINESSES];
