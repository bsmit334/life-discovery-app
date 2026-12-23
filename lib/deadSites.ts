// Web addresses that no longer work, and where the page lives now. Every listing's links pass through here when
// it is shown (refinePlace) and when restaurants load (withoutLostSites), so one line fixes every copy of a place.
// Checked one by one on Dec 23, 2026. Imports nothing, so any file can use it.

/** Addresses that now belong to someone else (gambling, a crypto wallet download, spam) or show an empty shell. */
const TAKEN_OVER = [
  "londonmusicclub.com", // crypto wallet download page
  "dundasplace.ca", // online casino
  "curryslondon.com", // gambling
  "londontabletennis.com", // online poker
  "italianschoollondon.com", // a stranger's empty web server
  "torontodistillery.ca", // unrelated blog
  "lsfrench.com", // gambling advert
  "lehc.ca", // blank new WordPress site
  "fastphoto.ca", // "coming soon" page
  "makkahrestaurant.com", "kiza.ca", // gambling
  "thenookcoffeehouse.com", // a café in Houston, Texas
  "placeweb.site", "placestars.com", // closed page builders that now send people to spam
];

/**
 * Addresses that don't exist any more, or whose page is gone. Only add one when the public name servers say
 * "no such name" or the page itself is missing. A site that is slow or refuses is left to the background check.
 */
const GONE = [
  "londonfringe.ca", "dolcettoristo.com", "eightcuisine.com", "mansontattoo2.ca", "fuhresturant.ca", "iriebiteslondon.com",
  "kingsbbq.ca", "dragonflybistro.ca", "novalisboarestaurant.ca", "santafelatingrill.com",
  "e3yogacollective.com", "swanstudiodance.com", "anthonysbodypiercing.com", "mcinnisflowers.ca",
  "argyleflowers.com", "sandysflowers.ca", "murreeflowers.com", "sewingsuperstore.com", "solclaypottery.ca",
  "thewoolboutique.com", "artfulstamper.com", "davidgguthrie.com", "thelondonvocalstudio.ca", "redguitar.ca",
  "titancustomguitars.com", "progressionbjj.com", "sutherlandstudioofdance.com", "hardcoretats.com",
  "evonasflowers.com", "jockshieldsdrivingschool.com", "londonacademyofdriving.com",
  "londonconcerttheatre.com", "scoresoriginal.com", "twinstreamsequestrian.com",
  "prospecthillcampground.com", "habitat.london.on.ca", "trembleysantiques.ca", "nuclearwinter.ca", "stmaryswinemaking.ca",
  "mundajiujitsu.ca", "bikramyogalondoncentre.com", "soulshineyogastudio.ca",
  "tulayogawellness.ca", "londonrowingclub.on.ca", "azoresculturalcentre.com", "forestofflowerswharncliffe.com",
  "canoewater.ca", "mylosrestaurant.com", "flowx.bigcartel.com", "mstartkd.com", "avfrc.com",
  "jyugoyasushi.ca", "pizzanorth.ca", "andreatella.com", "foxandjohnspub.ca", "jrsweets.ca", "saborpacifico.ca",
  "thegrandtrunkto.com", "paninipit.ca", "backdoorchicken.ca", "greenbeltgallery.com", "bukvastore.ca", "beadworksjo.com",
  "neotokyo.ca", // shows a database error
  "business.site", // Google closed every free business.site page
];

/** Pages that moved. Written without "www." and without a slash at the end. */
const MOVED: Record<string, string> = {
  "themockingbird.ca": "https://themockingbird.ca/", // the "www." version doesn't exist
  "imperialhobbies.com": "https://imperialhobbies.com/", // same
  "goderich.ca/en/stay-and-play/beaches.aspx": "https://www.goderich.ca/recreation-culture/beaches-and-waterfront/",
  "grandriver.ca/elora-gorge": "https://www.grandriver.ca/outdoor-recreation/conservation-areas/elora-gorge/",
  "cntower.ca/plan-your-visit/attractions/edgewalk": "https://www.cntower.ca/edgewalk",
  "conservationhalton.ca/park/rattlesnake-point": "https://www.conservationhalton.ca/parks/rattlesnake-point/",
  "healthunit.com/food-handler-certification-program": "https://www.healthunit.com/businesses/food-businesses/food-handler-certification/",
  "londontourism.ca/events/home-county-50": "https://homecounty.ca/",
  "londontourism.ca/events/london-comic-con-2026": "https://londoncomiccon.ca/",
  "londontourism.ca/events/london-pokmon-and-tcg-show": "https://collectorshows.ca/shows/",
  "londontourism.ca/events/venuexvenue-2025": "https://venuexvenue.com/schedule/",
  "coventmarket.com/event/the-skating-rink": "https://london.ca/living-london/recreation/skating/outdoor-skating-rinks",
  "eventbrite.ca/e/hutton-house-8-week-community-wheel-throwing-class-tickets-1096451047599": "https://huttonhouse.com/programs/",
  "tonyspizza.ca/home.html": "https://www.tonyspizza.ca/",
  "catfishcreek.ca/conservation_archie": "https://www.catfishcreek.ca/",
  "ontarioparks.com/english/tril.html": "https://www.ontarioparks.ca/park/trilliumwoods",
};

const BAD_HOSTS = new Set([...TAKEN_OVER, ...GONE]);

// What the background website check found (lib/lostSites.ts), on top of the hand-checked lists above.
let found = { hosts: new Set<string>(), pages: new Set<string>() };
const hostOf = (u: URL) => u.hostname.toLowerCase().replace(/^www\./, "");
const pageOf = (u: URL) => `${hostOf(u)}${u.pathname}`.replace(/\/+$/, "").toLowerCase();
const parse = (url: string): URL | null => { try { return new URL(/^https?:/i.test(url) ? url : `https://${url}`); } catch { return null; } };

/** `gone`: sites whose address no longer exists. `taken`: pages now showing gambling or a "for sale" sign. */
export function rememberLost(gone: string[], taken: string[]): void {
  const urls = (list: string[]) => list.map(parse).filter((u): u is URL => !!u);
  found = { hosts: new Set(urls(gone).map(hostOf)), pages: new Set(urls(taken).map(pageOf)) };
}

/** The link to show: the new address when a page moved, nothing when the site is gone or was taken over. */
export function workingLink(url?: string): string | undefined {
  if (!url || url.startsWith("/")) return url;
  const u = parse(url);
  if (!u) return undefined;
  const host = hostOf(u), page = pageOf(u);
  if (!host.includes(".") || found.hosts.has(host) || found.pages.has(page)) return undefined;
  for (let h = host; h.includes("."); h = h.slice(h.indexOf(".") + 1)) if (BAD_HOSTS.has(h)) return undefined;
  return MOVED[page] ?? url;
}
