// Careers, routes and credentials for the career explorer (Ontario focus, London ON pilot).
// Researched Dec 20, 2026 against official sources: Skilled Trades Ontario trade pages, ontario.ca,
// and each regulator (CNO, OCP, CDHO, CPA Ontario, RECO, FSRA, HRPA, PEO, LSO, OCT, College of ECE,
// OCSWSSW, OACP, Office of the Fire Marshal), plus vendor pages (CompTIA, AWS, Microsoft, PMI, Google).
// We don't state wages or fees that change: each career links to Job Bank for current Ontario wages,
// and to the official page for current costs and rules.
import type { Career, Field, Link, Route, Style } from "./types";
import { MORE_CAREERS } from "./more";
import { pathsFor } from "./paths";

export const FIELDS: Field[] = [
  { id: "tech", name: "Tech & digital", emoji: "💻", blurb: "Build, fix, secure and make sense of the software everyone uses.", gradient: "linear-gradient(150deg,#4facfe,#3a47d5)" },
  { id: "trades", name: "Skilled trades", emoji: "🔧", blurb: "Earn while you learn, then work anywhere with a Red Seal.", gradient: "linear-gradient(150deg,#f7971e,#d35400)" },
  { id: "health", name: "Healthcare", emoji: "🩺", blurb: "Hands-on care, real responsibility, jobs in every town.", gradient: "linear-gradient(150deg,#43e97b,#0a8a5f)" },
  { id: "business", name: "Business, money & law", emoji: "📈", blurb: "Numbers, deals, people and rules: the engine room of every company.", gradient: "linear-gradient(150deg,#667eea,#4b2c83)" },
  { id: "public", name: "Public safety", emoji: "🚒", blurb: "Run toward the problem. Physical, team-based, high-trust work.", gradient: "linear-gradient(150deg,#a33a3a,#4d1214)" },
  { id: "education", name: "Education & community", emoji: "🧑‍🏫", blurb: "Help kids, families and neighbours grow and get through hard times.", gradient: "linear-gradient(150deg,#f6d365,#e08e0b)" },
  { id: "creative", name: "Creative & media", emoji: "🎨", blurb: "Make things people see, watch and share, and get paid for taste.", gradient: "linear-gradient(150deg,#f093fb,#c2185b)" },
  { id: "hospitality", name: "Food, beauty & hospitality", emoji: "🍳", blurb: "Craft trades with regulars, a team and room to open your own place.", gradient: "linear-gradient(150deg,#ff9a76,#c0392b)" },
  { id: "transport", name: "Transport & logistics", emoji: "🚚", blurb: "Move the stuff that keeps the country running.", gradient: "linear-gradient(150deg,#89a7b1,#2c3e50)" },
  { id: "engineering", name: "Engineering & science", emoji: "🔬", blurb: "Design and test the things that have to work, every time.", gradient: "linear-gradient(150deg,#30cfd0,#33437a)" },
];

export const STYLES: { id: Style; label: string; emoji: string }[] = [
  { id: "hands", label: "Working with my hands", emoji: "🛠️" },
  { id: "people", label: "Talking with people", emoji: "🗣️" },
  { id: "analytical", label: "Solving puzzles", emoji: "🧩" },
  { id: "creative", label: "Making things look great", emoji: "✨" },
  { id: "helping", label: "Helping someone directly", emoji: "🤝" },
  { id: "active", label: "Moving, not sitting", emoji: "⚡" },
];

export const ROUTES: { id: Route; label: string; short: string; emoji: string; what: string; pros: string; watch: string; links: Link[] }[] = [
  {
    id: "short", label: "Under a year", short: "Short course or certificate", emoji: "⏱️",
    what: "An online certificate, a licence course or a short program, often while you keep your current job.",
    pros: "Fast and cheap to test a direction. Many are self-paced and some are free.",
    watch: "A certificate alone rarely gets you hired. Pair it with a project, a portfolio or a foot-in-the-door job.",
    links: [{ label: "Google Career Certificates", url: "https://grow.google/certificates/" }, { label: "Employment Ontario (free job and training help)", url: "https://www.ontario.ca/page/employment-ontario" }],
  },
  {
    id: "apprenticeship", label: "Earn while you learn", short: "Apprenticeship", emoji: "🧰",
    what: "You're hired by a sponsor (an employer), paid while you work, and go to school in short blocks. About 85–90% of the hours are on the job.",
    pros: "Paid from day one, little or no student debt, and Red Seal trades let you work across Canada.",
    watch: "You need to find a sponsor first, and some trades are compulsory: you must be registered to do the work at all.",
    links: [
      { label: "How to start an apprenticeship (Ontario)", url: "https://www.ontario.ca/page/start-apprenticeship" },
      { label: "Skilled Trades Ontario: every trade", url: "https://www.skilledtradesontario.ca/about-trades/trades-information/" },
      { label: "In high school? OYAP", url: "https://www.ontario.ca/page/ontario-youth-apprenticeship-program" },
    ],
  },
  {
    id: "college", label: "1–3 years", short: "College diploma or certificate", emoji: "🏫",
    what: "A college diploma (2–3 years) or a one-year graduate certificate if you already have a degree or diploma. Most include placements.",
    pros: "Job-ready and hands-on, with placements that often turn into offers. Fanshawe is right here in London.",
    watch: "Competitive health programs fill fast. Check admission requirements a year ahead.",
    links: [
      { label: "Fanshawe College programs", url: "https://www.fanshawec.ca/programs-and-courses" },
      { label: "Search all Ontario college programs", url: "https://www.ontariocolleges.ca/en/programs" },
      { label: "OSAP: grants and loans", url: "https://www.ontario.ca/page/osap-ontario-student-assistance-program" },
    ],
  },
  {
    id: "university", label: "4+ years", short: "University degree, then licensing", emoji: "🎓",
    what: "A bachelor's degree, sometimes followed by a professional program, supervised experience and licensing exams.",
    pros: "Opens regulated professions (nursing, engineering, teaching, law, CPA) with high ceilings.",
    watch: "The longest and most expensive route. Talk to people in the job before you commit.",
    links: [
      { label: "Ontario university programs", url: "https://ouinfo.ca/programs/" },
      { label: "Western University", url: "https://www.uwo.ca" },
      { label: "OSAP: grants and loans", url: "https://www.ontario.ca/page/osap-ontario-student-assistance-program" },
    ],
  },
];

/** The kinds of credentials, explained once so every career page can point back here. */
export const CREDENTIAL_KINDS = [
  { id: "licence", name: "Licences and registration", emoji: "🪪", what: "Required by law for regulated jobs (nurse, engineer, real estate agent, CPA). A provincial body checks your education, exams and conduct.", tip: "Look up the regulator first. Their website is the source of truth for exams, fees and timelines." },
  { id: "trade", name: "Trade certificates and Red Seal", emoji: "🔴", what: "Finish an apprenticeship, pass the exam, and Skilled Trades Ontario issues a Certificate of Qualification. Red Seal trades carry an endorsement recognised across Canada.", tip: "In compulsory trades (electrician, plumber, auto service tech, hairstylist) you must be registered just to do the work." },
  { id: "education", name: "Diplomas, degrees and certificates", emoji: "🎓", what: "What you earn from a college, university or training program. Some jobs require one; for others it simply makes you a stronger applicant.", tip: "Check that the program is the one the regulator or employers recognise (accredited or approved) before you enrol." },
  { id: "industry", name: "Industry certifications", emoji: "🏅", what: "Exams run by companies or associations: CompTIA, AWS, Microsoft, PMI. No law requires them, but employers use them to filter résumés.", tip: "Most expire or need renewing. Study with free official material before paying for an exam." },
  { id: "designation", name: "Professional designations", emoji: "⭐", what: "Letters after your name earned with experience: CPA, CHRL, CFP, PMP, C.E.T. They signal seniority and usually raise pay.", tip: "Plan them as a year-2-to-5 goal, not a starting point." },
  { id: "ticket", name: "Safety tickets", emoji: "🦺", what: "Short, practical, often one day: First Aid and CPR, Working at Heights, WHMIS, Smart Serve, food handler. Cheap, and often the thing that gets you on site this week.", tip: "Some expire (Working at Heights is valid 3 years). Keep the card or PDF handy." },
  { id: "free", name: "Free courses and micro-credentials", emoji: "🆓", what: "freeCodeCamp, Kaggle Learn, HubSpot Academy and Google Skillshop teach real skills for free and some give a certificate.", tip: "Best used to test whether you like the work before spending money." },
] as const;

const jb = (q: string) => `https://www.jobbank.gc.ca/trend-analysis/search-occupations?searchKeyword=${encodeURIComponent(q)}`;
export const jobBankUrl = jb;

const STO = (slug: string, label = "Skilled Trades Ontario: trade details"): Link => ({ label, url: `https://www.skilledtradesontario.ca/trade-information/${slug}/` });
const APPRENTICE: Link = { label: "Start an apprenticeship (Ontario)", url: "https://www.ontario.ca/page/start-apprenticeship" };
const FANSHAWE: Link = { label: "Fanshawe College programs", url: "https://www.fanshawec.ca/programs-and-courses" };
const FANSHAWE_TRADES: Link = { label: "Fanshawe apprenticeship programs", url: "https://www.fanshawec.ca/programs-and-courses/programs-type/apprenticeship" };
const FIRST_AID: Link = { label: "Canadian Red Cross courses", url: "https://www.redcross.ca/training-and-certification" };
const HEIGHTS: Link = { label: "Working at Heights (Ontario)", url: "https://www.ontario.ca/page/training-working-heights" };
const GOOGLE_CERTS: Link = { label: "Google Career Certificates", url: "https://grow.google/certificates/" };
const TECHALLIANCE: Link = { label: "TechAlliance events", url: "https://techalliance.ca" };

const tradeFirstSteps = (trade: string) => [
  { title: "Get your safety tickets", detail: "Working at Heights and WHMIS make you hireable on a site right away.", link: HEIGHTS },
  { title: "Find a sponsor", detail: `Ask ${trade} shops, contractors and unions if they take apprentices. Employment Ontario offices can help you find one.`, link: { label: "Employment Ontario", url: "https://www.ontario.ca/page/employment-ontario" } },
  { title: "Register your apprenticeship", detail: "18+: apply online through the Skilled Trades Ontario Portal. 16–17: paper application signed by a parent and sponsor. You and your sponsor then sign a training agreement.", link: APPRENTICE },
];

const BASE_CAREERS: Career[] = [
  // ───────────────────────────── Tech & digital
  {
    id: "software-developer", field: "tech", title: "Software developer", emoji: "👩‍💻",
    oneLiner: "Write the code behind apps, websites and the systems businesses run on.",
    dayToDay: ["Turn a feature request into working code", "Review teammates' code and fix bugs", "Write tests so things don't break later", "Talk with designers and product people about what to build next"],
    likeItIf: ["You lose track of time on puzzles", "You like seeing something you made actually work", "You're fine sitting and focusing for long stretches"],
    styles: ["analytical", "creative"], route: "college", timeToStart: "1–4 years (self-taught, college or degree)", remoteFriendly: true,
    steps: [
      { title: "Learn the basics free", detail: "HTML, CSS and JavaScript through a structured free curriculum. Aim to finish one full section.", link: { label: "freeCodeCamp", url: "https://www.freecodecamp.org" } },
      { title: "Pick a route", detail: "A college program (look for Computer Programming or Software Engineering Technology), a Computer Science or Software Engineering degree, or a self-taught path with a strong portfolio.", link: FANSHAWE },
      { title: "Build three real projects", detail: "Something you or a friend actually uses beats ten tutorials. Put them on GitHub with a short README.", link: { label: "The Odin Project (free, project-based)", url: "https://www.theodinproject.com" } },
      { title: "Get experience before you graduate", detail: "Co-op terms, hackathons, open-source fixes, or building a site for a local business." },
      { title: "Meet local tech people", detail: "London's tech association runs pitch nights and meetups. One conversation can beat 50 applications.", link: TECHALLIANCE },
    ],
    credentials: [
      { name: "College diploma or CS degree", kind: "education", need: "helpful", what: "Not legally required, but most employers screen for one. A great portfolio can substitute at smaller companies." },
      { name: "AWS Certified Cloud Practitioner (CLF-C02)", kind: "industry", need: "helpful", what: "Entry-level cloud exam, 90 minutes. Shows you understand how apps are hosted.", link: { label: "AWS", url: "https://aws.amazon.com/certification/certified-cloud-practitioner/" } },
      { name: "CS50 certificate", kind: "free", need: "helpful", what: "Harvard's famous intro to computer science, free online.", link: { label: "CS50x", url: "https://cs50.harvard.edu/x/" } },
    ],
    skills: ["JavaScript or Python", "Git and GitHub", "Debugging", "Reading documentation", "Breaking big problems into small ones", "Explaining technical things simply"],
    tryThisWeek: [
      { title: "Do the first hour of CS50 or freeCodeCamp", detail: "If you want to keep going after an hour, that's a real signal.", link: { label: "CS50x", url: "https://cs50.harvard.edu/x/" } },
      { title: "Build a one-page site about yourself", detail: "Publish it free with GitHub Pages and send the link to one friend." },
    ],
    growth: ["Senior developer", "Tech lead or engineering manager", "Specialise: mobile, cloud, AI, games, security", "Start your own product"],
    sideGig: "Build websites or simple tools for local businesses.",
    study: "Computer Programming, Software Engineering, Computer Science",
    jobBank: "software developer", guides: ["gd_skill-web-developer", "gd_cert-aws-cloud", "gd_cert-azure-fundamentals", "gd_biz-web-design", "gd_skill-ai-at-work"],
  },
  {
    id: "it-support", field: "tech", title: "IT support technician", emoji: "🖥️",
    oneLiner: "The person who gets everyone's laptops, accounts and Wi-Fi working again.",
    dayToDay: ["Answer help-desk tickets and calls", "Set up laptops, phones and accounts for new staff", "Fix printers, networks and software problems", "Document fixes so the next person is faster"],
    likeItIf: ["Friends already ask you to fix their tech", "You enjoy quick wins and helping people", "You stay calm when someone's frustrated"],
    styles: ["helping", "analytical", "people"], route: "short", timeToStart: "3–12 months",
    steps: [
      { title: "Learn the fundamentals", detail: "Hardware, operating systems, networking and troubleshooting. Google's IT Support certificate is self-paced and built for beginners.", link: GOOGLE_CERTS },
      { title: "Get CompTIA A+", detail: "Two exams (Core 1 and Core 2). The most recognised entry ticket for help-desk jobs.", link: { label: "CompTIA A+", url: "https://www.comptia.org/certifications/a" } },
      { title: "Build a home lab", detail: "Install Linux on an old laptop, set up a home network, reset a router. Write down what you did; it becomes your interview stories." },
      { title: "Apply for help-desk and service-desk roles", detail: "Hospitals, school boards, the City, universities and managed-service providers all hire tier-1 support." },
    ],
    credentials: [
      { name: "CompTIA A+", kind: "industry", need: "helpful", what: "Two exams covering hardware, networking, operating systems and security basics.", link: { label: "CompTIA A+", url: "https://www.comptia.org/certifications/a" } },
      { name: "Google IT Support Certificate", kind: "industry", need: "helpful", what: "Beginner-friendly online program on Coursera.", link: GOOGLE_CERTS },
      { name: "CompTIA Network+ or Security+", kind: "industry", need: "later", what: "The next step toward networking or cybersecurity roles.", link: { label: "CompTIA Security+", url: "https://www.comptia.org/certifications/security" } },
    ],
    skills: ["Troubleshooting step by step", "Windows, macOS and Linux basics", "Networking basics (IP, DNS, Wi-Fi)", "Patience and clear explanations", "Ticket writing"],
    tryThisWeek: [
      { title: "Fix one tech problem for someone", detail: "A slow laptop, a printer, a family member's phone. Write down each step you took." },
      { title: "Start the Google IT Support course", detail: "Complete the first module and see if it clicks.", link: GOOGLE_CERTS },
    ],
    growth: ["System administrator", "Network administrator", "Cybersecurity analyst", "Cloud engineer"],
    sideGig: "Home tech help: setting up Wi-Fi, smart TVs and new phones for neighbours.",
    study: "Computer Systems Technician, IT Support",
    jobBank: "computer help desk", guides: ["gd_skill-it-support", "gd_cert-comptia-a", "gd_cert-google-career", "gd_cert-azure-fundamentals"],
  },
  {
    id: "cybersecurity-analyst", field: "tech", title: "Cybersecurity analyst", emoji: "🛡️",
    oneLiner: "Spot attacks, close holes and protect people's data.",
    dayToDay: ["Watch security alerts and investigate the suspicious ones", "Patch and harden systems", "Run phishing tests and train staff", "Write up what happened after an incident"],
    likeItIf: ["You like thinking like an attacker", "Detective work appeals to you", "You can stay focused on details"],
    styles: ["analytical"], route: "college", timeToStart: "1–3 years (often after an IT support start)", remoteFriendly: true,
    steps: [
      { title: "Start with IT fundamentals", detail: "Most analysts start in IT support or networking. Networking knowledge matters most." },
      { title: "Practise legally, for free", detail: "Beginner rooms on TryHackMe teach real attack and defence skills in a safe lab.", link: { label: "TryHackMe", url: "https://tryhackme.com" } },
      { title: "Earn Security+", detail: "The standard entry-level security certification.", link: { label: "CompTIA Security+", url: "https://www.comptia.org/certifications/security" } },
      { title: "Study or upskill", detail: "Look for Cyber Security college programs or graduate certificates, or Google's Cybersecurity certificate.", link: FANSHAWE },
    ],
    credentials: [
      { name: "CompTIA Security+", kind: "industry", need: "helpful", what: "Widely required for entry security roles.", link: { label: "CompTIA Security+", url: "https://www.comptia.org/certifications/security" } },
      { name: "Google Cybersecurity Certificate", kind: "industry", need: "helpful", what: "Beginner online program.", link: GOOGLE_CERTS },
    ],
    skills: ["Networking", "Linux command line", "Log analysis", "Scripting (Python)", "Clear incident write-ups"],
    tryThisWeek: [
      { title: "Complete one free TryHackMe room", detail: "Try a beginner path and see if the puzzle feeling hooks you.", link: { label: "TryHackMe", url: "https://tryhackme.com" } },
      { title: "Secure your own accounts", detail: "Set up a password manager and two-factor on your email. You'll learn the basics by doing." },
    ],
    growth: ["Penetration tester", "Incident responder", "Security engineer", "Security manager"],
    study: "Cyber Security, Information Security",
    jobBank: "cybersecurity", guides: ["gd_skill-it-support", "gd_cert-comptia-a", "gd_cert-google-career"],
  },
  {
    id: "data-analyst", field: "tech", title: "Data analyst", emoji: "📊",
    oneLiner: "Turn messy numbers into answers people can act on.",
    dayToDay: ["Pull data with SQL", "Clean spreadsheets and build dashboards", "Answer questions like 'why did sales drop in May?'", "Present findings to non-technical people"],
    likeItIf: ["You like spreadsheets more than you admit", "You ask 'why?' a lot", "You enjoy making a chart that makes something obvious"],
    styles: ["analytical"], route: "short", timeToStart: "6–18 months", remoteFriendly: true,
    steps: [
      { title: "Learn spreadsheets and SQL", detail: "Free, hands-on lessons with real datasets.", link: { label: "Kaggle Learn", url: "https://www.kaggle.com/learn" } },
      { title: "Take a structured certificate", detail: "Google Data Analytics (beginner) or study for Microsoft's Power BI exam (PL-300).", link: GOOGLE_CERTS },
      { title: "Build a portfolio of 2–3 analyses", detail: "Use public data (City of London open data, Statistics Canada) and publish a dashboard with a written takeaway." },
      { title: "Get in through any data-adjacent job", detail: "Operations, finance, marketing or admin roles where you can volunteer to own the reports." },
    ],
    credentials: [
      { name: "Google Data Analytics Certificate", kind: "industry", need: "helpful", what: "Beginner online program.", link: GOOGLE_CERTS },
      { name: "Microsoft Power BI Data Analyst (PL-300)", kind: "industry", need: "helpful", what: "Shows you can build real dashboards. Renew yearly with a free online assessment.", link: { label: "Microsoft Learn", url: "https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/" } },
    ],
    skills: ["Excel or Google Sheets", "SQL", "Power BI or Tableau", "Basic statistics", "Storytelling with charts"],
    tryThisWeek: [
      { title: "Finish Kaggle's Intro to SQL", detail: "A few hours, free, in your browser.", link: { label: "Kaggle Learn", url: "https://www.kaggle.com/learn" } },
      { title: "Analyse something you care about", detail: "Your spending, your workouts or your music history. Make one chart that surprises you." },
    ],
    growth: ["Senior analyst", "Data scientist", "Analytics engineer", "Business intelligence lead"],
    study: "Data Analytics, Business Analytics, Statistics",
    jobBank: "data analyst", guides: ["gd_skill-data-analyst", "gd_cert-google-career", "gd_skill-ai-at-work"],
  },
  {
    id: "ux-designer", field: "tech", title: "UX / product designer", emoji: "🎯",
    oneLiner: "Figure out what people need from an app, then design it so it just makes sense.",
    dayToDay: ["Interview users and watch them use a product", "Sketch flows and build clickable prototypes in Figma", "Test designs and iterate", "Work with developers on the details"],
    likeItIf: ["Bad apps annoy you and you know why", "You care about people and visuals", "You like feedback and iteration"],
    styles: ["creative", "analytical", "people"], route: "short", timeToStart: "6–24 months", remoteFriendly: true,
    steps: [
      { title: "Learn the process", detail: "Google's UX Design certificate covers research, wireframes and prototyping for beginners.", link: GOOGLE_CERTS },
      { title: "Learn Figma", detail: "The free plan is enough to build a full portfolio.", link: { label: "Figma", url: "https://www.figma.com" } },
      { title: "Make three case studies", detail: "Redesign a real local website or app: show the problem, research, sketches, and the final design." },
      { title: "Find feedback and work", detail: "Offer a free redesign to a nonprofit, then ask for a testimonial." },
    ],
    credentials: [{ name: "Google UX Design Certificate", kind: "industry", need: "helpful", what: "Beginner online program with portfolio projects.", link: GOOGLE_CERTS }],
    skills: ["User interviews", "Wireframing", "Figma", "Visual hierarchy", "Presenting your reasoning"],
    tryThisWeek: [
      { title: "Watch someone use an app", detail: "Ask a friend to book something on a website while you silently note every hesitation." },
      { title: "Redesign one screen in Figma", detail: "Pick an annoying screen you use often and fix it." },
    ],
    growth: ["Senior or lead designer", "UX researcher", "Product manager", "Design director"],
    study: "UX Design, Interactive Media Design",
    jobBank: "user experience designer", guides: ["gd_cert-google-career", "gd_biz-web-design"],
  },
  {
    id: "digital-marketer", field: "tech", title: "Digital marketer", emoji: "📣",
    oneLiner: "Get the right people to notice, click and buy, and prove it with numbers.",
    dayToDay: ["Plan social posts and email campaigns", "Run and tweak ads", "Track what worked in analytics", "Write copy and brief designers"],
    likeItIf: ["You notice why some posts go viral", "You like mixing creativity with numbers", "You're comfortable testing and being wrong"],
    styles: ["creative", "analytical", "people"], route: "short", timeToStart: "3–12 months", remoteFriendly: true,
    steps: [
      { title: "Learn the channels free", detail: "HubSpot Academy (inbound, email, content) and Google Skillshop (Google Ads, Analytics) are free with certificates.", link: { label: "HubSpot Academy", url: "https://academy.hubspot.com" } },
      { title: "Run a real campaign", detail: "Grow an account for a club, a friend's business or yourself. Track the numbers before and after." },
      { title: "Get a structured credential", detail: "Google Digital Marketing & E-commerce certificate, or a college Marketing program.", link: GOOGLE_CERTS },
      { title: "Apply for coordinator roles", detail: "Marketing coordinator and social media coordinator roles are common first jobs." },
    ],
    credentials: [
      { name: "Google Ads certifications", kind: "free", need: "helpful", what: "Free exams on Google Skillshop.", link: { label: "Google Skillshop", url: "https://skillshop.withgoogle.com" } },
      { name: "HubSpot Inbound Marketing", kind: "free", need: "helpful", what: "Free course and certificate.", link: { label: "HubSpot Academy", url: "https://academy.hubspot.com" } },
      { name: "Google Digital Marketing & E-commerce", kind: "industry", need: "helpful", what: "Beginner online program.", link: GOOGLE_CERTS },
    ],
    skills: ["Copywriting", "Social media", "Google Analytics", "Paid ads", "Basic design (Canva)", "A/B testing"],
    tryThisWeek: [
      { title: "Earn one free HubSpot certificate", detail: "Most take an afternoon.", link: { label: "HubSpot Academy", url: "https://academy.hubspot.com" } },
      { title: "Audit a local business's Instagram", detail: "Write three specific improvements. That's a pitch you could send." },
    ],
    growth: ["Marketing manager", "Growth or performance marketer", "Brand strategist", "Run your own agency"],
    sideGig: "Social media management for local shops and restaurants.",
    study: "Marketing, Digital Marketing",
    jobBank: "marketing coordinator", guides: ["gd_skill-digital-marketing", "gd_cert-google-ads", "gd_cert-hubspot-inbound", "gd_biz-social-media-manager"],
  },

  // ───────────────────────────── Skilled trades
  {
    id: "electrician", field: "trades", title: "Electrician", emoji: "⚡",
    oneLiner: "Wire homes, businesses and new builds safely. A compulsory Red Seal trade.",
    dayToDay: ["Read blueprints and plan wiring runs", "Install panels, outlets, lighting and EV chargers", "Troubleshoot faults with meters", "Follow the Electrical Safety Code"],
    likeItIf: ["You like logic and working with your hands", "You want a licence that travels across Canada", "You don't mind ladders, crawlspaces or weather"],
    styles: ["hands", "analytical", "active"], route: "apprenticeship", timeToStart: "Start earning now; about 5 years to licence",
    regulated: { label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" },
    steps: [
      ...tradeFirstSteps("electrical"),
      { title: "Complete 9,000 hours", detail: "Electrician – Construction and Maintenance (309A): 8,160 hours on the job plus 840 in school, about five years.", link: STO("electrician-construction-and-maintenance") },
      { title: "Pass the certifying exam", detail: "You receive a Certificate of Qualification, with a Red Seal endorsement as Construction Electrician.", link: STO("electrician-construction-and-maintenance") },
    ],
    credentials: [
      { name: "Certificate of Qualification 309A", kind: "trade", need: "required", what: "Compulsory trade: you must be a registered apprentice or certified to do the work.", link: STO("electrician-construction-and-maintenance") },
      { name: "Working at Heights", kind: "ticket", need: "required", what: "Required on construction sites when you use fall protection. Valid 3 years.", link: HEIGHTS },
      { name: "Pre-apprenticeship or Electrical Techniques diploma", kind: "education", need: "helpful", what: "Optional college programs that make you more attractive to sponsors.", link: FANSHAWE_TRADES },
    ],
    skills: ["Math and measurement", "Blueprint reading", "Electrical theory", "Safety habits", "Problem-solving under time pressure"],
    tryThisWeek: [
      { title: "Book a Working at Heights course", detail: "Find an approved provider in London through the ministry's list.", link: HEIGHTS },
      { title: "Call two electrical contractors", detail: "Ask: 'Do you take first-year apprentices, and what do you look for?'" },
    ],
    growth: ["Master electrician / electrical contractor", "Industrial or solar specialisations", "Estimator or project manager", "Start your own company"],
    jobBank: "electrician", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },
  {
    id: "plumber", field: "trades", title: "Plumber", emoji: "🚰",
    oneLiner: "Install and fix the water, drain and gas systems every building needs.",
    dayToDay: ["Rough-in plumbing on new builds", "Fix leaks, drains and water heaters", "Read plans and cut, fit and solder pipe", "Explain the fix and price to homeowners"],
    likeItIf: ["You like visible, satisfying fixes", "You're OK with mess", "You might want your own business someday"],
    styles: ["hands", "active", "helping"], route: "apprenticeship", timeToStart: "Start earning now; about 5 years to licence",
    regulated: { label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" },
    steps: [
      ...tradeFirstSteps("plumbing"),
      { title: "Complete 9,000 hours", detail: "Plumber (306A): 8,280 hours on the job plus 720 in school, about five years.", link: STO("plumber") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification with Red Seal endorsement.", link: STO("plumber") },
    ],
    credentials: [
      { name: "Certificate of Qualification 306A", kind: "trade", need: "required", what: "Compulsory trade with Red Seal.", link: STO("plumber") },
      { name: "Working at Heights", kind: "ticket", need: "required", what: "For construction sites using fall protection.", link: HEIGHTS },
    ],
    skills: ["Spatial thinking", "Measuring and cutting", "Building code basics", "Customer communication", "Physical stamina"],
    tryThisWeek: [
      { title: "Fix one thing at home", detail: "Replace a toilet flapper or a faucet aerator with a how-to video." },
      { title: "Ask a plumbing company to shadow for a day", detail: "Many owners started as apprentices and will say yes." },
    ],
    growth: ["Gas fitter", "Plumbing contractor", "Inspector", "Start your own company"],
    jobBank: "plumber", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },
  {
    id: "hvac-technician", field: "trades", title: "HVAC / refrigeration technician", emoji: "❄️",
    oneLiner: "Keep homes warm, stores cold and buildings breathing. Heat pumps are booming.",
    dayToDay: ["Install furnaces, AC and heat pumps", "Service commercial refrigeration", "Diagnose electrical and airflow problems", "Handle refrigerants safely"],
    likeItIf: ["You like mechanical and electrical puzzles", "You want variety: different site every day", "Climate tech interests you"],
    styles: ["hands", "analytical", "active"], route: "apprenticeship", timeToStart: "Start earning now; about 5 years to licence",
    regulated: { label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" },
    steps: [
      ...tradeFirstSteps("HVAC"),
      { title: "Complete 9,000 hours", detail: "Refrigeration and Air Conditioning Systems Mechanic (313A): 8,280 hours on the job plus 720 in school. A Residential Air Conditioning Systems Mechanic trade (313D) also exists.", link: STO("refrigeration-and-air-conditioning-systems-mechanic") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification with Red Seal endorsement.", link: STO("refrigeration-and-air-conditioning-systems-mechanic") },
    ],
    credentials: [
      { name: "Certificate of Qualification 313A", kind: "trade", need: "required", what: "Compulsory trade with Red Seal.", link: STO("refrigeration-and-air-conditioning-systems-mechanic") },
      { name: "Gas technician licence", kind: "licence", need: "later", what: "Needed to work on gas furnaces. Issued through Ontario's Technical Standards and Safety Authority (TSSA).", link: { label: "TSSA", url: "https://www.tssa.org" } },
    ],
    skills: ["Electrical basics", "Mechanical systems", "Diagnostics", "Customer service", "Driving between jobs"],
    tryThisWeek: [
      { title: "Change your furnace filter and read the unit's label", detail: "Look up what each spec means. Curious? Good sign." },
      { title: "Call two HVAC companies", detail: "Ask if they hire helpers or first-year apprentices." },
    ],
    growth: ["Commercial refrigeration specialist", "Heat-pump and building-energy specialist", "Service manager", "Own an HVAC company"],
    jobBank: "refrigeration and air conditioning mechanic", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },
  {
    id: "carpenter", field: "trades", title: "Carpenter", emoji: "🪚",
    oneLiner: "Frame houses, build forms, hang doors and finish interiors.",
    dayToDay: ["Read drawings and lay out the work", "Frame walls, floors and roofs", "Build concrete forms or finish trim", "Work with a crew on a site"],
    likeItIf: ["You like seeing what you built at the end of the day", "You enjoy physical work outdoors", "Precision and craft matter to you"],
    styles: ["hands", "active", "creative"], route: "apprenticeship", timeToStart: "Start earning now; about 4 years to certificate",
    steps: [
      ...tradeFirstSteps("carpentry"),
      { title: "Complete 7,200 hours", detail: "General Carpenter (403A): 6,480 hours on the job plus 720 in school, about four years. It's non-compulsory, so you can work without a certificate, but certification pays.", link: STO("general-carpenter") },
      { title: "Pass the Red Seal exam", detail: "Certificate of Qualification with Red Seal (Carpenter).", link: STO("general-carpenter") },
    ],
    credentials: [
      { name: "Certificate of Qualification 403A", kind: "trade", need: "helpful", what: "Non-compulsory but Red Seal; boosts pay and mobility.", link: STO("general-carpenter") },
      { name: "Working at Heights", kind: "ticket", need: "required", what: "For construction sites using fall protection.", link: HEIGHTS },
    ],
    skills: ["Measuring and layout", "Power tools", "Reading plans", "Teamwork", "Stamina"],
    tryThisWeek: [
      { title: "Build something small", detail: "A shelf or planter box. Note what you enjoyed: planning, cutting or finishing." },
      { title: "Volunteer a day with Habitat for Humanity", detail: "Real building experience and references." },
    ],
    growth: ["Site supervisor", "Finish carpenter or cabinetmaker", "Estimator", "General contractor"],
    sideGig: "Small renovations, decks and custom furniture.",
    jobBank: "carpenter", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },
  {
    id: "auto-service-tech", field: "trades", title: "Automotive service technician", emoji: "🚗",
    oneLiner: "Diagnose and fix cars, from brakes to EV battery systems.",
    dayToDay: ["Run diagnostic scans", "Repair brakes, suspension and engines", "Service hybrids and EVs", "Explain repairs to service advisors"],
    likeItIf: ["You already tinker with cars", "You like hands-on troubleshooting", "You want a trade that's evolving with EVs"],
    styles: ["hands", "analytical"], route: "apprenticeship", timeToStart: "Start earning now; about 4 years to licence",
    regulated: { label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" },
    steps: [
      { title: "Find a sponsor", detail: "Dealerships and independent shops hire apprentices. A lube-tech or tire-tech job is a common foot in the door." },
      { title: "Register your apprenticeship", detail: "Apply through the Skilled Trades Ontario Portal (18+) and sign a training agreement.", link: APPRENTICE },
      { title: "Complete 7,220 hours", detail: "Automotive Service Technician (310S): 6,500 on the job plus 720 in school.", link: STO("automotive-service-technician") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification with Red Seal.", link: STO("automotive-service-technician") },
    ],
    credentials: [{ name: "Certificate of Qualification 310S", kind: "trade", need: "required", what: "Compulsory trade with Red Seal.", link: STO("automotive-service-technician") }],
    skills: ["Diagnostics", "Electrical systems", "Mechanical repair", "Using scan tools", "Reading service manuals"],
    tryThisWeek: [
      { title: "Do a basic service on your own car", detail: "Check fluids, tire pressure and pads with a how-to video." },
      { title: "Ask a local shop about tire-season work", detail: "Spring and fall tire swaps are a classic way in." },
    ],
    growth: ["Master or EV specialist", "Service manager", "Shop owner", "Truck and coach technician (310T)"],
    jobBank: "automotive service technician", guides: ["gd_skill-skilled-trades", "gd_biz-detailing"],
  },
  {
    id: "welder", field: "trades", title: "Welder", emoji: "🔥",
    oneLiner: "Join metal for buildings, pipelines, manufacturing and art.",
    dayToDay: ["Read welding drawings", "Weld with MIG, TIG and stick processes", "Fit and prepare parts", "Inspect welds for quality"],
    likeItIf: ["You want a hands-on craft with visible quality", "Focus and steady hands come naturally", "Manufacturing appeals to you"],
    styles: ["hands", "creative"], route: "apprenticeship", timeToStart: "Months to first job; about 3 years to certificate",
    steps: [
      { title: "Try a welding course", detail: "College programs teach the processes and safety; many employers hire straight from them.", link: FANSHAWE_TRADES },
      { title: "Find a sponsor and register", detail: "Fabrication shops and manufacturers sponsor apprentices.", link: APPRENTICE },
      { title: "Complete 6,000 hours", detail: "Welder (456A): 5,280 on the job plus 720 in school, about three years. Non-compulsory but Red Seal.", link: STO("welder") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification with Red Seal.", link: STO("welder") },
    ],
    credentials: [
      { name: "Certificate of Qualification 456A", kind: "trade", need: "helpful", what: "Non-compulsory Red Seal trade.", link: STO("welder") },
      { name: "CWB welding tickets", kind: "industry", need: "helpful", what: "Many employers require Canadian Welding Bureau tests for specific positions and processes.", link: { label: "CWB Group", url: "https://www.cwbgroup.org" } },
    ],
    skills: ["Hand-eye coordination", "Blueprint reading", "Metal fabrication", "Safety", "Patience"],
    tryThisWeek: [
      { title: "Watch a fabrication shop at work", detail: "Ask to visit; most shops are proud of their work." },
      { title: "Look for a weekend intro welding class", detail: "Continuing-education intro classes let you try before committing." },
    ],
    growth: ["Welding inspector", "Pipeline or pressure welder", "Fabrication supervisor", "Metal art and custom fab business"],
    jobBank: "welder", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },
  {
    id: "millwright", field: "trades", title: "Industrial mechanic (millwright)", emoji: "⚙️",
    oneLiner: "Install and repair the machines that run factories. London has a lot of them.",
    dayToDay: ["Maintain production equipment", "Align and rebuild pumps, gearboxes and conveyors", "Read schematics", "Respond fast when a line goes down"],
    likeItIf: ["You love how machines work", "You like being the person who saves the day", "You want strong manufacturing-sector pay"],
    styles: ["hands", "analytical"], route: "apprenticeship", timeToStart: "Start earning now; about 4 years to certificate",
    steps: [
      { title: "Get a foot in the door", detail: "Production or maintenance helper jobs at local manufacturers often lead to sponsorship." },
      { title: "Register your apprenticeship", detail: "Sign a training agreement with your sponsor.", link: APPRENTICE },
      { title: "Complete 8,000 hours", detail: "Industrial Mechanic Millwright (433A): 7,280 on the job plus 720 in school. Non-compulsory but Red Seal.", link: STO("industrial-mechanic-millwright") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification with Red Seal.", link: STO("industrial-mechanic-millwright") },
    ],
    credentials: [{ name: "Certificate of Qualification 433A", kind: "trade", need: "helpful", what: "Non-compulsory Red Seal trade.", link: STO("industrial-mechanic-millwright") }],
    skills: ["Mechanical aptitude", "Precision measurement", "Hydraulics and pneumatics", "Troubleshooting", "Safety lockout"],
    tryThisWeek: [
      { title: "Take something apart", detail: "An old lawnmower or bike gear system. Put it back together." },
      { title: "Look up London manufacturers hiring maintenance helpers", detail: "Search Job Bank for 'maintenance' in London." },
    ],
    growth: ["Maintenance planner", "Automation and robotics", "Maintenance manager"],
    jobBank: "millwright", guides: ["gd_skill-skilled-trades", "gd_cert-first-aid"],
  },

  // ───────────────────────────── Healthcare
  {
    id: "registered-nurse", field: "health", title: "Registered nurse (RN)", emoji: "👩‍⚕️",
    oneLiner: "Assess, treat and advocate for patients. Hundreds of specialties.",
    dayToDay: ["Assess patients and plan their care", "Give medications and treatments", "Coordinate with doctors and the care team", "Teach patients and families"],
    likeItIf: ["You want to help people at their most vulnerable", "You can stay calm and organised under pressure", "Science interests you"],
    styles: ["helping", "people", "active"], route: "university", timeToStart: "4 years (BScN) plus exam",
    regulated: { label: "College of Nurses of Ontario", url: "https://cno.org/become-a-nurse/registration-requirements" },
    steps: [
      { title: "Get the high school prerequisites", detail: "Typically Grade 12 English, biology, chemistry and math. Check each school." },
      { title: "Complete a nursing degree (BScN)", detail: "Western and Fanshawe run a collaborative BScN program in London.", link: { label: "Western Nursing", url: "https://www.uwo.ca/fhs/nursing/" } },
      { title: "Pass the NCLEX-RN", detail: "The registration exam for RNs in Ontario.", link: { label: "CNO: registration exam", url: "https://cno.org/become-a-nurse/registration-requirements/registration-examination" } },
      { title: "Register with the CNO", detail: "You must be registered to use the title or practise.", link: { label: "CNO requirements", url: "https://cno.org/become-a-nurse/registration-requirements" } },
    ],
    credentials: [
      { name: "CNO registration (RN)", kind: "licence", need: "required", what: "Legally required to practise.", link: { label: "CNO", url: "https://cno.org/become-a-nurse/registration-requirements" } },
      { name: "BLS / CPR", kind: "ticket", need: "required", what: "Nursing programs and employers require current CPR.", link: FIRST_AID },
      { name: "Specialty certification (e.g. emergency, critical care)", kind: "designation", need: "later", what: "Through the Canadian Nurses Association after experience.", link: { label: "CNA certification", url: "https://cna-aiic.ca/certificationprogram" } },
    ],
    skills: ["Clinical judgment", "Communication", "Calm under pressure", "Teamwork", "Attention to detail"],
    tryThisWeek: [
      { title: "Get First Aid and CPR", detail: "Useful anywhere and required later anyway.", link: FIRST_AID },
      { title: "Ask to volunteer at a hospital", detail: "London Health Sciences Centre and St. Joseph's both run volunteer programs." },
    ],
    growth: ["Nurse practitioner (master's)", "Specialty nursing", "Nurse educator or manager", "Public health"],
    study: "Nursing (BScN)",
    jobBank: "registered nurse", guides: ["gd_skill-healthcare-entry", "gd_cert-first-aid"],
  },
  {
    id: "practical-nurse", field: "health", title: "Registered practical nurse (RPN)", emoji: "🩹",
    oneLiner: "Hands-on nursing care with a two-year college diploma.",
    dayToDay: ["Care for patients with stable or predictable needs", "Give medications and treatments", "Document care", "Work in hospitals, long-term care and community"],
    likeItIf: ["You want to nurse sooner, with less school", "Hands-on care matters most to you", "You may bridge to RN later"],
    styles: ["helping", "people", "active"], route: "college", timeToStart: "2 years plus exam",
    regulated: { label: "College of Nurses of Ontario", url: "https://cno.org/become-a-nurse/registration-requirements" },
    steps: [
      { title: "Complete a Practical Nursing diploma", detail: "Look for Practical Nursing programs; Fanshawe offers one in London.", link: FANSHAWE },
      { title: "Pass the REx-PN", detail: "The registration exam for RPNs.", link: { label: "CNO: registration exam", url: "https://cno.org/become-a-nurse/registration-requirements/registration-examination" } },
      { title: "Register with the CNO", detail: "Required to practise.", link: { label: "CNO", url: "https://cno.org/become-a-nurse/registration-requirements" } },
    ],
    credentials: [{ name: "CNO registration (RPN)", kind: "licence", need: "required", what: "Legally required to practise.", link: { label: "CNO", url: "https://cno.org/become-a-nurse/registration-requirements" } }],
    skills: ["Patient care", "Medication safety", "Documentation", "Empathy", "Stamina"],
    tryThisWeek: [{ title: "Talk to an RPN", detail: "Ask what a 12-hour shift really looks like." }, { title: "Get First Aid and CPR", detail: "", link: FIRST_AID }],
    growth: ["Bridge to RN (BScN)", "Specialty areas like dialysis or long-term care leadership"],
    study: "Practical Nursing",
    jobBank: "registered practical nurse", guides: ["gd_skill-healthcare-entry", "gd_cert-first-aid"],
  },
  {
    id: "psw", field: "health", title: "Personal support worker (PSW)", emoji: "🤲",
    oneLiner: "Help people live with dignity at home or in care. Quick to train, in high demand.",
    dayToDay: ["Help clients with bathing, dressing and meals", "Support mobility and safety", "Notice changes and report to nurses", "Offer company and conversation"],
    likeItIf: ["You're patient and kind", "You want to start helping people within a year", "You may move into nursing later"],
    styles: ["helping", "people", "active"], route: "short", timeToStart: "Under a year",
    steps: [
      { title: "Complete a PSW program", detail: "Offered by colleges (including Fanshawe), school boards' adult education and private career colleges. Usually includes a placement.", link: FANSHAWE },
      { title: "Get First Aid and CPR", detail: "Most employers require it.", link: FIRST_AID },
      { title: "Consider registering", detail: "Ontario created a PSW oversight body, the Health and Supportive Care Providers Oversight Authority (HSCPOA). Ask employers whether they expect registration." },
      { title: "Apply to home care and long-term care", detail: "Shifts are flexible and demand is steady." },
    ],
    credentials: [
      { name: "PSW certificate", kind: "education", need: "required", what: "Employers expect completion of a recognised PSW program." },
      { name: "First Aid and CPR", kind: "ticket", need: "required", what: "", link: FIRST_AID },
    ],
    skills: ["Compassion", "Safe lifting and transfers", "Observation", "Reliability", "Communication"],
    tryThisWeek: [{ title: "Volunteer at a retirement home", detail: "A few hours tells you a lot about whether you'll love this." }, { title: "Get First Aid and CPR", detail: "", link: FIRST_AID }],
    growth: ["Practical nurse (RPN)", "Team lead or scheduler", "Specialise in dementia or palliative care"],
    study: "Personal Support Worker",
    jobBank: "personal support worker", guides: ["gd_skill-healthcare-entry", "gd_cert-first-aid"],
  },
  {
    id: "paramedic", field: "health", title: "Paramedic", emoji: "🚑",
    oneLiner: "First on scene for medical emergencies, from car crashes to heart attacks.",
    dayToDay: ["Respond to 911 calls", "Assess and treat patients on scene", "Drive and work in the ambulance", "Hand off patients at hospital"],
    likeItIf: ["Adrenaline focuses you", "You want medical work that isn't in one building", "You're physically fit"],
    styles: ["helping", "active", "people"], route: "college", timeToStart: "2 years plus exam",
    steps: [
      { title: "Complete a Primary Care Paramedic program", detail: "A two-year college diploma from an approved program (Fanshawe offers Paramedic).", link: { label: "Paramedic training programs (Ontario)", url: "https://www.ontario.ca/page/paramedic-training-programs-ontario" } },
      { title: "Pass the AEMCA exam", detail: "The provincial entry-to-practice exam. Pass it to get your AEMCA certificate.", link: { label: "Certification standards", url: "https://www.ontario.ca/page/certification-and-patient-care-standards" } },
      { title: "Get base hospital authorization", detail: "A regional base hospital medical director authorises you to perform controlled acts." },
      { title: "Apply to paramedic services", detail: "Hired by certified ambulance services such as Middlesex-London Paramedic Service. Most also need a Class F licence." },
    ],
    credentials: [
      { name: "AEMCA certificate", kind: "licence", need: "required", what: "Ontario's paramedic entry certificate.", link: { label: "ontario.ca", url: "https://www.ontario.ca/page/certification-and-patient-care-standards" } },
      { name: "Advanced Care Paramedic", kind: "designation", need: "later", what: "Further training after working as a PCP." },
    ],
    skills: ["Calm under pressure", "Clinical assessment", "Physical fitness", "Teamwork", "Driving"],
    tryThisWeek: [{ title: "Get Standard First Aid and CPR", detail: "", link: FIRST_AID }, { title: "Ask a paramedic service about ride-outs or info sessions", detail: "Many services run recruitment info nights." }],
    growth: ["Advanced Care Paramedic", "Critical care / air ambulance (Ornge)", "Community paramedicine", "Supervisor"],
    study: "Paramedic",
    jobBank: "paramedic", guides: ["gd_cert-first-aid", "gd_skill-healthcare-entry"],
  },
  {
    id: "dental-hygienist", field: "health", title: "Dental hygienist", emoji: "🦷",
    oneLiner: "Clean teeth, spot problems early and teach people to take care of their mouths.",
    dayToDay: ["Scale and polish teeth", "Screen for gum disease and oral cancer", "Take X-rays", "Coach patients on home care"],
    likeItIf: ["You like detailed hand skills", "You want regular hours", "One-on-one patient care appeals to you"],
    styles: ["helping", "hands", "people"], route: "college", timeToStart: "About 3 years plus exams",
    regulated: { label: "College of Dental Hygienists of Ontario", url: "https://cdho.org/become-a-dental-hygienist/graduates-from-accredited-educational-programs-canada-us/" },
    steps: [
      { title: "Complete an accredited Dental Hygiene diploma", detail: "The program must be accredited (CDAC). Fanshawe offers one.", link: FANSHAWE },
      { title: "Pass the NDHCE", detail: "The national certification exam.", link: { label: "CDHO requirements", url: "https://cdho.org/become-a-dental-hygienist/graduates-from-accredited-educational-programs-canada-us/" } },
      { title: "Pass the jurisprudence exam and register", detail: "Open-book exam on Ontario law (80% to pass), plus a criminal record check and liability insurance." },
    ],
    credentials: [{ name: "CDHO registration", kind: "licence", need: "required", what: "Required to practise in Ontario.", link: { label: "CDHO", url: "https://cdho.org/become-a-dental-hygienist/graduates-from-accredited-educational-programs-canada-us/" } }],
    skills: ["Fine motor skills", "Patient education", "Infection control", "Attention to detail"],
    tryThisWeek: [{ title: "Ask your hygienist about their job", detail: "At your next cleaning: what they love, what's hard." }],
    growth: ["Independent practice (own clinic)", "Public health", "Teaching"],
    study: "Dental Hygiene",
    jobBank: "dental hygienist", guides: ["gd_skill-healthcare-entry"],
  },
  {
    id: "pharmacy-technician", field: "health", title: "Pharmacy technician", emoji: "💊",
    oneLiner: "A regulated professional who prepares and checks medications.",
    dayToDay: ["Prepare and check prescriptions", "Compound medications", "Manage inventory", "Work alongside pharmacists in stores or hospitals"],
    likeItIf: ["Accuracy is your thing", "You like healthcare without blood", "You want a regulated profession in 2 years"],
    styles: ["analytical", "helping"], route: "college", timeToStart: "About 2 years plus exams",
    regulated: { label: "Ontario College of Pharmacists", url: "https://www.ocpinfo.com/registration/register-technician/" },
    steps: [
      { title: "Complete a CCAPP-accredited program", detail: "Look for Pharmacy Technician diplomas.", link: FANSHAWE },
      { title: "Pass the PEBC qualifying exam", detail: "The national exam for pharmacy technicians.", link: { label: "PEBC", url: "https://pebc.ca/pharmacy-technicians/pharmacy-technician-qualifying-examination/general-information/" } },
      { title: "Register with the OCP", detail: "Follow the registration pathway for Ontario graduates.", link: { label: "OCP", url: "https://www.ocpinfo.com/registration/register-technician/" } },
    ],
    credentials: [{ name: "OCP registration", kind: "licence", need: "required", what: "Required to use the title.", link: { label: "OCP", url: "https://www.ocpinfo.com/registration/register-technician/" } }],
    skills: ["Accuracy", "Math", "Pharmacology basics", "Customer service"],
    tryThisWeek: [{ title: "Get a pharmacy assistant job", detail: "Assistants aren't regulated; it's a common way to see the work first." }],
    growth: ["Hospital or specialty pharmacy", "Pharmacy operations lead", "Pharmacist (university)"],
    study: "Pharmacy Technician",
    jobBank: "pharmacy technician", guides: ["gd_skill-healthcare-entry"],
  },

  // ───────────────────────────── Business, money & law
  {
    id: "accountant", field: "business", title: "Accountant (CPA)", emoji: "🧮",
    oneLiner: "Keep a business's money honest, legal and planned.",
    dayToDay: ["Prepare financial statements", "File taxes for people and companies", "Audit other companies' books", "Advise owners on decisions"],
    likeItIf: ["You like order and getting it exactly right", "You want a career with very wide options", "You like business"],
    styles: ["analytical", "people"], route: "university", timeToStart: "4-year degree plus 2–3 years of CPA program", remoteFriendly: true,
    regulated: { label: "CPA Ontario", url: "https://www.cpaontario.ca/insights/blog/guide-becoming-cpa-for-students" },
    steps: [
      { title: "Get a degree with the prerequisite courses", detail: "A four-year degree and 14 prerequisite courses (taken in your degree or through CPA Ontario).", link: { label: "CPA Ontario guide", url: "https://www.cpaontario.ca/insights/blog/guide-becoming-cpa-for-students" } },
      { title: "Complete the CPA Professional Education Program", detail: "Six modules, usually part-time while working." },
      { title: "Pass the Common Final Examination (CFE)", detail: "A three-day exam." },
      { title: "Log 30 months of practical experience", detail: "This can overlap with the program and exam." },
    ],
    credentials: [
      { name: "CPA designation", kind: "designation", need: "required", what: "Required to call yourself a CPA; public accounting needs a further licence.", link: { label: "CPA Ontario", url: "https://www.cpaontario.ca/insights/blog/guide-becoming-cpa-for-students" } },
      { name: "Bookkeeping and payroll courses", kind: "industry", need: "helpful", what: "A shorter route into finance jobs while you decide." },
    ],
    skills: ["Excel", "Accounting principles", "Tax basics", "Ethics", "Explaining numbers to non-finance people"],
    tryThisWeek: [{ title: "Volunteer at a free tax clinic", detail: "The CRA's Community Volunteer Income Tax Program trains volunteers each spring.", link: { label: "CRA volunteer program", url: "https://www.canada.ca/en/revenue-agency/services/tax/individuals/community-volunteer-income-tax-program.html" } }],
    growth: ["Controller or CFO", "Partner at a firm", "Forensic accounting", "Tax specialist"],
    sideGig: "Bookkeeping for small businesses.",
    study: "Accounting, Business Administration",
    jobBank: "accountant", guides: ["gd_skill-ai-at-work"],
  },
  {
    id: "financial-advisor", field: "business", title: "Financial advisor / insurance agent", emoji: "💼",
    oneLiner: "Help people plan, protect and grow their money.",
    dayToDay: ["Meet clients about goals", "Build plans: savings, RRSP/TFSA, insurance", "Find new clients", "Keep up with rules and products"],
    likeItIf: ["You like people and money", "You're self-motivated and OK with sales", "You want income tied to effort"],
    styles: ["people", "analytical"], route: "short", timeToStart: "Months (licence courses) to years (CFP)",
    regulated: { label: "FSRA (Ontario)", url: "https://www.fsrao.ca/industry/home-life-and-health-insurance-sector/how-become-life-or-accident-and-sickness-insurance-agent" },
    steps: [
      { title: "Pick a licence", detail: "Life insurance (LLQP) is the most common entry. Selling investments needs separate securities courses." },
      { title: "Take the LLQP course", detail: "About 100 hours through an FSRA-approved provider.", link: { label: "FSRA: how to become an agent", url: "https://www.fsrao.ca/industry/home-life-and-health-insurance-sector/how-become-life-or-accident-and-sickness-insurance-agent" } },
      { title: "Pass the four LLQP exam modules", detail: "In person, then apply for your licence within a year." },
      { title: "Work toward the CFP", detail: "Certified Financial Planner, after education, an exam and experience.", link: { label: "FP Canada", url: "https://fpcanada.ca/students-and-candidates" } },
    ],
    credentials: [
      { name: "LLQP licence", kind: "licence", need: "required", what: "Required to sell life and health insurance.", link: { label: "FSRA", url: "https://www.fsrao.ca/industry/home-life-and-health-insurance-sector/how-become-life-or-accident-and-sickness-insurance-agent" } },
      { name: "CIRO proficiency exams", kind: "licence", need: "helpful", what: "Needed to sell mutual funds or stocks through a dealer. Since 2026 new candidates write CIRO's own exams (such as the Canadian Investment Regulatory Exam) instead of the old CSC route.", link: { label: "CIRO: new candidates", url: "https://www.ciro.ca/registered-individuals/proficiency/new-candidates" } },
      { name: "CFP", kind: "designation", need: "later", what: "The best-known planning designation.", link: { label: "FP Canada", url: "https://fpcanada.ca/students-and-candidates" } },
    ],
    skills: ["Listening", "Personal finance", "Sales", "Trust-building", "Compliance"],
    tryThisWeek: [{ title: "Make your own budget and TFSA plan", detail: "If you enjoy it, you'll enjoy doing it for others." }],
    growth: ["CFP planner", "Branch manager", "Own practice"],
    study: "Financial Services, Business",
    jobBank: "financial advisor", guides: ["gd_cert-csc", "gd_skill-sales"],
  },
  {
    id: "hr-specialist", field: "business", title: "Human resources specialist", emoji: "🧑‍🤝‍🧑",
    oneLiner: "Hire, support and develop the people who make a company work.",
    dayToDay: ["Post jobs and interview candidates", "Onboard new hires", "Handle workplace issues fairly", "Run training and benefits"],
    likeItIf: ["People come to you with problems", "You like fairness and process", "You want to work in any industry"],
    styles: ["people", "helping"], route: "college", timeToStart: "1–4 years",
    regulated: { label: "HRPA", url: "https://www.hrpa.ca/designations/chrl-certified-human-resources-leader/" },
    steps: [
      { title: "Study HR", detail: "A one-year Human Resources Management graduate certificate (after a degree or diploma) is a common fast route.", link: FANSHAWE },
      { title: "Get an HR assistant or recruiting coordinator job", detail: "Every mid-size organisation has one." },
      { title: "Earn CHRP, then CHRL", detail: "HRPA's designations: coursework, a knowledge exam and an employment-law exam. CHRL also needs a degree and 3 years of HR experience.", link: { label: "HRPA", url: "https://www.hrpa.ca/designations/chrl-certified-human-resources-leader/" } },
    ],
    credentials: [
      { name: "CHRP", kind: "designation", need: "helpful", what: "Entry-level HR designation in Ontario." },
      { name: "CHRL", kind: "designation", need: "later", what: "Senior HR designation.", link: { label: "HRPA", url: "https://www.hrpa.ca/designations/chrl-certified-human-resources-leader/" } },
    ],
    skills: ["Interviewing", "Employment law basics", "Confidentiality", "Conflict resolution", "Organisation"],
    tryThisWeek: [{ title: "Help a friend fix their résumé", detail: "See if reading résumés and coaching feels fun." }],
    growth: ["HR manager", "Talent acquisition lead", "Director of people"],
    study: "Human Resources Management",
    jobBank: "human resources", guides: ["gd_skill-ai-at-work"],
  },
  {
    id: "project-manager", field: "business", title: "Project manager", emoji: "🗂️",
    oneLiner: "Get a team to deliver something big on time and on budget.",
    dayToDay: ["Plan schedules and budgets", "Run meetings and unblock people", "Track risks", "Report progress to leaders"],
    likeItIf: ["You naturally organise group projects", "You like people and plans", "You want a role that exists in every industry"],
    styles: ["people", "analytical"], route: "short", timeToStart: "Months to start, years to senior", remoteFriendly: true,
    steps: [
      { title: "Learn the basics", detail: "Google's Project Management certificate is beginner-friendly.", link: GOOGLE_CERTS },
      { title: "Get CAPM", detail: "PMI's entry certification: high school diploma plus 23 hours of project management education.", link: { label: "PMI CAPM", url: "https://www.pmi.org/certifications/certified-associate-capm" } },
      { title: "Coordinate real projects", detail: "Project coordinator roles, or volunteer to run an event." },
      { title: "Earn the PMP", detail: "After 2–5 years leading projects (depending on education) plus 35 hours of training or an active CAPM.", link: { label: "PMI PMP", url: "https://www.pmi.org/certifications/project-management-pmp" } },
    ],
    credentials: [
      { name: "CAPM", kind: "industry", need: "helpful", what: "Entry project management certification.", link: { label: "PMI", url: "https://www.pmi.org/certifications/certified-associate-capm" } },
      { name: "PMP", kind: "designation", need: "later", what: "The gold standard after experience.", link: { label: "PMI", url: "https://www.pmi.org/certifications/project-management-pmp" } },
    ],
    skills: ["Planning", "Communication", "Budgeting", "Risk thinking", "Tools like Asana or Jira"],
    tryThisWeek: [{ title: "Plan an event with a real timeline", detail: "A trip or party with tasks, owners and dates. Notice if you enjoy the planning." }],
    growth: ["Senior PM", "Program manager", "Operations director"],
    study: "Project Management",
    jobBank: "project manager", guides: ["gd_cert-capm", "gd_cert-google-career", "gd_skill-ai-at-work"],
  },
  {
    id: "real-estate-agent", field: "business", title: "Real estate agent", emoji: "🏡",
    oneLiner: "Help people buy and sell homes. Income tied to your hustle.",
    dayToDay: ["Show homes and run open houses", "Price listings and negotiate offers", "Market yourself and find clients", "Coordinate with lawyers, inspectors and lenders"],
    likeItIf: ["You love people and neighbourhoods", "You're comfortable with commission income", "You're self-driven"],
    styles: ["people", "active"], route: "short", timeToStart: "Under 2 years to register",
    regulated: { label: "RECO", url: "https://reco.on.ca/learners/becoming-a-real-estate-agent" },
    steps: [
      { title: "Enrol in the salesperson program", detail: "Through Humber Polytechnic, Algonquin, Fleming or Career College Group. Needs a high school diploma or equivalent.", link: { label: "RECO: becoming an agent", url: "https://reco.on.ca/learners/becoming-a-real-estate-agent" } },
      { title: "Finish 5 courses and 2 simulations", detail: "With exams, within 24 months of starting." },
      { title: "Join a brokerage and register with RECO", detail: "Apply within one year of finishing the pre-registration program." },
      { title: "Complete post-registration education", detail: "Within your first two years." },
    ],
    credentials: [{ name: "RECO registration", kind: "licence", need: "required", what: "Required to trade in real estate in Ontario.", link: { label: "RECO", url: "https://reco.on.ca/learners/becoming-a-real-estate-agent" } }],
    skills: ["Sales", "Negotiation", "Local market knowledge", "Marketing", "Resilience"],
    tryThisWeek: [{ title: "Go to three open houses", detail: "Watch how the agent works the room." }],
    growth: ["Broker", "Team lead", "Commercial real estate", "Property management"],
    jobBank: "real estate agent", guides: ["gd_skill-real-estate", "gd_skill-sales"],
  },
  {
    id: "paralegal", field: "business", title: "Paralegal", emoji: "⚖️",
    oneLiner: "In Ontario, licensed paralegals can represent people in small claims, traffic and tribunal cases.",
    dayToDay: ["Represent clients at small claims court and tribunals", "Draft legal documents", "Fight traffic tickets", "Research the law"],
    likeItIf: ["You like arguing a case", "You want legal work without law school", "You like helping people with real problems"],
    styles: ["analytical", "people", "helping"], route: "college", timeToStart: "About 2 years plus exam",
    regulated: { label: "Law Society of Ontario", url: "https://licensingprocess.lso.ca/paralegal/home/home.lso" },
    steps: [
      { title: "Complete an accredited paralegal program", detail: "It must be accredited by the Law Society. Fanshawe offers Paralegal programs.", link: FANSHAWE },
      { title: "Apply and pass the paralegal licensing exam", detail: "Through the Law Society's licensing process.", link: { label: "LSO paralegal licensing", url: "https://licensingprocess.lso.ca/paralegal/home/home.lso" } },
    ],
    credentials: [{ name: "Paralegal (P1) licence", kind: "licence", need: "required", what: "Required to provide legal services in Ontario.", link: { label: "LSO", url: "https://licensingprocess.lso.ca/paralegal/home/home.lso" } }],
    skills: ["Legal research", "Writing", "Public speaking", "Organisation"],
    tryThisWeek: [{ title: "Watch a small claims hearing", detail: "Courts are generally open to the public. Sit in for an hour." }],
    growth: ["Own paralegal firm", "Tribunal specialist", "Law school later"],
    study: "Paralegal",
    jobBank: "paralegal", guides: [],
  },
  {
    id: "lawyer", field: "business", title: "Lawyer", emoji: "🏛️",
    oneLiner: "Advise, negotiate and argue on behalf of clients.",
    dayToDay: ["Research and write legal arguments", "Draft contracts and agreements", "Negotiate settlements", "Appear in court (litigators)"],
    likeItIf: ["You love reading and arguing", "You want deep expertise", "You can handle long training"],
    styles: ["analytical", "people"], route: "university", timeToStart: "About 7 years (degree, law school, licensing)",
    regulated: { label: "Law Society of Ontario", url: "https://licensingprocess.lso.ca" },
    steps: [
      { title: "Finish an undergraduate degree", detail: "Any subject. Grades matter." },
      { title: "Write the LSAT and apply to law school", detail: "Western Law is in London.", link: { label: "Western Law", url: "https://law.uwo.ca" } },
      { title: "Complete a JD", detail: "Three years." },
      { title: "Complete licensing", detail: "Pass the licensing exams and complete experiential training: articling, the Law Practice Program or an integrated program.", link: { label: "LSO lawyer licensing", url: "https://licensingprocess.lso.ca" } },
    ],
    credentials: [{ name: "Lawyer licence (L1)", kind: "licence", need: "required", what: "Required to practise law.", link: { label: "LSO", url: "https://licensingprocess.lso.ca" } }],
    skills: ["Reading and writing", "Reasoning", "Negotiation", "Public speaking"],
    tryThisWeek: [{ title: "Visit a courthouse", detail: "Sit in on a hearing and see if the energy appeals to you." }],
    growth: ["Partner", "In-house counsel", "Judge", "Policy or politics"],
    jobBank: "lawyer", guides: [],
  },

  // ───────────────────────────── Public safety
  {
    id: "police-officer", field: "public", title: "Police officer", emoji: "👮",
    oneLiner: "Protect your community, respond to emergencies and investigate crime.",
    dayToDay: ["Patrol and respond to calls", "Help people in crisis", "Investigate and write reports", "Testify in court"],
    likeItIf: ["You want to serve your community", "You're fit and calm under stress", "You like unpredictable days"],
    styles: ["people", "active", "helping"], route: "short", timeToStart: "1–3 years (life experience counts)",
    steps: [
      { title: "Check the requirements", detail: "Ontario services look for fitness, education, a clean record, vision and hearing standards and a valid driver's licence.", link: { label: "OACP: getting started", url: "https://jobs.oacp.ca" } },
      { title: "Get First Aid and CPR", detail: "Must be valid by the time of an offer.", link: FIRST_AID },
      { title: "Earn the OACP Certificate", detail: "Online testing, a two-week fitness log and medical documents. Valid one year with participating services.", link: { label: "London Police: OACP certificate", url: "https://www.londonpolice.ca/careers/constable/oacp-certificate-faqs/" } },
      { title: "Apply, then train at Ontario Police College", detail: "After an offer, you train as a recruit." },
    ],
    credentials: [
      { name: "OACP Certificate", kind: "licence", need: "required", what: "Required by participating Ontario police services.", link: { label: "OACP", url: "https://jobs.oacp.ca" } },
      { name: "First Aid and CPR", kind: "ticket", need: "required", what: "", link: FIRST_AID },
      { name: "Police Foundations diploma", kind: "education", need: "helpful", what: "Optional college program; volunteer and life experience also count.", link: FANSHAWE },
    ],
    skills: ["Communication and de-escalation", "Fitness", "Judgment", "Report writing", "Integrity"],
    tryThisWeek: [{ title: "Attend a police recruiting info session", detail: "London Police run information sessions for applicants.", link: { label: "London Police careers", url: "https://www.londonpolice.ca/careers/constable/oacp-certificate-faqs/" } }, { title: "Start a fitness log", detail: "You'll need one for the OACP certificate anyway." }],
    growth: ["Detective", "Specialised units", "Sergeant and up"],
    study: "Police Foundations",
    jobBank: "police officer", guides: ["gd_cert-first-aid"],
  },
  {
    id: "firefighter", field: "public", title: "Firefighter", emoji: "🧑‍🚒",
    oneLiner: "Fight fires, respond to medical calls and rescues, and teach fire safety.",
    dayToDay: ["Respond to fires, crashes and medical calls", "Train constantly", "Maintain equipment", "Do inspections and public education"],
    likeItIf: ["You thrive in a tight team", "You're physically strong and fit", "You want to help in the worst moments"],
    styles: ["active", "helping", "hands"], route: "college", timeToStart: "1–3 years; very competitive",
    steps: [
      { title: "Complete a pre-service firefighter program", detail: "At a college or registered private career college. It prepares you for provincial certification.", link: { label: "Firefighter certification (Ontario)", url: "https://www.ontario.ca/page/firefighter-training-and-certification" } },
      { title: "Earn Office of the Fire Marshal certification", detail: "NFPA 1001 Firefighter I and II and NFPA 1072 Hazmat Awareness and Operations." },
      { title: "Complete candidate testing", detail: "Many services, including London, use the Ontario Fire Administration Inc. (OFAI) testing.", link: { label: "OFAI", url: "https://www.ofai.ca/" } },
      { title: "Build your application", detail: "Volunteer, First Aid and CPR, a Class D or DZ licence and community involvement all help.", link: { label: "London Fire jobs", url: "https://london.ca/government/careers-city-london/types-employment-opportunities/fire-services-employment" } },
    ],
    credentials: [
      { name: "NFPA 1001 Firefighter I & II", kind: "licence", need: "required", what: "Ontario certification through the Office of the Fire Marshal.", link: { label: "ontario.ca", url: "https://www.ontario.ca/page/firefighter-training-and-certification" } },
      { name: "First Aid and CPR", kind: "ticket", need: "required", what: "", link: FIRST_AID },
    ],
    skills: ["Fitness", "Teamwork", "Mechanical aptitude", "Composure", "Community service"],
    tryThisWeek: [{ title: "Read OFAI's stage guides", detail: "They show exactly what the tests look like.", link: { label: "OFAI", url: "https://www.ofai.ca/" } }, { title: "Volunteer in your community", detail: "Services look for a record of helping." }],
    growth: ["Captain", "Fire prevention officer or inspector", "Training officer"],
    study: "Pre-Service Firefighter",
    jobBank: "firefighter", guides: ["gd_cert-first-aid"],
  },

  // ───────────────────────────── Education & community
  {
    id: "teacher", field: "education", title: "Teacher", emoji: "📚",
    oneLiner: "Teach kids or teens, and help them figure out who they are.",
    dayToDay: ["Plan lessons and teach", "Assess and give feedback", "Manage a classroom", "Talk with parents and coach activities"],
    likeItIf: ["You love explaining things", "You have patience and energy", "You want summers and a pension"],
    styles: ["people", "helping", "creative"], route: "university", timeToStart: "Degree plus teacher education",
    regulated: { label: "Ontario College of Teachers", url: "https://oct.ca/becoming-a-teacher" },
    steps: [
      { title: "Earn an undergraduate degree", detail: "Choose subjects you'd like to teach. Technological education teachers can enter with a diploma and work experience instead.", link: { label: "Qualifications for teaching", url: "https://ontario.ca/page/qualifications-teaching-ontario" } },
      { title: "Complete a teacher education program", detail: "Bachelor of Education programs include four semesters and at least 80 days of practice teaching. Western's Faculty of Education is in London.", link: { label: "Western Education", url: "https://www.edu.uwo.ca" } },
      { title: "Get certified by the OCT", detail: "Required to teach in publicly funded schools.", link: { label: "OCT", url: "https://oct.ca/becoming-a-teacher" } },
      { title: "Start on the occasional (supply) list", detail: "Most new teachers supply-teach before getting a permanent contract." },
    ],
    credentials: [
      { name: "OCT certification", kind: "licence", need: "required", what: "Required for publicly funded schools.", link: { label: "OCT", url: "https://oct.ca/becoming-a-teacher" } },
      { name: "Additional Qualifications (AQs)", kind: "designation", need: "later", what: "Courses that add subjects or specialties, like special education." },
    ],
    skills: ["Explaining clearly", "Classroom management", "Planning", "Patience", "Energy"],
    tryThisWeek: [{ title: "Tutor or coach once", detail: "Volunteer to tutor or help coach a youth team." }],
    growth: ["Department head", "Special education", "Vice principal and principal", "Curriculum design"],
    jobBank: "secondary school teacher", guides: ["gd_biz-tutoring"],
  },
  {
    id: "ece", field: "education", title: "Early childhood educator", emoji: "🧸",
    oneLiner: "Shape kids' first years through play-based learning.",
    dayToDay: ["Plan play-based activities", "Observe and support each child's development", "Talk with parents", "Work in child care or full-day kindergarten"],
    likeItIf: ["Little kids light you up", "You're playful and patient", "You want a regulated career in 2 years"],
    styles: ["helping", "people", "creative", "active"], route: "college", timeToStart: "About 2 years",
    regulated: { label: "College of Early Childhood Educators", url: "https://www.ontario.ca/page/become-registered-early-childhood-educator" },
    steps: [
      { title: "Complete an Early Childhood Education diploma", detail: "Usually 2 years at a college. Needs an OSSD with Grade 12 English.", link: FANSHAWE },
      { title: "Register with the College of ECE", detail: "To use the title RECE.", link: { label: "Become an RECE", url: "https://www.ontario.ca/page/become-registered-early-childhood-educator" } },
    ],
    credentials: [
      { name: "RECE registration", kind: "licence", need: "required", what: "Required to practise as an early childhood educator.", link: { label: "ontario.ca", url: "https://www.ontario.ca/page/become-registered-early-childhood-educator" } },
      { name: "First Aid and child CPR", kind: "ticket", need: "required", what: "Commonly required by programs and employers.", link: FIRST_AID },
    ],
    skills: ["Child development", "Creativity", "Patience", "Observation", "Communication with families"],
    tryThisWeek: [{ title: "Volunteer at a day camp or EarlyON centre", detail: "See a real room of toddlers." }],
    growth: ["Supervisor or centre director", "Resource consultant", "Open a licensed home child care"],
    study: "Early Childhood Education",
    jobBank: "early childhood educator", guides: ["gd_cert-first-aid"],
  },
  {
    id: "social-worker", field: "education", title: "Social worker", emoji: "🫶",
    oneLiner: "Help people navigate mental health, family, housing and crisis.",
    dayToDay: ["Assess clients' needs", "Connect people to services", "Counsel individuals and families", "Advocate within systems"],
    likeItIf: ["You're a good listener", "Justice matters to you", "You can hold hard stories without burning out"],
    styles: ["helping", "people"], route: "university", timeToStart: "4–6 years (BSW or MSW)",
    regulated: { label: "OCSWSSW", url: "https://www.ocswssw.org/applicants/social-worker/" },
    steps: [
      { title: "Earn a BSW or MSW", detail: "From an accredited program. Shorter alternative: a Social Service Worker diploma (registered as RSSW).", link: FANSHAWE },
      { title: "Register with the OCSWSSW", detail: "To use the title social worker (RSW).", link: { label: "OCSWSSW", url: "https://www.ocswssw.org/applicants/social-worker/" } },
    ],
    credentials: [{ name: "RSW registration", kind: "licence", need: "required", what: "Protected title in Ontario.", link: { label: "OCSWSSW", url: "https://www.ocswssw.org/applicants/social-worker/" } }],
    skills: ["Active listening", "Crisis response", "Boundaries", "Case notes", "Advocacy"],
    tryThisWeek: [{ title: "Volunteer at a community agency", detail: "Food banks, youth drop-ins and distress lines all train volunteers." }],
    growth: ["Therapist (with an MSW)", "Program manager", "Policy"],
    study: "Social Work, Social Service Worker",
    jobBank: "social worker", guides: [],
  },

  // ───────────────────────────── Creative & media
  {
    id: "graphic-designer", field: "creative", title: "Graphic designer", emoji: "🖌️",
    oneLiner: "Design logos, posters, packaging and social content that stops the scroll.",
    dayToDay: ["Meet clients and understand the brief", "Design in Adobe or Figma", "Iterate on feedback", "Prepare files for print and web"],
    likeItIf: ["You notice fonts and layouts everywhere", "You like feedback and revisions", "You want to freelance someday"],
    styles: ["creative"], route: "college", timeToStart: "1–3 years; the portfolio matters most", remoteFriendly: true,
    steps: [
      { title: "Learn the tools", detail: "Start free with Canva or Figma, then Adobe Illustrator and Photoshop.", link: { label: "Canva Design School", url: "https://www.canva.com/designschool/" } },
      { title: "Study design fundamentals", detail: "A college Graphic Design program teaches type, layout and the business of design.", link: FANSHAWE },
      { title: "Build a portfolio of 6–10 pieces", detail: "Mix real clients (even free ones) with self-initiated projects." },
      { title: "Freelance or join an agency", detail: "Small jobs for local businesses lead to referrals." },
    ],
    credentials: [{ name: "Portfolio", kind: "free", need: "required", what: "Employers hire from your portfolio, not certificates." }],
    skills: ["Typography", "Layout", "Adobe or Figma", "Taking feedback", "Client communication"],
    tryThisWeek: [{ title: "Redesign a local event poster", detail: "Post a before and after." }],
    growth: ["Art director", "Brand designer", "UX designer", "Your own studio"],
    sideGig: "Logos and social graphics for small businesses.",
    study: "Graphic Design",
    jobBank: "graphic designer", guides: ["gd_biz-social-media-manager", "gd_biz-print-on-demand", "gd_biz-web-design"],
  },
  {
    id: "video-creator", field: "creative", title: "Video editor / content creator", emoji: "🎬",
    oneLiner: "Shoot and cut video for brands, YouTube, events and film.",
    dayToDay: ["Plan shots and stories", "Film and record audio", "Edit, colour and add sound", "Publish and study the analytics"],
    likeItIf: ["You already edit clips for fun", "Storytelling excites you", "You like seeing an audience react"],
    styles: ["creative", "hands"], route: "short", timeToStart: "Months; your reel is your résumé", remoteFriendly: true,
    steps: [
      { title: "Learn a pro editor for free", detail: "DaVinci Resolve has a free version used in real productions.", link: { label: "DaVinci Resolve", url: "https://www.blackmagicdesign.com/products/davinciresolve" } },
      { title: "Make 10 short videos", detail: "Short videos posted publicly teach you more than any course." },
      { title: "Build a 60-second reel", detail: "Your best moments only." },
      { title: "Study or join a crew", detail: "College broadcasting and film programs, or volunteer on local productions and events.", link: FANSHAWE },
    ],
    credentials: [{ name: "Reel and portfolio", kind: "free", need: "required", what: "Clients hire from your reel." }],
    skills: ["Editing", "Storytelling", "Camera and audio", "Colour grading", "Platform analytics"],
    tryThisWeek: [{ title: "Make a 30-second video about your city", detail: "Shoot on your phone, edit in Resolve, post it." }],
    growth: ["Senior editor", "Director or producer", "Creator business"],
    sideGig: "Event and real-estate videos, social content for local brands.",
    study: "Broadcasting, Film, Video Production",
    jobBank: "video editor", guides: ["gd_biz-social-media-manager"],
  },
  {
    id: "photographer", field: "creative", title: "Photographer", emoji: "📷",
    oneLiner: "Weddings, portraits, products and events: capture moments people pay to keep.",
    dayToDay: ["Plan and run shoots", "Direct people so they look natural", "Edit and deliver galleries", "Market and book clients"],
    likeItIf: ["You notice light", "You're good at putting people at ease", "You want to run your own business"],
    styles: ["creative", "people", "active"], route: "short", timeToStart: "Months to start charging",
    steps: [
      { title: "Learn exposure and light", detail: "Shoot in manual mode every day for a month." },
      { title: "Build a niche portfolio", detail: "Pick one: portraits, events, food or real estate. Do 5–10 shoots free or cheap." },
      { title: "Set up the business", detail: "Contracts, pricing, a simple website, and business registration if you go full-time." },
      { title: "Get referrals", detail: "Most work comes from happy clients." },
    ],
    credentials: [{ name: "Portfolio", kind: "free", need: "required", what: "Clients book from your work." }],
    skills: ["Lighting", "Editing (Lightroom)", "Directing people", "Business basics"],
    tryThisWeek: [{ title: "Do a free portrait session for a friend", detail: "Deliver 10 edited shots in 48 hours, like a pro." }],
    growth: ["Studio owner", "Commercial photographer", "Photo editor"],
    sideGig: "Headshots, events and product photos.",
    study: "Photography",
    jobBank: "photographer", guides: ["gd_biz-photography"],
  },

  // ───────────────────────────── Food, beauty & hospitality
  {
    id: "cook-chef", field: "hospitality", title: "Cook / chef", emoji: "👨‍🍳",
    oneLiner: "Fast, creative, team-based work, with a Red Seal path.",
    dayToDay: ["Prep ingredients", "Cook on the line during service", "Keep the kitchen clean and safe", "Develop dishes and menus as you advance"],
    likeItIf: ["You love food and pressure", "You like a tight crew", "You might open a place someday"],
    styles: ["hands", "creative", "active"], route: "apprenticeship", timeToStart: "Start now; about 3 years to Red Seal",
    steps: [
      { title: "Get a food handler certificate", detail: "Every food premises in London and Middlesex must have a certified food handler on site whenever it's open, so having one makes you instantly useful.", link: { label: "Middlesex-London Health Unit", url: "https://www.healthunit.com/businesses/food-businesses/food-handler-certification/" } },
      { title: "Get a kitchen job", detail: "Prep or line cook roles are entry points." },
      { title: "Register as an apprentice", detail: "Cook (415A): about 6,000 hours, 5,280 on the job plus 720 in school. Non-compulsory but Red Seal.", link: STO("cook") },
      { title: "Pass the Red Seal exam", detail: "Certificate of Qualification with Red Seal.", link: STO("cook") },
    ],
    credentials: [
      { name: "Certificate of Qualification 415A", kind: "trade", need: "helpful", what: "Red Seal cook.", link: STO("cook") },
      { name: "Food handler certificate", kind: "ticket", need: "helpful", what: "Course or free self-study, then a test (70% to pass).", link: { label: "Middlesex-London Health Unit", url: "https://www.healthunit.com/businesses/food-businesses/food-handler-certification/" } },
      { name: "Smart Serve", kind: "ticket", need: "helpful", what: "Required to serve alcohol in Ontario.", link: { label: "Smart Serve", url: "https://www.smartserve.ca" } },
    ],
    skills: ["Knife skills", "Speed and organisation", "Food safety", "Teamwork", "Creativity"],
    tryThisWeek: [{ title: "Stage (work a trial shift) in a kitchen you admire", detail: "Ask the chef; it's a normal industry practice." }],
    growth: ["Sous chef", "Executive chef", "Caterer or food truck", "Own restaurant"],
    sideGig: "Meal prep, catering or a market stall.",
    study: "Culinary Skills, Culinary Management",
    jobBank: "cook", guides: ["gd_cert-food-handler", "gd_cert-smart-serve"],
  },
  {
    id: "hairstylist", field: "hospitality", title: "Hairstylist", emoji: "💇",
    oneLiner: "Cut, colour and style, and build a loyal client list. A compulsory trade.",
    dayToDay: ["Consult clients and design looks", "Cut, colour and style", "Rebook and build relationships", "Keep up with trends"],
    likeItIf: ["You love hair and fashion", "You like chatting all day", "You want to be your own boss eventually"],
    styles: ["creative", "hands", "people"], route: "apprenticeship", timeToStart: "About 2 years",
    regulated: { label: "Skilled Trades Ontario", url: "https://www.skilledtradesontario.ca" },
    steps: [
      { title: "Choose your route", detail: "A college hairstyling program or a salon apprenticeship.", link: FANSHAWE_TRADES },
      { title: "Register your apprenticeship", detail: "Hairstylist (332A) is compulsory: you must be registered or certified to work.", link: APPRENTICE },
      { title: "Complete about 3,500 hours", detail: "3,020 on the job plus 480 in school.", link: STO("hairstylist") },
      { title: "Pass the certifying exam", detail: "Certificate of Qualification.", link: STO("hairstylist") },
    ],
    credentials: [{ name: "Certificate of Qualification 332A", kind: "trade", need: "required", what: "Compulsory trade.", link: STO("hairstylist") }],
    skills: ["Cutting and colour", "Client consultation", "Hygiene", "Social media", "Booking and sales"],
    tryThisWeek: [{ title: "Shadow at a salon", detail: "Ask to watch a busy Saturday." }],
    growth: ["Senior stylist or colourist", "Salon owner", "Educator for a product brand"],
    jobBank: "hairstylist", guides: [],
  },

  // ───────────────────────────── Transport & logistics
  {
    id: "truck-driver", field: "transport", title: "Truck driver (AZ)", emoji: "🚛",
    oneLiner: "Haul freight locally or across North America. Fast route into solid pay.",
    dayToDay: ["Inspect your truck and trailer", "Drive routes safely and on schedule", "Log hours", "Load or supervise loading"],
    likeItIf: ["You like the road and independence", "You want a career in months, not years", "You're comfortable with long days"],
    styles: ["hands", "active"], route: "short", timeToStart: "A few months",
    regulated: { label: "Ontario MTO", url: "https://ontario.ca/page/get-truck-drivers-licence" },
    steps: [
      { title: "Check you qualify", detail: "At least 18, a valid Ontario licence other than G1, G2 or M, a vision test and a medical report.", link: { label: "Get a truck licence", url: "https://ontario.ca/page/get-truck-drivers-licence" } },
      { title: "Complete MELT training", detail: "Mandatory entry-level training: at least 103.5 hours with a recognised provider.", link: { label: "MELT (Ontario)", url: "https://www.ontario.ca/page/mandatory-training-class-drivers-licence-applicants" } },
      { title: "Pass the knowledge and road tests", detail: "At DriveTest. Testing in an automatic restricts you to automatics." },
      { title: "Start local or with a finishing program", detail: "Many carriers hire new AZ drivers with a mentor period." },
    ],
    credentials: [
      { name: "Class A licence", kind: "licence", need: "required", what: "Required for tractor-trailers.", link: { label: "ontario.ca", url: "https://ontario.ca/page/get-truck-drivers-licence" } },
      { name: "Air brake endorsement (Z)", kind: "licence", need: "required", what: "Needed for air-brake vehicles (almost all trucks)." },
    ],
    skills: ["Safe driving", "Trip planning", "Basic mechanics", "Time management"],
    tryThisWeek: [{ title: "Read the MTO truck handbook", detail: "Free and tells you if this feels right.", link: { label: "MTO truck handbook", url: "https://www.ontario.ca/document/official-ministry-transportation-mto-truck-handbook" } }],
    growth: ["Owner-operator", "Dispatcher", "Driver trainer", "Fleet manager"],
    jobBank: "truck driver", guides: [],
  },
  {
    id: "supply-chain", field: "transport", title: "Supply chain / logistics coordinator", emoji: "📦",
    oneLiner: "Make sure the right stuff arrives in the right place at the right time.",
    dayToDay: ["Track shipments and inventory", "Coordinate with suppliers and carriers", "Fix delays", "Optimise routes and costs"],
    likeItIf: ["You like solving logistics puzzles", "You're organised and quick on the phone", "You like seeing systems run smoothly"],
    styles: ["analytical", "people"], route: "college", timeToStart: "1–2 years",
    steps: [
      { title: "Study supply chain", detail: "Look for Supply Chain Management or Logistics programs.", link: FANSHAWE },
      { title: "Start in a warehouse or shipping office", detail: "Many coordinators started on the floor." },
      { title: "Learn Excel properly", detail: "Pivot tables and lookups are daily tools." },
    ],
    credentials: [{ name: "SCMP (Supply Chain Management Professional)", kind: "designation", need: "later", what: "Supply Chain Canada's SCMP is the best-known Canadian designation.", link: { label: "Supply Chain Canada", url: "https://www.supplychaincanada.com" } }],
    skills: ["Excel", "Negotiation", "Planning", "Problem-solving"],
    tryThisWeek: [{ title: "Track one order end to end", detail: "Follow something you buy online and map every step." }],
    growth: ["Supply chain analyst", "Purchasing manager", "Operations director"],
    study: "Supply Chain Management, Logistics",
    jobBank: "logistics coordinator", guides: ["gd_skill-ai-at-work"],
  },

  // ───────────────────────────── Engineering & science
  {
    id: "engineer", field: "engineering", title: "Professional engineer (P.Eng.)", emoji: "🏗️",
    oneLiner: "Design bridges, machines, circuits and systems that must be safe.",
    dayToDay: ["Design and calculate", "Use CAD and simulation tools", "Review and test designs", "Sign off on safety-critical work"],
    likeItIf: ["You liked math and physics", "You want to build real-world things", "You like rigour"],
    styles: ["analytical", "creative"], route: "university", timeToStart: "4-year degree plus experience",
    regulated: { label: "Professional Engineers Ontario", url: "https://www.peo.on.ca/apply/become-professional-engineer" },
    steps: [
      { title: "Earn an accredited engineering degree", detail: "Western Engineering is in London.", link: { label: "Western Engineering", url: "https://www.eng.uwo.ca" } },
      { title: "Gain supervised experience", detail: "PEO assesses your experience with a competency-based assessment." },
      { title: "Pass the NPPE", detail: "The National Professional Practice Exam on law and ethics." },
      { title: "Apply to PEO", detail: "Academics, exam, experience, ID and good character.", link: { label: "PEO", url: "https://www.peo.on.ca/apply/become-professional-engineer" } },
    ],
    credentials: [{ name: "P.Eng. licence", kind: "licence", need: "required", what: "Required to practise professional engineering.", link: { label: "PEO", url: "https://www.peo.on.ca/apply/become-professional-engineer" } }],
    skills: ["Math and physics", "CAD", "Problem-solving", "Technical writing", "Teamwork"],
    tryThisWeek: [{ title: "Build a small project", detail: "An Arduino kit or a bridge from popsicle sticks. Measure and improve." }],
    growth: ["Project engineer", "Engineering manager", "Specialist consultant", "Start a firm"],
    jobBank: "engineer", guides: [],
  },
  {
    id: "engineering-technologist", field: "engineering", title: "Engineering technologist", emoji: "📐",
    oneLiner: "The hands-on half of engineering: drafting, testing and making designs real.",
    dayToDay: ["Draft in CAD", "Test materials and systems", "Support engineers on site", "Inspect and document"],
    likeItIf: ["You like engineering but want to start sooner", "You like being on site and in the lab", "Practical problem-solving appeals to you"],
    styles: ["analytical", "hands"], route: "college", timeToStart: "2–3 years",
    regulated: { label: "OACETT", url: "https://www.oacett.org" },
    steps: [
      { title: "Complete an engineering technology diploma", detail: "Civil, mechanical, electrical and more. Fanshawe offers several.", link: FANSHAWE },
      { title: "Get certified with OACETT", detail: "C.Tech. (technician) or C.E.T. (technologist) after education and experience.", link: { label: "OACETT", url: "https://www.oacett.org" } },
    ],
    credentials: [{ name: "C.Tech. / C.E.T.", kind: "designation", need: "helpful", what: "Protected titles that show you meet professional standards.", link: { label: "OACETT", url: "https://www.oacett.org" } }],
    skills: ["CAD", "Testing", "Math", "Reading drawings", "Site safety"],
    tryThisWeek: [{ title: "Learn a free CAD tool", detail: "Make a 3D model of something on your desk." }],
    growth: ["Senior technologist", "Project coordinator", "Bridge to an engineering degree"],
    study: "Engineering Technology",
    jobBank: "engineering technologist", guides: [],
  },
];

/** Every career, with its types (specialties), schools and ways to break in attached. */
export const CAREERS: Career[] = [...BASE_CAREERS, ...MORE_CAREERS].map((c) => ({ ...c, ...pathsFor(c.id) }));

export function careerById(id: string) {
  return CAREERS.find((c) => c.id === id);
}

export function fieldById(id: string) {
  return FIELDS.find((f) => f.id === id);
}

/** Every credential across careers, grouped by kind, with the careers that use it. */
export function credentialLibrary() {
  const map = new Map<string, { name: string; kind: string; what: string; link?: Link; careers: { id: string; title: string; need: string }[] }>();
  for (const c of CAREERS) {
    for (const cr of c.credentials) {
      const key = cr.name.toLowerCase();
      const e = map.get(key) ?? { name: cr.name, kind: cr.kind, what: cr.what, link: cr.link, careers: [] };
      if (!e.what && cr.what) e.what = cr.what;
      if (!e.link && cr.link) e.link = cr.link;
      e.careers.push({ id: c.id, title: c.title, need: cr.need });
      map.set(key, e);
    }
  }
  return [...map.values()];
}

export interface MatchInput {
  styles: Style[];
  route?: Route | "any";
  remote?: boolean;
}

/** Simple, explainable scoring: shared work styles first, then fit with how long you want to train. */
export function matchCareers(input: MatchInput, limit = 6) {
  const routeOrder: Route[] = ["short", "apprenticeship", "college", "university"];
  return CAREERS.map((c) => {
    const shared = c.styles.filter((s) => input.styles.includes(s));
    let score = shared.length * 3 + (shared.length && c.styles[0] && input.styles.includes(c.styles[0]) ? 1 : 0);
    if (input.route && input.route !== "any") {
      const gap = Math.abs(routeOrder.indexOf(c.route) - routeOrder.indexOf(input.route));
      score += gap === 0 ? 3 : gap === 1 ? 1 : -1;
    }
    if (input.remote && c.remoteFriendly) score += 2;
    return { career: c, score, shared };
  })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || a.career.title.localeCompare(b.career.title))
    .slice(0, limit);
}
