// What each annual festival costs to get into. The import said "Often free entry" about all of them,
// including Fan Expo and an air show. Prices are from the 2026 listings on todocanada.ca, londontourism.ca,
// CTV, designto.org and toronto.ca (read Dec 23, 2026). A festival that isn't here says "Check the price":
// add one only after reading it on a listing.
type Tier = 0 | 1 | 2 | 3;

const COSTS: Record<string, [text: string, tier: Tier]> = {
  "fest_td-sunfest-world-music": ["Free entry", 0],
  "fest_home-county-music-art-festival": ["Admission by donation", 0],
  "fest_london-ribfest": ["Free entry", 0],
  "fest_london-international-food-drink-festival": ["Free entry", 0],
  "fest_pride-london-festival": ["Free entry", 0],
  "fest_london-children-s-festival": ["Free entry", 0],
  "fest_greek-festival-hellenic-community-centre": ["Free entry", 0],
  "fest_island-fest-caribbean": ["Free or by donation", 0],
  "fest_london-south-asian-cultural-festival": ["Free entry", 0],
  "fest_jj-s-jerk-fest": ["Free entry", 0],
  "fest_winter-window-walk": ["Free", 0],
  "fest_victoria-park-holiday-lights": ["Free", 0],
  "fest_pawlooza-dog-festival": ["$15–20 a car in 2026", 1],
  "fest_western-fair": ["$15–20 in 2026, plus fees", 1],
  "fest_airshow-london-drive-in-air-show": ["From $70 in 2026", 3],
  "fest_rock-the-park": ["From $89 in 2026", 3],
  "tor_fest_doors-open-toronto-free-building-tours": ["Free", 0],
  "tor_fest_pride-toronto-festival": ["Many free stages", 0],
  "tor_fest_designto-festival": ["Many free exhibitions", 0],
  "tor_fest_td-toronto-jazz-festival": ["Free and ticketed shows", 1],
  "tor_fest_santa-claus-parade": ["Free to watch from the street", 0],
};

/** First steps that fit something you book a table for, or run in, rather than walk around. */
const STEPS: [RegExp, string[]][] = [
  [/licious/, ["Look at the menus when they're posted", "Book a table early: popular spots fill up", "Go with a friend and order different things"]],
  [/marathon/, ["Look for registration on the official site", "Pick a distance you can train for", "Or go and cheer along the route"]],
  [/doors-open/, ["Look at the building list when it's posted", "Pick two or three that are close together", "Go early: popular buildings get lines"]],
];
const DEFAULT_STEPS = ["Check the dates and price closer to the time", "Save it to your Life Board so you don't miss it", "Bring friends"];

export function festivalCost(id: string): { costText: string; costTier: Tier; howToBegin: string[] } {
  const [costText, costTier] = COSTS[id] ?? ["Check the price", 1];
  return { costText, costTier, howToBegin: STEPS.find(([re]) => re.test(id))?.[1] ?? DEFAULT_STEPS };
}
