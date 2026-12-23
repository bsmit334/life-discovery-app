// Adult rec leagues in Toronto (with Mississauga and nearby) and London. This file is the source of
// truth: rows are seeded once so a league can be saved, planned and searched like any listing, and
// refineLeague() lays these facts over the row whenever it's read, so an edit here needs no re-seed.
//
// Every fact comes from the league's own page, read on LEAGUES_CHECKED. We say nothing about fees or
// sign-up deadlines because they change every season: the "Sign up" button goes to the page that has them.
// To add a league: open its official page, fill in only what it says, and pick a photo of that sport.
import type { CityId } from "./cities";
import type { Database } from "./db";
import { unsplash } from "./photos";
import { insertActivities } from "./repo";
import type { Activity } from "./types";

export const LEAGUES_CHECKED = "December 22, 2026";

export const LEAGUE_SPORTS = [
  { id: "hockey", label: "Hockey" },
  { id: "basketball", label: "Basketball" },
  { id: "volleyball", label: "Volleyball" },
  { id: "soccer", label: "Soccer" },
  { id: "softball", label: "Softball" },
  { id: "ball-hockey", label: "Ball & floor hockey" },
  { id: "dodgeball", label: "Dodgeball" },
  { id: "pickleball", label: "Pickleball" },
  { id: "flag-football", label: "Flag football" },
  { id: "ultimate", label: "Ultimate" },
  { id: "curling", label: "Curling" },
  { id: "badminton", label: "Badminton" },
  { id: "tennis", label: "Tennis & squash" },
  { id: "kickball", label: "Kickball" },
  { id: "lacrosse", label: "Lacrosse" },
] as const;
export type LeagueSport = (typeof LEAGUE_SPORTS)[number]["id"];
export const sportLabel = (id: LeagueSport) => LEAGUE_SPORTS.find((s) => s.id === id)!.label;

/** Every photo was looked at and shows that sport. A few per sport, so neighbours don't repeat. */
const PHOTOS = {
  hockey: ["1549598145-86b354509082", "1486128105845-91daff43f404", "1545471977-94cac22e71ed", "1580748141549-71748dbe0bdc"],
  basketball: ["1505666287802-931dc83948e9", "1639843091936-bb5fca7b5684", "1608245449230-4ac19066d2d0", "1546519638-68e109498ffc"],
  volleyball: ["1547347298-4074fc3086f0", "1666901356149-93f2eb3ba5a2"],
  beach: ["1729564615215-9df5ef19b971"],
  soccer: ["1630420598913-44208d36f9af", "1774798154084-c2b861d8581d", "1770237711068-6aebf8e5d591"],
  softball: ["1774285712704-a0033f95950f", "1651329006282-d20e78a0216e", "1774748648820-f6b9184a34f9"],
  floor: ["1575367725568-fa703267a526"],
  dodgeball: ["1631801751858-9f4f5a2fbdb4", "1593786930094-d5c8164ac771", "1593786930307-3f51636b75c6"],
  pickleball: ["1737476997205-b3336182f215", "1756477558468-b3e485757470"],
  flag: ["1772515111367-ad324758a976"],
  ultimate: ["1591337819702-5c21810edd47", "1786149234735-7d71cc810e97"],
  curling: ["1576720488416-cb0dc4735870"],
} as const;

export interface League {
  /** lg_ is London, tor_lg_ is Toronto; other ids are listings we already had, corrected here. */
  id: string;
  name: string;
  summary: string;
  sports: LeagueSport[];
  /** Towns and districts it plays in, as filters. */
  areas: string[];
  /** One person can sign up and be put on a team. False: teams only, or the page doesn't say. */
  solo: boolean;
  /** Where and which nights, when the league says so. */
  where?: string;
  ages?: string;
  /** Who it's for or who runs it, when that's the point: "Beginners welcome", "City-run", "LGBTQ+". */
  notes?: string[];
  begin?: string;
  signup: string;
  photo: string;
  /** Only for leagues that play in one place. */
  address?: string; lat?: number; lng?: number;
}

const GTA_ALL = ["Toronto", "Mississauga", "Brampton", "Vaughan", "Markham", "Durham"];

export const LEAGUES: League[] = [
  // ---------- Toronto and nearby ----------
  {
    id: "tor_tssc", name: "JAM Sports (was Toronto Sport & Social Club)",
    summary: "An easy place to start: more than a dozen sports in co-ed leagues, from beach volleyball and dodgeball to curling, dragon boat and innertube water polo. Sign up alone, with a few friends or as a full team.",
    sports: ["volleyball", "basketball", "soccer", "softball", "dodgeball", "ball-hockey", "pickleball", "flag-football", "ultimate", "curling", "tennis", "kickball"],
    areas: GTA_ALL, solo: true,
    begin: "Pick a sport and a night, then choose to join on your own, with friends or as a team",
    signup: "https://jamsports.com/discover/toronto", photo: PHOTOS.beach[0],
  },
  {
    id: "tor_lg_brodie", name: "Brodie Rec League",
    summary: "Adult basketball run like the real thing: referees, a jersey and filmed games over a 12-week season, four seasons a year. Levels run from beginner to competitive, with co-ed and 35+ divisions in some spots.",
    sports: ["basketball"], areas: ["Toronto", "Mississauga", "Brampton", "Vaughan", "Markham", "Oakville"], solo: true, notes: ["Beginners welcome"],
    where: "Downtown at TMU Kerr Hall (Sundays), Hoopdome in Downsview (Mondays and Wednesdays), Mississauga at 6750 Mississauga Rd (Mondays), plus Vaughan, Markham, Oakville and the Brampton border",
    begin: "Join as a free agent and they place you on a team, or sign up as a captain",
    signup: "https://www.brodierec.com/regions/greater-toronto", photo: PHOTOS.basketball[0],
  },
  {
    id: "tor_lg_ashl", name: "Adult Safe Hockey League (ASHL) by Canlan Sports",
    summary: "Adult hockey at rinks across the region. Skill levels run from A to E, with men's, women's and all-gender divisions and age groups up to 50+. The winter season runs September to April.",
    sports: ["hockey"], areas: ["Toronto", "Etobicoke", "North York", "Scarborough", "Mississauga", "Oakville", "Durham"], solo: true, ages: "18+", notes: ["Women's league"],
    where: "Rinks in Etobicoke, York, Scarborough, Oakville and Oshawa, and Sundays at Iceland Arena in Mississauga",
    begin: "No team? Use the individual sign-up and pick your closest rink",
    signup: "https://www.ashl.ca/individuals/", photo: PHOTOS.hockey[0],
  },
  {
    id: "tor_lg_lug-toronto", name: "LUG Sports Toronto",
    summary: "Leagues for students and adults: hockey first, then softball, flag football, soccer, pickleball and more depending on the season. There are college hockey leagues and 21+ adult divisions.",
    sports: ["hockey", "softball", "flag-football", "soccer", "pickleball", "lacrosse", "ball-hockey"], areas: ["Toronto"], solo: true,
    begin: "Join with a team, a small group, or alone as a free agent where the league allows it",
    signup: "https://www.lugsports.com/toronto", photo: PHOTOS.hockey[1],
  },
  {
    id: "tor_lg_lug-mississauga", name: "LUG Sports Mississauga",
    summary: "The Mississauga side of LUG: men's and women's hockey for students and adults, plus softball, flag football, pickleball, soccer and lacrosse depending on the season.",
    sports: ["hockey", "softball", "flag-football", "soccer", "pickleball", "lacrosse"], areas: ["Mississauga"], solo: true,
    begin: "Join with a team, a small group, or alone as a free agent where the league allows it",
    signup: "https://www.lugsports.com/mississauga", photo: PHOTOS.hockey[3],
  },
  {
    id: "tor_lg_average-joe", name: "Average Joe Sports Club",
    summary: "Local leagues west of Toronto: basketball, volleyball, dodgeball, flag football, soccer, pickleball and even indoor golf. A good first stop if you live in Mississauga and don't want to drive downtown.",
    sports: ["basketball", "volleyball", "dodgeball", "flag-football", "soccer", "pickleball"], areas: ["Mississauga", "Etobicoke", "Brampton", "Oakville", "Milton"], solo: true, ages: "18+",
    signup: "https://www.averagejoesports.ca/sports-leagues-mississauga", photo: PHOTOS.dodgeball[0],
  },
  {
    id: "tor_lg_mississauga-soccer", name: "City of Mississauga Adult Soccer League",
    summary: "Indoor soccer run by the City at the Mississauga Sports and Entertainment Centre, with men's, women's and co-ed divisions. You can register as a team or by yourself.",
    sports: ["soccer"], areas: ["Mississauga"], solo: true, ages: "18+", notes: ["City-run"],
    signup: "https://www.mississauga.ca/recreation-and-sports/sports-and-activities/adult-soccer-league/", photo: PHOTOS.soccer[0],
  },
  {
    id: "tor_lg_brampton-city", name: "Brampton Sports League",
    summary: "The City of Brampton's own adult leagues: ball hockey, pickleball, volleyball, badminton, flag football, touch rugby and basketball. Free agents are welcome.",
    sports: ["ball-hockey", "pickleball", "volleyball", "badminton", "flag-football", "basketball"], areas: ["Brampton"], solo: true, ages: "18+", notes: ["City-run"],
    signup: "https://www.brampton.ca/sportsleague", photo: PHOTOS.pickleball[1],
  },
  {
    id: "tor_lg_oakville-town", name: "Town of Oakville rec leagues",
    summary: "Town-run leagues for adults in basketball, hockey, pickleball and volleyball. Hockey has a developmental level and takes individual sign-ups.",
    sports: ["hockey", "basketball", "pickleball", "volleyball"], areas: ["Oakville"], solo: true, ages: "18+", notes: ["City-run"],
    begin: "Hockey takes players without a team; check the page for how the other sports work",
    signup: "https://www.oakville.ca/parks-recreation-culture/programs-activities/sports-leagues-tournaments/", photo: PHOTOS.volleyball[1],
  },
  {
    id: "tor_lg_true-north", name: "True North Hockey",
    summary: "Adult hockey in Toronto and Brampton for all levels. There's a beginner program that needs no experience (lessons first, then games), a rookie league, and a women's league on Wednesdays at The Rinx.",
    sports: ["hockey"], areas: ["Toronto", "Brampton"], solo: true, notes: ["Beginners welcome", "Women's league"],
    where: "The Rinx, Ford Performance Centre and Mattamy Athletic Centre in Toronto, and CAA Centre in Brampton",
    signup: "https://www.truenorthhockey.com/SignUp/RegistrationInfo", photo: PHOTOS.hockey[2],
  },
  {
    id: "tor_lg_dmhl", name: "DMHL downtown hockey",
    summary: "Adult hockey downtown, at Mattamy Athletic Centre, Upper Canada College and St. Michael's arena. Players without a team can register, and there's a summer season as well as winter.",
    sports: ["hockey"], areas: ["Toronto"], solo: true,
    signup: "https://www.dmhl.ca/", photo: PHOTOS.hockey[3],
  },
  {
    id: "tor_spot_cd6efa2905e24564", name: "Greater Toronto Ball Hockey League",
    summary: "Ball hockey in running shoes, no skating needed. Men's, women's and co-ed divisions, with games in Downsview, Scarborough, King City and Oshawa.",
    sports: ["ball-hockey"], areas: ["Toronto", "North York", "Scarborough", "Durham"], solo: true, ages: "18+",
    signup: "https://www.greatertorontobhl.com/", photo: PHOTOS.floor[0],
    address: "75 Carl Hall Rd, Toronto, ON", lat: 43.74671, lng: -79.47396,
  },
  {
    id: "tor_lg_trsl", name: "Toronto Recreational Sports League (TRSL)",
    summary: "Basketball, volleyball, indoor soccer, dodgeball, floor hockey, curling and pickleball in midtown. Every league takes people signing up alone.",
    sports: ["basketball", "volleyball", "soccer", "dodgeball", "ball-hockey", "curling", "pickleball"], areas: ["Toronto"], solo: true, ages: "18+", where: "Midtown, around Yonge and Eglinton",
    signup: "https://www.trsl.ca/", photo: PHOTOS.dodgeball[1],
  },
  {
    id: "tor_lg_xtsc", name: "XTSC (Extreme Toronto Sports Club)",
    summary: "Refereed leagues in turf soccer, volleyball, basketball and floor hockey, with free agent spots if you don't have a team.",
    sports: ["soccer", "volleyball", "basketball", "ball-hockey"], areas: ["Toronto", "Scarborough"], solo: true,
    where: "Soccer at Lamport Stadium and Scarborough MetroDome, volleyball at Palmerston, basketball at Harbord Collegiate",
    signup: "https://www.xtsc.ca/xtsc-registration/", photo: PHOTOS.soccer[1],
  },
  {
    id: "tor_lg_courtsight", name: "Courtsight basketball leagues",
    summary: "Men's and women's basketball at four skill levels, across the city and the suburbs. Free agents are placed on teams.",
    sports: ["basketball"], areas: ["Toronto", "North York", "Mississauga", "Markham", "Milton"], solo: true, notes: ["Women's league"],
    signup: "https://www.courtsight.ca/", photo: PHOTOS.basketball[1],
  },
  {
    id: "tor_lg_tcbl", name: "TCBL basketball",
    summary: "Toronto basketball league with filmed games on Mondays, Thursdays, Saturdays and Sundays. Bring a team or register as a free agent.",
    sports: ["basketball"], areas: ["Toronto"], solo: true,
    signup: "https://tcbl.ca/", photo: PHOTOS.basketball[2],
  },
  {
    id: "tor_lg_fitsports", name: "Fitsports",
    summary: "Basketball, volleyball and softball leagues in Mississauga and Brampton, with room for free agents.",
    sports: ["basketball", "volleyball", "softball"], areas: ["Mississauga", "Brampton"], solo: true, ages: "18+",
    signup: "https://fitsports.ca/", photo: PHOTOS.basketball[3],
  },
  {
    id: "tor_lg_rally", name: "Rally Sports & Leisure Club",
    summary: "Social leagues in kickball, softball, volleyball, pickleball, dodgeball, flag football and soccer. Come alone or bring your team.",
    sports: ["kickball", "softball", "volleyball", "pickleball", "dodgeball", "flag-football", "soccer"], areas: ["Toronto"], solo: true,
    signup: "https://rallysportsandleisure.com/", photo: PHOTOS.flag[0],
  },
  {
    id: "tor_lg_off-limit", name: "Off Limit Sports",
    summary: "Volleyball, pickleball and trampoline dodgeball leagues in Toronto, Etobicoke and Mississauga.",
    sports: ["volleyball", "pickleball", "dodgeball"], areas: ["Toronto", "Etobicoke", "Mississauga"], solo: false,
    begin: "Check their league page for how to join without a full team",
    signup: "https://www.offlimitsports.com/leagues", photo: PHOTOS.pickleball[0],
  },
  {
    id: "tor_lg_ultimate", name: "Toronto Ultimate Club",
    summary: "Ultimate frisbee all year, indoors and out. New players can join a hat league: everyone signs up alone and gets sorted into even teams. You'll need a club membership.",
    sports: ["ultimate"], areas: ["Toronto"], solo: true, ages: "18+", notes: ["Beginners welcome"],
    begin: "Look for a hat league, which is made for people without a team",
    signup: "https://www.tuc.org/new-players/how-register", photo: PHOTOS.ultimate[0],
  },
  {
    id: "tor_lg_mississauga-slo-pitch", name: "Mississauga Slo-Pitch",
    summary: "Co-ed slo-pitch in Mississauga since 1995. Sign up with a team or by yourself.",
    sports: ["softball"], areas: ["Mississauga"], solo: true,
    signup: "https://www.mississaugaslopitch.com/", photo: PHOTOS.softball[0],
  },
  {
    id: "tor_lg_mmrsl", name: "Mississauga Mixed Recreational Slo-Pitch League",
    summary: "Community co-ed slo-pitch in Mississauga. New members register on their own and are placed on a team when there's room.",
    sports: ["softball"], areas: ["Mississauga"], solo: true,
    signup: "https://mmrsl.com/registration/", photo: PHOTOS.softball[1],
  },
  {
    id: "tor_lg_mens-slo-pitch", name: "Mississauga Men's Slo-Pitch",
    summary: "A men's league with games on Tuesdays, Wednesdays and Thursdays. It's organized by team, so email them if you're looking for one.",
    sports: ["softball"], areas: ["Mississauga"], solo: false,
    begin: "Email the league and ask which teams need players",
    signup: "https://leagues.teamlinkt.com/mmspl1973", photo: PHOTOS.softball[2],
  },
  {
    id: "tor_lg_pcvc", name: "PCVC volleyball",
    summary: "A community volleyball club that plays Thursdays in south Mississauga. New players come to a tryout in late summer.",
    sports: ["volleyball"], areas: ["Mississauga"], solo: true, ages: "19+",
    begin: "Watch their site for the late-summer tryout date",
    signup: "https://www.pcvc.ca/", photo: PHOTOS.volleyball[0],
  },
  {
    id: "tor_lg_dixie-curling", name: "Dixie Curling Centre",
    summary: "A Mississauga curling club with learn-to-curl sessions and a novice league, so you can start from zero.",
    sports: ["curling"], areas: ["Mississauga"], solo: true, notes: ["Beginners welcome"],
    begin: "Start with learn-to-curl, then move to the novice league",
    signup: "https://dixiecurling.ca/", photo: PHOTOS.curling[0],
    address: "3071 Palstan Rd, Mississauga, ON", lat: 43.60606, lng: -79.59127,
  },
  {
    id: "tor_lg_tsvl", name: "Toronto Spartan Volleyball League (TSVL)",
    summary: "A non-profit volleyball league for the LGBTQ2S+ community. The Recreational division takes people one at a time and makes the teams for you.",
    sports: ["volleyball"], areas: ["Toronto"], solo: true, notes: ["LGBTQ+"],
    signup: "https://www.tsvl.org/recreational-2/", photo: PHOTOS.volleyball[1],
  },
  {
    id: "tor_lg_downtown-soccer", name: "Downtown Soccer Toronto",
    summary: "Soccer for 2SLGBTQIA+ players and friends. All skill levels, outdoors from May to September and indoors the rest of the year. It fills up, so expect a waitlist.",
    sports: ["soccer"], areas: ["Toronto"], solo: true, notes: ["LGBTQ+"],
    begin: "Add yourself to their information list to hear when spots open",
    signup: "https://www.downtownsoccertoronto.org/", photo: PHOTOS.soccer[2],
  },
  {
    id: "tor_lg_queer-dodgeball", name: "Queer Dodgeball Toronto",
    summary: "Monday night dodgeball with individual sign-up in fall and winter.",
    sports: ["dodgeball"], areas: ["Toronto"], solo: true, notes: ["LGBTQ+"],
    signup: "https://queerdodgeball.ca/", photo: PHOTOS.dodgeball[2],
  },
  {
    id: "tor_lg_notso-amazon", name: "Notso Amazon Softball League",
    summary: "Community softball for queer women, trans and non-binary players.",
    sports: ["softball"], areas: ["Toronto"], solo: false, notes: ["LGBTQ+"],
    begin: "Check their page for how new players and teams join",
    signup: "https://nasl.leagueapps.com/", photo: PHOTOS.softball[1],
  },
  {
    id: "tor_lg_bloor-street", name: "Bloor Street Sports",
    summary: "West end leagues with a focus on women's sport: women's dodgeball, floor hockey, soccer and softball, plus co-ed dodgeball.",
    sports: ["dodgeball", "ball-hockey", "soccer", "softball"], areas: ["Toronto"], solo: false, notes: ["Women's league"],
    begin: "Check their page for how to join without a full team",
    signup: "https://leagues.teamlinkt.com/bloorstreetsports/Home", photo: PHOTOS.dodgeball[1],
  },
  {
    id: "tor_lg_sandsharks", name: "Toronto Sandsharks beach volleyball",
    summary: "LGBTQ+ beach volleyball at Ashbridges Bay from May to September, with drop-in play.",
    sports: ["volleyball"], areas: ["Toronto"], solo: true, notes: ["LGBTQ+"], where: "Ashbridges Bay, summer only",
    signup: "https://www.sandsharks.ca/", photo: PHOTOS.beach[0],
  },
  // ---------- London ----------
  {
    id: "ldn_fcssc", name: "Forest City Sport & Social Club",
    summary: "Social leagues in volleyball, basketball, soccer, flag football, ultimate, curling, softball, ball hockey, dodgeball, pickleball and more. Sign up alone and they'll find you a team. Rookies programs teach the basics first.",
    sports: ["volleyball", "basketball", "soccer", "flag-football", "ultimate", "curling", "softball", "ball-hockey", "dodgeball", "pickleball"], areas: ["London"], solo: true, ages: "19+", notes: ["Beginners welcome"],
    begin: "New to the sport? Look for a Rookies program",
    signup: "https://www.forestcityssc.ca/leagues", photo: PHOTOS.dodgeball[0],
  },
  {
    id: "lg_brodie-london", name: "Brodie Rec League London",
    summary: "Sunday basketball with referees, a jersey and filmed games. Seasons run 12 weeks, four times a year.",
    sports: ["basketball"], areas: ["London"], solo: true, where: "Sundays at Carling Heights Optimist Community Centre",
    begin: "Join as a free agent and they place you on a team, or sign up as a captain",
    signup: "https://www.brodierec.com/locations/london-ontario", photo: PHOTOS.basketball[0],
    address: "656 Elizabeth St, London, ON", lat: 42.99839, lng: -81.22952,
  },
  {
    id: "lg_lug-london", name: "LUG Sports London",
    summary: "Men's and women's hockey for students and adults, plus softball, flag football, pickleball, soccer, lacrosse and ball hockey depending on the season.",
    sports: ["hockey", "softball", "flag-football", "soccer", "pickleball", "lacrosse", "ball-hockey"], areas: ["London"], solo: true,
    begin: "Join with a team, a small group, or alone as a free agent where the league allows it",
    signup: "https://www.lugsports.com/london", photo: PHOTOS.hockey[1],
  },
  {
    id: "lg_jffhl", name: "Just For Fun Hockey League (JFFHL)",
    summary: "Non-contact hockey for all skill levels, a lot like organized pickup: rosters are shuffled every week and you only pay for the games you play. You need basic skating.",
    sports: ["hockey"], areas: ["London"], solo: true,
    begin: "Sign up alone; there are no set teams",
    signup: "https://jffhl.com/", photo: PHOTOS.hockey[0],
  },
  {
    id: "lg_london-sports-park", name: "London Sports Park hockey",
    summary: "Men's and women's rec hockey leagues at the rink on Brookside Street.",
    sports: ["hockey"], areas: ["London"], solo: false, notes: ["Women's league"],
    begin: "Ask them which teams have room if you're on your own",
    signup: "https://londonsportspark.com/", photo: PHOTOS.hockey[2],
    address: "99 Brookside St, London, ON", lat: 42.97019, lng: -81.22686,
  },
  {
    id: "lg_summit", name: "Summit Sports",
    summary: "More competitive volleyball and basketball with officials at every game. Individuals can register.",
    sports: ["volleyball", "basketball"], areas: ["London"], solo: true, ages: "18+",
    signup: "https://www.playwithsummit.ca/leagues", photo: PHOTOS.volleyball[0],
  },
  {
    id: "lg_ball-hockey", name: "London Ball Hockey League",
    summary: "Men's, women's and co-ed ball hockey at Carling arena from May to August. No skating needed, and you can register alone.",
    sports: ["ball-hockey"], areas: ["London"], solo: true, ages: "18+",
    signup: "https://ballhockeylondon.com/londonballhockeyleague/REGISTRATIONINFORMATION", photo: PHOTOS.floor[0],
  },
  {
    id: "lg_bhi", name: "Ball Hockey International London",
    summary: "Indoor ball hockey leagues on Clarke Road.",
    sports: ["ball-hockey"], areas: ["London"], solo: false, where: "17B Clarke Rd",
    begin: "Ask them which teams have room if you're on your own",
    signup: "https://london.ballhockeyinternational.ca/", photo: PHOTOS.floor[0],
  },
  {
    id: "lg_ultimate", name: "London Ultimate Club",
    summary: "Non-profit ultimate frisbee leagues. Hat leagues are made for people signing up alone: everyone is sorted into even teams.",
    sports: ["ultimate"], areas: ["London"], solo: true,
    begin: "Look for a hat league, which is made for people without a team",
    signup: "https://www.londonultimate.ca/", photo: PHOTOS.ultimate[0],
  },
  {
    id: "lg_ffeff", name: "FFEFF flag football",
    summary: "Co-ed 7 on 7 flag football. Sign up as a team or by yourself.",
    sports: ["flag-football"], areas: ["London"], solo: true,
    signup: "https://ffeff.ca/", photo: PHOTOS.flag[0],
  },
  {
    id: "lg_east-london-soccer", name: "East London Soccer Club adult leagues",
    summary: "Outdoor community soccer at Ted Early field, starting in May: men on Sundays, women on Fridays.",
    sports: ["soccer"], areas: ["London"], solo: false, notes: ["Women's league"],
    begin: "Contact the club if you need a team",
    signup: "https://eastlondonsoccer.ca/divisions/", photo: PHOTOS.soccer[2],
  },
  {
    id: "spot_78b808fe9ff64df1", name: "London Curling Club",
    summary: "Curling from October to March, with learn-to-curl on Mondays for complete beginners.",
    sports: ["curling"], areas: ["London"], solo: true, notes: ["Beginners welcome"],
    begin: "Start with a Monday learn-to-curl session",
    signup: "https://londoncurling.ca/", photo: PHOTOS.curling[0],
    address: "377 Lyle St, London, ON", lat: 42.98883, lng: -81.22881,
  },
];

const BY_ID = new Map(LEAGUES.map((l) => [l.id, l]));
export const leagueById = (id: string) => BY_ID.get(id);
export const leagueCity = (l: League): CityId => (l.id.startsWith("tor_") ? "toronto" : "london");
export const leaguesIn = (city: CityId) => LEAGUES.filter((l) => leagueCity(l) === city);

export interface LeaguePick { sport?: string; area?: string; solo?: boolean }
export function filterLeagues(list: League[], p: LeaguePick): League[] {
  return list.filter((l) => (!p.sport || (l.sports as string[]).includes(p.sport)) && (!p.area || l.areas.includes(p.area)) && (!p.solo || l.solo));
}

/** Idea pages that lead to a league ("Curling", "Rec sports leagues"), and the sport to open the list on. */
const IDEA_SPORT: Record<string, LeagueSport | ""> = {
  "rec-sports-leagues-soccer-volleyball-dodgeball-s": "", "ultimate-frisbee": "ultimate", "beach-volleyball": "volleyball", "ball-hockey": "ball-hockey",
  "rec-ice-hockey-and-shinny": "hockey", curling: "curling", "flag-football": "flag-football",
};
/** Where "see the leagues" goes from a listing's page, or null when it has nothing to do with one. */
export function leaguesLink(id: string): { href: string; label: string } | null {
  if (BY_ID.has(id)) return { href: "/leagues", label: "Compare all rec leagues" };
  const sport = IDEA_SPORT[id.replace(/^(tor_)?idea_/, "")];
  if (sport === undefined || !/^(tor_)?idea_/.test(id)) return null;
  return sport ? { href: `/leagues?sport=${sport}`, label: `See ${sportLabel(sport).toLowerCase()} leagues` } : { href: "/leagues", label: "See rec leagues you can join" };
}

function leagueFacts(l: League): Partial<Activity> {
  const areas = l.areas.join(", ");
  return {
    title: l.name, summary: l.where ? `${l.summary} Plays: ${l.where}.` : l.summary,
    category: "movement", tags: ["rec-league", ...l.sports, "sports", "meet-people", ...(leagueCity(l) === "toronto" ? ["toronto"] : [])],
    costTier: 2, costText: "Fees on their site", timeText: "A few weeks to a full season", skillLevel: l.notes?.includes("Beginners welcome") ? "beginner" : "any",
    energy: "high", social: "social", location: l.address ?? areas, address: l.address, lat: l.lat, lng: l.lng,
    howToBegin: [
      l.begin ?? (l.solo ? "Sign up on your own and they put you on a team, or bring friends" : "Check their page for how to join"),
      `Open their sign-up page for this season's dates, fees and nights${l.ages ? ` (${l.ages})` : ""}`,
      "Save it to your Life Board so you don't miss the next season",
    ],
    bookingUrl: l.signup, website: l.signup, sourceUrl: l.signup, placeKind: "club",
    media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#164a3a,#4f9a6f)", url: unsplash(l.photo, 600, 1.25), large: unsplash(l.photo, 1100) },
  };
}

/** The checked facts, laid over whatever the stored row says. Runs last, so the checked photo stays in front. */
export function refineLeague(a: Activity): Activity {
  const l = BY_ID.get(a.id);
  return l ? { ...a, ...leagueFacts(l) } : a;
}

/** The leagues that are new listings; the others correct rows seeded by lib/london.ts, lib/toronto and lib/spots.ts. */
export const NEW_LEAGUES = LEAGUES.filter((l) => /^(tor_)?lg_/.test(l.id));
export function leagueActivities(): Activity[] {
  const createdAt = new Date().toISOString();
  return NEW_LEAGUES.map((l) => ({ id: l.id, permission: "listing", status: "published", isDemo: false, quality: 0.85, createdAt, ...leagueFacts(l) }) as Activity);
}

/** Adds any league not in the database yet. */
export async function seedLeagues(db: Database): Promise<boolean> {
  try {
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from activities where id = any($1::text[])", [NEW_LEAGUES.map((l) => l.id)]);
    if (n < NEW_LEAGUES.length) await db.transaction((tx) => insertActivities(tx, leagueActivities()));
    // tssc.ca now belongs to an IT company. Drop the old link so nothing fetches or shows it again.
    const jam = BY_ID.get("tor_tssc")!;
    await db.query("update activities set title = $2, summary = $3, website = $4, booking_url = $4, source_url = $4 where id = $1 and website like '%tssc.ca%'", [jam.id, jam.name, jam.summary, jam.signup]);
    return true;
  } catch (e) {
    console.error("seedLeagues", (e as Error).message);
    return false;
  }
}
