// Passion guides written for the app (Dec 2026): coffee, plants, photography. Each links to
// real London places on its page (lib/related.ts): independent cafés from the food guide,
// garden centres, and photo spots from the London places list.
import type { Guide, GuideSection } from "./types";
import type { Category } from "../types";

type H = {
  id: string; category: Category; title: string; summary: string; photos: string[]; tags: string[];
  cost: string; costTier: 0 | 1 | 2 | 3; time: string; social?: "solo" | "social" | "either";
  facts: [string, string][]; sections: GuideSection[]; steps: string[];
};
const hob = (h: H): Guide => ({
  id: `gd_hobby-${h.id}`, kind: "hobby", category: h.category, title: h.title, summary: h.summary, photos: h.photos, tags: h.tags,
  costTier: h.costTier, costText: h.cost, timeText: h.time, energy: "low", social: h.social ?? "either", facts: h.facts, sections: h.sections, links: [], steps: h.steps,
});

// Photo-walk stops (ids of London places) in walking order.
export const PHOTO_SPOTS = ["ldn_museum-london", "ldn_eldon-house", "ldn_covent-market", "ldn_tvp", "ldn_springbank", "ldn_westminster-ponds"];

export const HOBBY_GUIDES: Guide[] = [
  hob({
    id: "coffee-crawl", category: "food", title: "Independent coffee crawl", photos: ["1541167760496-1628856ab772", "1775203291807-c086b69cba1a"], tags: ["coffee", "cafe", "local", "crawl"],
    summary: "Three local cafés, one afternoon, a tiny notebook. You'll taste more difference between coffees than you thought possible, and find your new regular spot.",
    cost: "About $15–20 for three drinks", costTier: 1, time: "2–3 hours", social: "social",
    facts: [["Stops", "3 independent cafés"], ["Order", "The same drink at each (a flat white or a pour-over)"], ["Bring", "A friend and a notes app"], ["Good for", "A cheap, cozy weekend plan"]],
    sections: [
      { heading: "How to do it", ordered: true, items: ["Pick three independent cafés close together (see the list below).", "Order the same drink at each so you can compare.", "Rate each one out of 10 for taste, vibe and seating.", "Ask the barista what beans they're using and where they're from.", "Crown a winner and save it to your board as your regular."] },
      { heading: "Level up", items: ["Try a pour-over or a single-origin espresso: same beans, very different flavour.", "Ask for a 'cortado' or 'cappuccino' at each and compare milk texture.", "Buy a small bag of beans from your favourite and brew it at home."] },
      { heading: "Make it social", items: ["Turn it into a monthly thing with a friend: a new neighbourhood each time.", "Post your ranking as a Reel and tag the cafés."] },
    ],
    steps: ["Pick three local cafés from the list below", "Invite one friend", "Order the same drink at each and rate it"],
  }),
  hob({
    id: "houseplants", category: "creative", title: "Start a houseplant collection that survives", photos: ["1601985705806-5b9a71f6004f", "1772795831981-4b66d1a3063e"], tags: ["plants", "houseplants", "home"],
    summary: "Five plants that forgive almost anything, how to read your light, and the one watering rule that keeps them alive. Then make more plants for free.",
    cost: "$10–40 to start", costTier: 1, time: "An afternoon, then 10 minutes a week", social: "solo",
    facts: [["Start with", "Pothos, snake plant, ZZ plant, spider plant, peace lily"], ["Watering rule", "Water when the top 2–3 cm of soil is dry"], ["Must-have", "Pots with drainage holes"], ["Good for", "A calmer room and a weekly ritual"]],
    sections: [
      { heading: "Five forgiving plants", items: ["Pothos: trails beautifully, tells you it's thirsty by drooping.", "Snake plant: handles low light and forgetting to water.", "ZZ plant: glossy, nearly unkillable, likes to dry out.", "Spider plant: makes baby plants you can give away.", "Peace lily: flowers indoors and droops dramatically when dry."] },
      { heading: "Read your light", items: ["South or west window: bright light, great for most plants.", "North window: low light, stick to snake plants and ZZs.", "If you can read a book comfortably there at noon, most easy plants will be fine."] },
      { heading: "Make more plants for free", ordered: true, items: ["Snip a pothos stem just below a node (the little bump).", "Put it in a glass of water on a windowsill.", "Wait for roots about 2–3 cm long (a few weeks).", "Pot it up and give it to a friend, or start a plant swap."] },
      { heading: "London winters", items: ["Water less in winter: plants grow slower.", "Keep them away from heater vents and cold drafty windows.", "A greenhouse visit in January is a free dose of summer."] },
    ],
    steps: ["Check which way your brightest window faces", "Buy one easy plant and a pot with drainage", "Set a weekly 'plant check' reminder"],
  }),
  hob({
    id: "photo-walk", category: "creative", title: "London photo walk: river, market and parks", photos: ["1554080353-a576cf803bda", "1491796014055-e6835cdcd4c6"], tags: ["photography", "walk", "outdoors"],
    summary: "A route for your phone or camera from the Forks of the Thames through downtown and along the river, with the tricks that make photos look intentional.",
    cost: "Free", costTier: 0, time: "2 hours, best at golden hour", social: "either",
    facts: [["Gear", "Your phone is enough"], ["Best time", "The hour before sunset"], ["Route", "The Forks, downtown, the river path"], ["Good for", "Seeing your own city differently"]],
    sections: [
      { heading: "The route", ordered: true, items: ["Museum London at the Forks of the Thames: wide river shots and reflections.", "Eldon House next door: the gardens and the old house for detail shots.", "Covent Garden Market: colour, food stalls and people (ask before close-up portraits).", "Thames Valley Parkway: follow the river path for leading lines and bridges.", "Save Springbank Park and Westminster Ponds for a sunrise walk another day."] },
      { heading: "Five tricks that work on any phone", items: ["Tap to focus, then slide the brightness down a little: richer colours.", "Turn on the grid and put your subject on a third, not the centre.", "Get low or get high: the angle no one else uses wins.", "Shoot into the light at golden hour for glow; keep the sun just out of frame.", "Take 10 shots of one thing, keep the best one."] },
      { heading: "A challenge to keep it fun", items: ["Pick one theme per walk: only reflections, only red, only hands.", "Post your best three as a carousel and save your favourite to your board."] },
    ],
    steps: ["Check tonight's sunset time", "Start at Museum London an hour before", "Pick one theme for the walk"],
  }),
];
