// Guides and demo ideas are shared by every city, but some were written with London in mind
// (a London college, the London health unit, "where to run in London"). When someone browses
// Toronto, these swaps give the Toronto equivalent, and links for the other city are hidden.
// Listings that belong to one city (ids from lib/cities.ts) are never changed.
import { cityOfId, type CityId } from "./cities";
import type { Activity } from "./types";
import type { Guide } from "./guides/types";

type Swap = [from: string, to: string];
const TORONTO_TEXT: Swap[] = [
  ["(Fanshawe has many)", "(George Brown, Humber and Centennial have many)"],
  ["(Fanshawe or another college)", "(George Brown, Humber, Centennial or another college)"],
  ["City of London or Statistics Canada", "City of Toronto or Statistics Canada"],
  ["See the Middlesex-London Health Unit's program", "Pick a course from Ontario's approved list (Toronto Public Health accepts them)"],
  ["a Red Cross course in London", "a Red Cross course in Toronto"],
  ["City of London business licence", "City of Toronto business licence"],
  ["in London's suburbs", "in Toronto's suburbs"],
  ["around Western and Fanshawe", "around U of T, TMU and York"],
  ["near Western and Fanshawe", "near U of T, TMU and York"],
  ["Many London restaurants", "Many Toronto restaurants"],
  ["Student move-out season in London is huge", "Student move-out season in Toronto is huge"],
  ["the City of London's EnviroDepot and landfill rules", "the City of Toronto's Drop-off Depot and landfill rules"],
  ["(London, Western, Forest City)", "(neighbourhood names, the 6ix, local teams)"],
  ["Then go run Kiwanis parkrun on a Saturday.", "Then go run a free parkrun on a Saturday."],
  ["Where to run in London", "Where to run in Toronto"],
  ["Thames Valley Parkway: 40+ km of flat paved path along the river", "Martin Goodman Trail: flat paved path along the waterfront"],
  ["Springbank Park", "High Park"],
  ["Kiwanis Park parkrun: free timed 5K every Saturday at 9 a.m.", "parkrun: free timed 5Ks on Saturday mornings (find the closest at parkrun.ca)"],
  ["built for London's four seasons", "built for Toronto's four seasons"],
  ["London seasons", "Toronto seasons"],
  ["at a London menswear shop", "at a Toronto menswear shop"],
  ["In London, look for summer outdoor socials downtown", "In Toronto, look for summer outdoor socials"],
  ["London winters", "Toronto winters"],
  // Trip guides were written for flying out of London.
  ["Fly from Toronto Pearson (YYZ, about 2 h away) or Detroit (DTW, about 2 h 15 min). Detroit is often cheaper for US flights; you need a passport to cross by car.", "Fly from Toronto Pearson (YYZ); Billy Bishop (YTZ) downtown also has some US routes. You need a passport."],
  ["Fly from Toronto Pearson (YYZ). London's own airport (YXU) often has seasonal winter flights to sun spots, so check it first.", "Fly from Toronto Pearson (YYZ). Compare a few dates: midweek flights are often cheaper."],
  ["managed service providers in London", "managed service providers in Toronto"],
  ["DugOut Vintage at Covent Garden Market carries vintage sneakers.", "Vintage shops in Kensington Market often carry sneakers."],
];

type Link = { label: string; url: string };
const LONDON_LINK = /^(City of London|London |MLHU|Middlesex-London|Fanshawe)/;
const TORONTO_LINK = /^(City of Toronto|Toronto Public Health)/;
/** The Toronto page to show in place of a London-only one. */
const TORONTO_LINKS: Record<string, Link> = {
  "City of London business licences": { label: "City of Toronto: business licence types", url: "https://www.toronto.ca/services-payments/permits-licences-bylaws/find-licence-permit-types/" },
  "Fanshawe College": { label: "Ontario colleges: compare programs", url: "https://www.ontariocolleges.ca" },
  "MLHU Food Handler Certification": { label: "Ontario: approved food handler courses", url: "https://www.ontario.ca/page/food-handler-training-and-certification" },
};

const shared = (id: string) => cityOfId(id) === "any";

export function localText(s: string, city: CityId): string {
  if (city !== "toronto") return s;
  for (const [from, to] of TORONTO_TEXT) if (s.includes(from)) s = s.split(from).join(to);
  return s;
}

/** Links that fit the city being browsed: the other city's pages are dropped or swapped. */
export function localLinks<T extends Link>(id: string, links: T[], city: CityId): Link[] {
  if (!shared(id)) return links;
  const out: Link[] = [];
  for (const l of links) {
    if (city === "toronto" && LONDON_LINK.test(l.label)) { const t = TORONTO_LINKS[l.label]; if (t) out.push(t); continue; }
    if (city === "london" && TORONTO_LINK.test(l.label)) continue;
    out.push(l);
  }
  return [...new Map(out.map((l) => [l.url, l])).values()];
}

export function localizeGuide(g: Guide, city: CityId): Guide {
  if (!shared(g.id) || city !== "toronto") return { ...g, links: localLinks(g.id, g.links, city) };
  const t = (s: string) => localText(s, city);
  return {
    ...g,
    summary: t(g.summary),
    steps: g.steps.map(t),
    facts: g.facts.map(([k, v]) => [t(k), t(v)] as [string, string]),
    sections: g.sections.map((s) => ({ ...s, heading: t(s.heading), text: s.text && t(s.text), items: s.items?.map(t) })),
    links: localLinks(g.id, g.links, city),
  };
}

export function localizeActivity(a: Activity, city: CityId): Activity {
  if (!shared(a.id) || city !== "toronto") return a;
  // Demo ideas named a London area ("Downtown London"): in Toronto they have no fixed place.
  const location = a.location && /\bLondon\b/.test(a.location) ? undefined : a.location && localText(a.location, city);
  return { ...a, summary: localText(a.summary, city), howToBegin: a.howToBegin.map((s) => localText(s, city)), location };
}
