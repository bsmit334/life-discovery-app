// Every occupation in Canada's National Occupational Classification (NOC 2021 V1.0), the official list
// Statistics Canada and Job Bank use: 515 unit groups. Titles from Statistics Canada (Open Government
// Licence - Canada) via the NOC to O*NET crosswalk published by The Dais at TMU, which also gives the
// related US job titles shown as "also called". The second digit of a code is its TEER level (how much
// training it usually takes) and the first digit its broad category.
import NOC from "../data/noc.json";

export interface Occupation {
  code: string;
  title: string;
  also: string[];
  category: string;
  teer: number;
  careerId?: string; // our in-depth guide for this job, when there is one
}

export const NOC_CATEGORIES: Record<string, string> = {
  "0": "Management",
  "1": "Business, finance and administration",
  "2": "Science, engineering and tech",
  "3": "Health",
  "4": "Education, law, social and government",
  "5": "Art, culture, recreation and sport",
  "6": "Sales and service",
  "7": "Trades, transport and equipment",
  "8": "Natural resources and agriculture",
  "9": "Manufacturing and utilities",
};

export const TEER: Record<number, { short: string; what: string }> = {
  0: { short: "Management", what: "Usually years of experience in the field, often with a degree." },
  1: { short: "University degree", what: "Usually a bachelor's degree or higher." },
  2: { short: "College or apprenticeship (2+ years)", what: "A 2-to-3-year college diploma, an apprenticeship of 2 or more years, or supervisory experience." },
  3: { short: "College or apprenticeship (under 2 years)", what: "A college program or apprenticeship of less than 2 years, or 6+ months of on-the-job training." },
  4: { short: "High school + training", what: "High school and several weeks of on-the-job training." },
  5: { short: "Learn on the job", what: "Short work demonstration; no formal education needed." },
};

/** Our in-depth career guides, matched to their NOC unit group. */
const GUIDES: Record<string, string> = {
  "21232": "software-developer", "22221": "it-support", "21220": "cybersecurity-analyst", "21211": "data-analyst", "21233": "ux-designer",
  "11202": "digital-marketer", "72200": "electrician", "72300": "plumber", "72402": "hvac-technician", "72310": "carpenter",
  "72410": "auto-service-tech", "72106": "welder", "72400": "millwright", "31301": "registered-nurse", "32101": "practical-nurse",
  "33102": "psw", "32102": "paramedic", "32111": "dental-hygienist", "32124": "pharmacy-technician", "11100": "accountant",
  "11102": "financial-advisor", "11200": "hr-specialist", "63101": "real-estate-agent", "42200": "paralegal", "41101": "lawyer",
  "42100": "police-officer", "42101": "firefighter", "41220": "teacher", "42202": "ece", "41300": "social-worker",
  "52120": "graphic-designer", "63200": "cook-chef", "63210": "hairstylist", "73300": "truck-driver", "21300": "engineer",
  "22300": "engineering-technologist", "31102": "physician", "31110": "dentist", "31120": "pharmacist", "31202": "physiotherapist",
  "31200": "mental-health", "11101": "investment-banker", "11201": "management-consultant", "21200": "architect", "72600": "pilot",
  "44200": "armed-forces", "13201": "supply-chain", "53110": "photographer", "52110": "video-creator",
};

export const OCCUPATIONS: Occupation[] = (NOC as [string, string, string[]][]).map(([code, title, also]) => ({
  code, title, also, category: code[0], teer: Number(code[1]), careerId: GUIDES[code],
}));

export const guideNocs = () => GUIDES;
