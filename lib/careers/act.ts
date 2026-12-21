// Ways to act on a career goal: where to work in your city, one-tap job and people searches,
// networking (associations, meetups, chambers), and application deadlines.
// LinkedIn has no public API for this, so everything here is a plain link that opens LinkedIn,
// Job Bank or Indeed with the search filled in. Employer and association pages were checked to
// load on Dec 21, 2026. Deadlines come from OUAC and ontariocolleges.ca (checked Dec 21, 2026).
import type { CityId } from "../cities";
import type { Career, Link } from "./types";

type Sector =
  | "hospital" | "bank" | "accounting" | "law" | "tech" | "insurance" | "city" | "police" | "schools"
  | "manufacturing" | "aviation" | "transit";

interface Employer { name: string; url: string; sectors: Sector[] }

const EMPLOYERS: Record<CityId, Employer[]> = {
  london: [
    { name: "London Health Sciences Centre", url: "https://www.lhsc.on.ca/careers", sectors: ["hospital"] },
    { name: "St. Joseph's Health Care London", url: "https://www.sjhc.london.on.ca/careers", sectors: ["hospital"] },
    { name: "City of London", url: "https://london.ca/careers", sectors: ["city"] },
    { name: "London Police Service", url: "https://www.londonpolice.ca/careers/", sectors: ["police"] },
    { name: "Thames Valley District School Board", url: "https://www.tvdsb.ca/our-board/employment-opportunities/", sectors: ["schools"] },
    { name: "Canada Life (head office in London)", url: "https://www.canadalife.com/about-us/careers.html", sectors: ["insurance", "tech"] },
    { name: "Digital Extremes (game studio)", url: "https://www.digitalextremes.com/careers", sectors: ["tech"] },
    { name: "Voices (tech company)", url: "https://www.voices.com/company/careers", sectors: ["tech"] },
    { name: "Lerners LLP", url: "https://www.lerners.ca/careers/", sectors: ["law"] },
    { name: "Siskinds", url: "https://www.siskinds.com/careers/", sectors: ["law"] },
    { name: "3M Canada (head office in London)", url: "https://www.3mcanada.ca/3M/en_CA/careers-ca/", sectors: ["manufacturing"] },
    { name: "Diamond Aircraft", url: "https://www.diamondaircraft.com/en/about-diamond/careers/", sectors: ["aviation", "manufacturing"] },
  ],
  toronto: [
    { name: "University Health Network", url: "https://www.uhn.ca/corporate/Careers", sectors: ["hospital"] },
    { name: "Sunnybrook Health Sciences Centre", url: "https://sunnybrook.ca/careers/", sectors: ["hospital"] },
    { name: "SickKids", url: "https://www.sickkids.ca/en/careers/", sectors: ["hospital"] },
    { name: "City of Toronto", url: "https://www.toronto.ca/home/jobs/", sectors: ["city"] },
    { name: "Toronto Police Service", url: "https://www.torontopolice.on.ca/careers/", sectors: ["police"] },
    { name: "Toronto District School Board", url: "https://www.tdsb.on.ca/About-Us/Careers", sectors: ["schools"] },
    { name: "Toronto Catholic District School Board", url: "https://www.tcdsb.org/careers", sectors: ["schools"] },
    { name: "TTC", url: "https://www.ttc.ca/jobs", sectors: ["transit"] },
    { name: "Osler, Hoskin & Harcourt", url: "https://www.osler.com/en/careers", sectors: ["law"] },
    { name: "Torys", url: "https://www.torys.com/careers", sectors: ["law"] },
    { name: "McCarthy Tétrault", url: "https://www.mccarthy.ca/en/careers", sectors: ["law"] },
    { name: "Shopify", url: "https://www.shopify.com/careers", sectors: ["tech"] },
    { name: "Wealthsimple", url: "https://www.wealthsimple.com/en-ca/careers", sectors: ["tech", "bank"] },
  ],
};

// Big national employers with large Toronto teams and branches or offices across Ontario, London included.
const NATIONAL: Employer[] = [
  { name: "RBC", url: "https://jobs.rbc.com/ca/en", sectors: ["bank"] },
  { name: "TD", url: "https://jobs.td.com/en-CA/", sectors: ["bank"] },
  { name: "BMO", url: "https://jobs.bmo.com/ca/en", sectors: ["bank"] },
  { name: "Scotiabank", url: "https://jobs.scotiabank.com/", sectors: ["bank"] },
  { name: "CIBC", url: "https://www.cibc.com/en/about-cibc/careers.html", sectors: ["bank"] },
  { name: "Deloitte", url: "https://www.deloitte.com/ca/en/careers.html", sectors: ["accounting"] },
  { name: "PwC", url: "https://www.pwc.com/ca/en/careers.html", sectors: ["accounting"] },
  { name: "EY", url: "https://www.ey.com/en_ca/careers", sectors: ["accounting"] },
  { name: "KPMG", url: "https://kpmg.com/ca/en/home/careers.html", sectors: ["accounting"] },
];

const CAREER_SECTORS: Record<string, Sector[]> = {
  "software-developer": ["tech", "bank", "insurance"], "it-support": ["hospital", "city", "schools", "tech"], "cybersecurity-analyst": ["bank", "tech", "accounting"],
  "data-analyst": ["bank", "insurance", "hospital", "tech"], "ux-designer": ["tech", "bank"], "digital-marketer": ["tech", "insurance"],
  electrician: ["city", "manufacturing", "hospital"], plumber: ["city", "hospital"], "hvac-technician": ["hospital", "schools"], carpenter: ["city"],
  "auto-service-tech": ["transit", "city"], welder: ["manufacturing"], millwright: ["manufacturing"],
  "registered-nurse": ["hospital"], "practical-nurse": ["hospital"], psw: ["hospital"], paramedic: ["city"], "dental-hygienist": [], "pharmacy-technician": ["hospital"],
  accountant: ["accounting", "bank", "insurance", "city"], "financial-advisor": ["bank", "insurance"], "hr-specialist": ["hospital", "bank", "city"],
  "project-manager": ["tech", "bank", "city", "hospital"], "real-estate-agent": [], paralegal: ["law"], lawyer: ["law", "city"],
  "police-officer": ["police"], firefighter: ["city"], teacher: ["schools"], ece: ["schools", "city"], "social-worker": ["hospital", "schools", "city"],
  "graphic-designer": ["tech"], "video-creator": ["tech"], photographer: [], "cook-chef": ["hospital"], hairstylist: [], "truck-driver": ["city"],
  "supply-chain": ["manufacturing", "hospital"], engineer: ["manufacturing", "city", "aviation", "transit"], "engineering-technologist": ["manufacturing", "city", "transit"],
  physician: ["hospital"], dentist: [], pharmacist: ["hospital"], physiotherapist: ["hospital"], "mental-health": ["hospital", "schools"],
  "investment-banker": ["bank"], "management-consultant": ["accounting"], architect: ["city"], pilot: ["aviation"], "armed-forces": [],
};

export function employersFor(careerId: string, city: CityId): Employer[] {
  const want = CAREER_SECTORS[careerId] ?? [];
  if (!want.length) return [];
  const rank = (e: Employer) => Math.min(...e.sectors.map((s) => (want.indexOf(s) < 0 ? 99 : want.indexOf(s))));
  return [...EMPLOYERS[city], ...NATIONAL].filter((e) => rank(e) < 99).sort((a, b) => rank(a) - rank(b)).slice(0, 8);
}

// ---------- networking ----------

const A = (label: string, url: string): Link => ({ label, url });
const BY_CAREER: Record<string, Link[]> = {
  engineer: [A("Ontario Society of Professional Engineers (OSPE)", "https://ospe.on.ca")],
  "engineering-technologist": [A("Ontario Society of Professional Engineers (OSPE)", "https://ospe.on.ca")],
  "registered-nurse": [A("Registered Nurses' Association of Ontario (RNAO)", "https://rnao.ca")],
  lawyer: [A("Ontario Bar Association", "https://www.oba.org")],
  paralegal: [A("Ontario Bar Association", "https://www.oba.org")],
  accountant: [A("CPA Ontario", "https://www.cpaontario.ca")],
  "investment-banker": [A("CFA Society Toronto", "https://www.cfatoronto.ca")],
  "financial-advisor": [A("CFA Society Toronto", "https://www.cfatoronto.ca")],
  "hr-specialist": [A("Human Resources Professionals Association (HRPA)", "https://www.hrpa.ca")],
  pharmacist: [A("Ontario Pharmacists Association", "https://www.opatoday.com")],
  "pharmacy-technician": [A("Ontario Pharmacists Association", "https://www.opatoday.com")],
  dentist: [A("Ontario Dental Association", "https://www.oda.ca")],
  physician: [A("Ontario Medical Association", "https://www.oma.org")],
  physiotherapist: [A("Ontario Physiotherapy Association", "https://opa.on.ca")],
  "mental-health": [A("Ontario Psychological Association", "https://www.psych.on.ca")],
  teacher: [A("Elementary Teachers' Federation of Ontario", "https://www.etfo.ca")],
  ece: [A("Association of Early Childhood Educators Ontario (AECEO)", "https://www.aeceo.ca")],
  "social-worker": [A("Ontario Association of Social Workers", "https://www.oasw.org")],
  "graphic-designer": [A("Association of Registered Graphic Designers (RGD)", "https://www.rgd.ca")],
  "ux-designer": [A("Association of Registered Graphic Designers (RGD)", "https://www.rgd.ca")],
  "truck-driver": [A("Ontario Trucking Association", "https://ontruck.org")],
  "supply-chain": [A("Supply Chain Canada", "https://www.supplychaincanada.com")],
  "digital-marketer": [A("Canadian Marketing Association", "https://thecma.ca")],
  "cook-chef": [A("Ontario Restaurant Hotel & Motel Association", "https://www.orhma.com")],
};
const TECH = new Set(["software-developer", "it-support", "cybersecurity-analyst", "data-analyst", "ux-designer", "digital-marketer"]);

export function networkFor(c: Career, city: CityId): Link[] {
  const out = [...(BY_CAREER[c.id] ?? [])];
  if (TECH.has(c.id)) out.push(city === "london" ? A("TechAlliance (London tech community)", "https://techalliance.ca") : A("TechTO (Toronto tech community)", "https://techto.org"));
  out.push(city === "london" ? A("London Chamber of Commerce events", "https://www.londonchamber.com") : A("Toronto Region Board of Trade events", "https://www.bot.com"));
  out.push(A(`Meetups about ${c.jobBank} near ${city === "london" ? "London" : "Toronto"}`, meetupUrl(c.jobBank, city)));
  return out;
}

// ---------- one-tap searches ----------

const PLACE: Record<CityId, { linkedin: string; short: string; meetup: string }> = {
  london: { linkedin: "London, Ontario, Canada", short: "London, ON", meetup: "ca--on--London" },
  toronto: { linkedin: "Toronto, Ontario, Canada", short: "Toronto, ON", meetup: "ca--on--Toronto" },
};
const q = encodeURIComponent;

export function meetupUrl(term: string, city: CityId) {
  return `https://www.meetup.com/find/?keywords=${q(term)}&location=${PLACE[city].meetup}`;
}

export function searchesFor(c: Career, city: CityId): { label: string; url: string; note: string }[] {
  const term = c.jobBank;
  const p = PLACE[city];
  const school = c.schools?.find((s) => s.where.toLowerCase() === (city === "london" ? "london" : "toronto")) ?? c.schools?.[0];
  return [
    { label: "Jobs on LinkedIn", url: `https://www.linkedin.com/jobs/search/?keywords=${q(term)}&location=${q(p.linkedin)}`, note: `${term} jobs in ${p.short}` },
    { label: "People doing this job", url: `https://www.linkedin.com/search/results/people/?keywords=${q(`${term} ${p.short.split(",")[0]}`)}`, note: "Find someone to ask for a coffee chat" },
    ...(school ? [{ label: `${school.name} grads`, url: `https://www.linkedin.com/search/results/people/?keywords=${q(`${term} ${school.name}`)}`, note: "People from that school in this field" }] : []),
    { label: "Job Bank", url: `https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${q(term)}&locationstring=${q(p.short)}`, note: "Government of Canada job board" },
    { label: "Indeed", url: `https://ca.indeed.com/jobs?q=${q(term)}&l=${q(p.short)}`, note: `${term} jobs in ${p.short}` },
  ];
}

// ---------- deadlines ----------

export interface Deadline { what: string; when: string; link: Link }

const OUAC = A("OUAC key dates", "https://www.ouac.on.ca/guide/undergrad-dates/");
const COLLEGES = A("ontariocolleges.ca dates", "https://www.ontariocolleges.ca/en/applying/important-dates");

export function deadlinesFor(c: Career): Deadline[] {
  if (c.id === "physician") return [
    { what: "Ontario medical schools (OMSAS)", when: "October 1 each fall, a strict deadline (October 1, 2026 for 2027 entry)", link: A("OMSAS key dates", "https://www.ouac.on.ca/guide/omsas-dates/") },
    { what: "Your undergraduate degree first (OUAC)", when: "January 15, 2027 for fall 2027 (Ontario high school students)", link: OUAC },
  ];
  if (c.id === "lawyer") return [
    { what: "Ontario law schools (OLSAS)", when: "November 1 each fall (November 1, 2026 for 2027 entry)", link: A("OLSAS key dates", "https://www.ouac.on.ca/guide/olsas-dates/") },
    { what: "Your undergraduate degree first (OUAC)", when: "January 15, 2027 for fall 2027 (Ontario high school students)", link: OUAC },
  ];
  const out: Deadline[] = [];
  if (c.route === "university") out.push({ what: "Ontario universities (OUAC)", when: "January 15, 2027 for fall 2027 (Ontario high school students; others: each school's own date)", link: OUAC });
  if (c.route === "college" || c.route === "apprenticeship" || c.route === "short")
    out.push({ what: "Ontario colleges", when: "February 1, 2027 for equal consideration for fall 2027; many programs take applications after that until full", link: COLLEGES });
  return out;
}

// ---------- coffee chat ----------

export function coffeeChat(c: Career) {
  return `Hi [name], I'm exploring a career as a ${c.title.replace(/ \(.*\)$/, "").toLowerCase()} and your path really stood out to me. Would you be open to a 15-minute call or coffee in the next few weeks? I'd love to hear what you wish you'd known when you were starting out. Totally understand if you're busy. Thanks either way!`;
}
