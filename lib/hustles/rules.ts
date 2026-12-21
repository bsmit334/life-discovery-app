// Ontario and Canada rules that apply to side hustles, checked on official pages Dec 21, 2026.
// Plain-language summaries, not legal or tax advice: every rule links to its source.
import type { Group, GroupId, Link, RuleKey } from "./types";

export const GROUPS: Group[] = [
  { id: "resell", name: "Resell and flip", blurb: "Buy low, fix or clean, sell for more." },
  { id: "recycle", name: "Recycle for cash", blurb: "Small money from things people throw out." },
  { id: "create", name: "Create and edit", blurb: "Videos, photos, content and design." },
  { id: "tech", name: "Build with tech", blurb: "Websites, apps and games, with or without code." },
  { id: "services", name: "Local services", blurb: "Do a job people don't want to do themselves." },
  { id: "make", name: "Make and sell", blurb: "Things you bake, build or craft." },
  { id: "teach", name: "Teach and coach", blurb: "Get paid for what you already know." },
];
export const groupById = (id: GroupId) => GROUPS.find((g) => g.id === id)!;

export const RULES: Record<RuleKey, { title: string; text: string; link: Link }> = {
  tax: {
    title: "Side income is taxable",
    text: "Money from reselling, gigs and freelancing is self-employment income. Report it on your tax return (form T2125) and you can subtract real expenses. Selling your own used stuff for less than you paid is generally not business income; buying things to resell for profit is.",
    link: { label: "CRA: selling through online platforms", url: "https://www.canada.ca/en/revenue-agency/programs/about-canada-revenue-agency-cra/compliance/platform-economy/peer-to-peer.html" },
  },
  platforms: {
    title: "Platforms report sellers to the CRA",
    text: "Since 2024, sites like Etsy, eBay and Airbnb send the CRA a report on sellers. You're left out only if you made fewer than 30 sales and $2,800 or less in the year.",
    link: { label: "CRA: reporting rules for digital platforms", url: "https://www.canada.ca/en/revenue-agency/programs/about-canada-revenue-agency-cra/compliance/reporting-rules-digital-platforms/who-is-affected.html" },
  },
  hst: {
    title: "GST/HST only after $30,000",
    text: "You don't have to charge HST until your sales pass $30,000 over four calendar quarters in a row. If you pass $30,000 within a single quarter, you must register right away.",
    link: { label: "CRA: when to register for GST/HST", url: "https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/when-register-charge" },
  },
  rideshare: {
    title: "Rideshare drivers charge HST from day one",
    text: "Driving people for Uber or Lyft is the exception to the $30,000 rule: you register for GST/HST from your first ride. Delivering food is treated differently, so check before you start.",
    link: { label: "CRA: commercial ride-sharing", url: "https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/gi-196/gst-hst-commercial-ride-sharing-services.html" },
  },
  name: {
    title: "Register a business name ($60)",
    text: "If you work under a name that isn't your own legal name, register it with Ontario online. It costs $60.",
    link: { label: "Ontario Business Registry", url: "https://www.ontario.ca/page/ontario-business-registry-all-services" },
  },
  licence: {
    title: "Check if your city needs a licence",
    text: "London and Toronto both license some kinds of businesses (food, salvage, some home services). It takes two minutes to check the list.",
    link: { label: "City of London business licences", url: "https://london.ca/business-development/business-licences" },
  },
  food: {
    title: "Food from home: check zoning and the health unit first",
    text: "Any place that makes food to sell, including a home kitchen, must meet Ontario's Food Premises regulation and notify the local health unit before opening. In Middlesex-London a home food business needs its own space with a separate outside entrance and passes inspections, and London's zoning may not allow it at all. Many new bakers rent time in a licensed commercial or community kitchen instead.",
    link: { label: "Middlesex-London Health Unit: starting a food business", url: "https://www.healthunit.com/businesses/food-businesses/starting-a-food-business/" },
  },
  scrap: {
    title: "Bring photo ID to scrap yards",
    text: "Licensed salvage yards in London and Toronto must check who they buy from and keep a record. Only sell metal that's yours or that you were given. Taking metal from job sites, curbs marked for pickup or other people's property can be theft.",
    link: { label: "City of London: salvage yard licensing", url: "https://www.london.ca/newsroom/business-licensing-law-enforcement-salvage-yards" },
  },
  delivery: {
    title: "Delivery apps: minimum wage only while on an order",
    text: "Since July 1, 2025, Ontario guarantees app workers at least minimum wage ($17.95 an hour from Oct 1, 2026), but only for time spent on an assignment. Waiting between orders, gas and car costs aren't covered, so your real hourly rate is usually lower.",
    link: { label: "Ontario: rights of digital platform workers", url: "https://www.ontario.ca/page/rights-and-protections-digital-platform-workers" },
  },
  insurance: {
    title: "Get insurance for work on other people's property",
    text: "Personal car and home insurance usually doesn't cover business use. If you drive for money, work in people's homes or sell at markets (many require $2M liability), get the right coverage first.",
    link: { label: "Insurance Bureau of Canada: business coverage, incl. home business", url: "https://www.ibc.ca/insurance-basics/business/types-of-business-insurance-coverage" },
  },
};

/** Scams aimed at people looking for side income. From the Canadian Anti-Fraud Centre and Competition Bureau. */
export const SCAMS: { title: string; text: string }[] = [
  { title: "Pay to start", text: "Any job, course or app that asks you to pay a deposit or buy a starter kit before you earn. Real gigs pay you." },
  { title: "Move money through your account", text: "\"Payment processor\", \"financial agent\" or reshipping jobs make you a money mule. You can be held responsible." },
  { title: "Fake cheques", text: "Mystery shopper and car-wrap offers that send a cheque and ask you to send part of it back. The cheque bounces days later." },
  { title: "Task or \"product boosting\" jobs", text: "Apps that pay you to like or rate products, then ask you to top up a balance you can never withdraw." },
  { title: "Recruit your friends", text: "If the money comes from signing people up or buying inventory rather than selling to real customers, it's a pyramid scheme or a bad MLM." },
  { title: "Get-rich courses", text: "Dropshipping, trading and \"passive income\" courses mostly make money for the person selling the course." },
];
export const SCAM_LINKS: Link[] = [
  { label: "Canadian Anti-Fraud Centre: job scams", url: "https://antifraudcentre-centreantifraude.ca/scams-fraudes/job-emploi-eng.htm" },
  { label: "Competition Bureau: MLMs and pyramid selling", url: "https://competition-bureau.canada.ca/deceptive-marketing-practices/types-deceptive-marketing-practices/multi-level-marketing-and-pyramid-selling" },
];
