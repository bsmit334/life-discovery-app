// Tags too broad to say two things are alike. Many tags describe where or how something is
// listed ("indoor", "idea", "local", a neighbourhood) rather than what it is, and matching on
// them put a pickleball club behind "Because you saved..." on a barbering idea, and swing-dance
// accounts on it. Only the remaining, specific tags may link two activities.
const GENERIC = new Set([
  // how a listing was added
  "idea", "master-list", "verified", "unverified", "osm-listing", "local", "chain", "listing",
  // setting, social, cost
  "indoor", "outdoor", "either", "social", "solo", "free", "budget", "city",
  // whole sections and idea groups
  "movement", "creative", "learning", "community", "career", "travel", "food", "nightlife", "collecting",
  "arts", "crafts", "collectibles", "music", "outdoors", "performing", "wellness", "games", "food-and-drink", "firsts", "skills",
  "gym-and-sport", "gym", "classes", "rec centre", "eat-out", "restaurant", "quick bite", "shopping", "festival", "annual",
  "downtown", "style", "fashion", "home",
  // where it is, and words that fit almost anything
  "toronto", "map-listing", "program", "beginner", "explore", "life", "classic", "friends", "milestones", "online", "play", "listen", "create",
  "events", "active", "passive", "flexible", "project", "weeknight", "quick-win",
]);

export const isSpecificTag = (t: string) => !GENERIC.has(t);
export const specificTags = (tags: string[]) => tags.filter(isSpecificTag);
export const GENERIC_TAGS = GENERIC;
