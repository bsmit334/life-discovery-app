// Original recipes written for the app (Dec 2026): weeknight-friendly, budget-aware,
// and built to make someone feel like a better cook after one try. Photos are illustrative
// Unsplash photos of the dish.
import type { Guide } from "./types";

type R = {
  id: string; title: string; summary: string; photo: string; tags: string[];
  serves: string; time: string; cost: string; level: "Easy" | "Medium" | "Weekend project";
  ingredients: string[]; method: string[]; tips: string[]; tier?: 0 | 1 | 2;
};
function recipe(r: R): Guide {
  return {
    id: `gd_recipe-${r.id}`,
    kind: "recipe",
    category: "food",
    title: r.title,
    summary: r.summary,
    photos: [r.photo],
    photoNote: "Illustrative photo of the dish.",
    tags: ["recipe", "cook-at-home", ...r.tags],
    costTier: r.tier ?? 1,
    costText: r.cost,
    timeText: r.time,
    energy: "low",
    social: "either",
    facts: [["Serves", r.serves], ["Time", r.time], ["Cost", r.cost], ["Level", r.level]],
    sections: [
      { heading: "Ingredients", items: r.ingredients },
      { heading: "Method", items: r.method, ordered: true },
      { heading: "Make it yours", items: r.tips },
    ],
    links: [],
    steps: ["Read the recipe once, start to finish", "Buy what you're missing (most of it keeps)", "Cook it, then post a photo of how yours turned out"],
  };
}

export const RECIPES: Guide[] = [
  recipe({
    id: "smash-burgers", title: "Diner-style smash burgers", photo: "1568901346375-23c9450c58cd", tags: ["burgers", "beef", "weeknight"],
    summary: "Crispy, lacy edges and melty cheese in 15 minutes. The trick is a screaming-hot pan and pressing the beef flat right away.",
    serves: "4 burgers", time: "20 min", cost: "~$16 total", level: "Easy",
    ingredients: ["500 g ground beef (20% fat), cold", "4 soft potato or brioche buns", "4 slices American or cheddar cheese", "1 onion, sliced paper-thin", "Pickles, salt, pepper", "Sauce: 3 tbsp mayo, 1 tbsp ketchup, 1 tbsp mustard, 1 tbsp pickle juice"],
    method: ["Mix the sauce and set aside. Toast the buns cut-side down in a dry pan; set aside.", "Roll the beef into 8 loose balls (about 60 g each). Don't knead it.", "Heat a cast-iron or heavy pan on high for 3 minutes until smoking.", "Add 2 balls, top each with a pinch of onion, then smash flat with a spatula (press hard for 10 seconds). Season with salt and pepper.", "Cook 2 minutes until the edges are deep brown. Scrape under the patty, flip, add cheese, cook 30 seconds.", "Stack two patties per bun with pickles and sauce. Repeat."],
    tips: ["Use parchment between the spatula and beef so it doesn't stick.", "Open a window: it gets smoky.", "Swap in plant-based ground for a vegetarian version."],
  }),
  recipe({
    id: "birria-tacos", title: "Slow-cooker birria tacos", photo: "1565299585323-38d6b0865b47", tags: ["mexican", "tacos", "slow-cooker", "weekend"],
    summary: "Tender chili-braised beef, cheesy crisped tortillas and a rich broth for dipping. Prep in 20 minutes, the slow cooker does the rest.",
    serves: "4–6", time: "20 min prep + 8 h slow cook", cost: "~$30 total", level: "Medium", tier: 2,
    ingredients: ["1.2 kg beef chuck, cut in 4 chunks", "4 dried guajillo chilies + 2 ancho chilies, stems and seeds removed", "1 can (400 ml) crushed tomatoes", "1 onion, 5 garlic cloves", "2 tbsp vinegar, 1 tsp cumin, 1 tsp oregano, 2 bay leaves, 1 cinnamon stick", "2 cups beef broth, salt", "Corn tortillas, shredded mozzarella or Oaxaca cheese, chopped onion, cilantro, lime"],
    method: ["Soak the dried chilies in hot water for 15 minutes.", "Blend chilies, tomatoes, onion, garlic, vinegar, cumin and oregano with 1 cup broth until smooth.", "Salt the beef well, put it in the slow cooker, pour the sauce over, add bay leaves, cinnamon and the rest of the broth.", "Cook on low 8 hours (or high 5) until it shreds easily.", "Shred the beef. Skim the red fat off the top of the broth into a bowl.", "Dip a tortilla in that fat, put it in a hot pan, add cheese and beef, fold, and crisp both sides.", "Serve with a cup of the broth for dipping, plus onion, cilantro and lime."],
    tips: ["Find dried chilies at a Latin grocery or the international aisle.", "Leftover broth makes great ramen.", "Use a pressure cooker: 60 minutes on high."],
  }),
  recipe({
    id: "butter-chicken", title: "Weeknight butter chicken", photo: "1603894584373-5ac82b2ae398", tags: ["indian", "chicken", "curry", "weeknight"],
    summary: "Creamy, mildly spiced and better than takeout in about 35 minutes, with ingredients from any grocery store.",
    serves: "4", time: "35 min", cost: "~$18 total", level: "Easy",
    ingredients: ["700 g boneless chicken thighs, bite-size", "1/2 cup plain yogurt", "2 tbsp garam masala (split), 1 tsp turmeric, 1 tsp chili powder", "3 tbsp butter, 1 onion (diced), 4 garlic cloves, 1 tbsp grated ginger", "1 can (680 ml) tomato purée or passata", "1/2 cup heavy cream (35%)", "Salt, sugar, cilantro; rice or naan"],
    method: ["Mix chicken with yogurt, 1 tbsp garam masala, turmeric, chili and 1 tsp salt. Let sit 10 minutes (or overnight).", "Sear the chicken in a hot pan with a little oil until browned but not cooked through. Set aside.", "Melt butter, cook onion 6 minutes until soft, add garlic, ginger and the rest of the garam masala for 1 minute.", "Add tomato purée and a pinch of sugar, simmer 10 minutes.", "Blend the sauce smooth (optional), stir in cream, add chicken, simmer 8 minutes until cooked.", "Taste for salt, top with cilantro, serve with rice or naan."],
    tips: ["Thighs stay juicier than breasts.", "Add a spoon of honey and extra cream if it's too sharp.", "Make it vegetarian with paneer or chickpeas."],
  }),
  recipe({
    id: "pizza-night", title: "Homemade pizza night (dough from scratch)", photo: "1513104890138-7c749659a591", tags: ["italian", "pizza", "friends", "baking"],
    summary: "A simple same-day dough that bakes up crisp in a home oven. Make a build-your-own topping bar and invite people over.",
    serves: "3 medium pizzas", time: "2 h (mostly rising) + 10 min bake", cost: "~$15 total", level: "Medium",
    ingredients: ["500 g all-purpose or bread flour", "325 ml warm water", "1 packet (7 g) instant yeast", "10 g salt, 1 tbsp olive oil", "1 can crushed tomatoes + pinch of salt and oregano (sauce)", "2 balls mozzarella or 400 g shredded", "Toppings: basil, pepperoni, mushrooms, peppers, hot honey"],
    method: ["Mix flour, yeast and salt. Add water and oil, stir, then knead 8 minutes until smooth and stretchy.", "Cover and rise 1.5 hours until doubled.", "Put a baking sheet (upside down) or pizza stone on the top rack; heat the oven to its max (250–275 °C) for 45 minutes.", "Split dough into 3 balls. Stretch each by hand on a floured surface to 30 cm.", "Thin layer of sauce, cheese, toppings. Slide onto the hot sheet using parchment.", "Bake 7–10 minutes until spotty and bubbling. Add basil after."],
    tips: ["Less sauce = crispier pizza.", "Make the dough a day ahead and keep it in the fridge for better flavour.", "Try hot honey on pepperoni."],
  }),
  recipe({
    id: "bibimbap", title: "Bibimbap rice bowls", photo: "1590301157890-4810ed352733", tags: ["korean", "rice-bowl", "vegetables", "meal-prep"],
    summary: "A rainbow of quick vegetables and savoury beef over rice with a runny egg and sweet-spicy gochujang sauce. Great for using up veggies.",
    serves: "4", time: "40 min", cost: "~$20 total", level: "Easy",
    ingredients: ["2 cups short-grain rice", "300 g ground beef or sliced mushrooms", "Marinade: 2 tbsp soy sauce, 1 tbsp sugar, 1 tsp sesame oil, 2 garlic cloves", "2 carrots (matchsticks), 1 zucchini, 200 g spinach, 150 g bean sprouts", "4 eggs", "Sauce: 3 tbsp gochujang, 1 tbsp sesame oil, 1 tbsp sugar, 1 tbsp rice vinegar, 1 tbsp water", "Sesame seeds, green onion, kimchi"],
    method: ["Cook the rice.", "Mix the sauce in a small bowl.", "Cook the beef with the marinade until browned and a bit sticky.", "Quickly cook each vegetable separately in a little oil with a pinch of salt (1–3 minutes each).", "Fry the eggs sunny-side up.", "Rice in bowls, arrange vegetables and beef in sections, egg on top, sauce, sesame and green onion. Mix it all up to eat."],
    tips: ["Gochujang is in most grocery stores' Asian aisle and lasts months.", "Use a hot stone or cast-iron pan for crispy rice on the bottom.", "Pack leftovers (without egg) for lunches."],
  }),
  recipe({
    id: "pad-thai", title: "Shrimp pad Thai", photo: "1559314809-0d155014e29e", tags: ["thai", "noodles", "seafood", "weeknight"],
    summary: "Sweet, sour and salty noodles with shrimp, egg and peanuts. Have everything chopped before you start: it cooks in 8 minutes.",
    serves: "2–3", time: "30 min", cost: "~$17 total", level: "Medium",
    ingredients: ["200 g flat rice noodles", "250 g shrimp, peeled", "2 eggs, 2 garlic cloves, 3 green onions", "1 cup bean sprouts, 1/4 cup crushed peanuts, lime", "Sauce: 3 tbsp tamarind paste (or 2 tbsp lime juice + 1 tbsp ketchup), 3 tbsp fish sauce, 3 tbsp brown sugar, 1 tsp chili flakes"],
    method: ["Soak noodles in hot (not boiling) water for 8–10 minutes until bendy but firm. Drain.", "Stir the sauce together until the sugar dissolves.", "Very hot wok or large pan, oil, cook shrimp 1–2 minutes; push aside.", "Add garlic, then crack in the eggs and scramble.", "Add noodles and sauce; toss for 2–3 minutes until absorbed.", "Toss in sprouts and green onion. Serve with peanuts and lime."],
    tips: ["Don't overcrowd the pan: cook in two batches for 4.", "Swap shrimp for tofu or chicken."],
  }),
  recipe({
    id: "pho-quick", title: "Quick beef pho (weeknight version)", photo: "1582878826629-29b7ad1cdc43", tags: ["vietnamese", "soup", "noodles"],
    summary: "Charred onion and ginger plus toasted spices turn store-bought broth into a fragrant pho in under an hour.",
    serves: "4", time: "50 min", cost: "~$22 total", level: "Medium",
    ingredients: ["2 L beef broth (low sodium)", "1 onion + 7 cm ginger, halved", "3 star anise, 1 cinnamon stick, 4 cloves, 1 tbsp coriander seeds", "2 tbsp fish sauce, 1 tbsp sugar", "400 g rice noodles", "300 g sirloin, sliced paper-thin (freeze 20 min first to slice easier)", "Bean sprouts, Thai basil, lime, hoisin, sriracha, jalapeño"],
    method: ["Char onion and ginger directly over a gas flame or under the broiler until blackened in spots.", "Toast the spices in a dry pot for 1 minute until fragrant.", "Add broth, onion, ginger, fish sauce and sugar; simmer 30 minutes. Strain.", "Cook noodles per the package; divide into big bowls.", "Lay raw beef slices on the noodles and ladle boiling broth over: it cooks the beef.", "Top with herbs, sprouts, lime and sauces."],
    tips: ["The broth freezes perfectly.", "Use chicken broth and shredded chicken for pho gà."],
  }),
  recipe({
    id: "crispy-chicken-sandwich", title: "Crispy chicken sandwich", photo: "1626082927389-6cd097cdc6ec", tags: ["chicken", "fried", "sandwich"],
    summary: "Buttermilk-brined, extra-craggy fried chicken with spicy mayo and pickles. Shallow-fried in a pan, no deep fryer needed.",
    serves: "4", time: "45 min + 1 h brine", cost: "~$20 total", level: "Medium",
    ingredients: ["4 boneless chicken thighs", "1 cup buttermilk (or milk + 1 tbsp lemon juice), 1 tsp salt, hot sauce", "1.5 cups flour, 1/2 cup cornstarch, 1 tsp each paprika, garlic powder, salt, pepper", "Oil for shallow frying (about 2 cm deep)", "4 buns, pickles, lettuce", "Spicy mayo: 1/2 cup mayo + 1 tbsp sriracha + squeeze of lemon"],
    method: ["Brine chicken in buttermilk, salt and a dash of hot sauce for 1 hour (or overnight).", "Mix flour, cornstarch and spices. Drizzle in 2 tbsp of the brine and rub with fingers to make crumbly bits.", "Heat oil to 175 °C (a flour pinch should sizzle hard).", "Dredge each thigh, pressing the coating on. Fry 5–6 minutes per side until deep golden and 74 °C inside.", "Drain on a rack, salt right away.", "Build: bun, spicy mayo, chicken, pickles, lettuce."],
    tips: ["Use an instant-read thermometer: about $15 and worth it.", "Air fryer: spray well, 200 °C for 18–20 minutes, flipping once."],
  }),
  recipe({
    id: "shakshuka", title: "Shakshuka for brunch", photo: "1757972367454-b79cbe99a253", tags: ["brunch", "eggs", "vegetarian", "one-pan"],
    summary: "Eggs poached in a spiced tomato and pepper sauce, scooped up with warm bread. Cheap, impressive and done in one pan.",
    serves: "2–3", time: "30 min", cost: "~$10 total", level: "Easy", tier: 1,
    ingredients: ["2 tbsp olive oil, 1 onion, 1 red pepper (diced), 3 garlic cloves", "1 tsp cumin, 1 tsp smoked paprika, pinch chili flakes", "1 can (796 ml) crushed or whole tomatoes", "5–6 eggs", "Feta, parsley or cilantro, crusty bread"],
    method: ["Soften onion and pepper in oil for 8 minutes.", "Add garlic and spices for 1 minute.", "Add tomatoes and a pinch of salt and sugar; simmer 10 minutes until thick.", "Make wells with a spoon and crack an egg into each.", "Cover and cook on low 6–8 minutes until whites are set and yolks still runny.", "Top with feta and herbs; serve straight from the pan with bread."],
    tips: ["Add chickpeas or spinach to stretch it.", "A spoon of harissa makes it smoky and spicy."],
  }),
  recipe({
    id: "shawarma-bowls", title: "Sheet-pan chicken shawarma bowls", photo: "1529006557810-274b9b2fc783", tags: ["middle-eastern", "chicken", "meal-prep", "sheet-pan"],
    summary: "Garlicky, lemony spiced chicken roasted on one pan, with quick garlic sauce, rice and crunchy salad. Perfect for meal prep.",
    serves: "4", time: "45 min", cost: "~$20 total", level: "Easy",
    ingredients: ["800 g chicken thighs", "Marinade: 3 tbsp olive oil, juice of 1 lemon, 4 garlic cloves, 2 tsp cumin, 2 tsp paprika, 1 tsp turmeric, 1/2 tsp cinnamon, 1 tsp salt", "1 red onion, cut in wedges", "Garlic sauce: 3/4 cup Greek yogurt, 1 garlic clove (grated), lemon juice, salt", "Rice, cucumber, tomato, pickled turnips or pickles, pita"],
    method: ["Toss chicken and onion in the marinade (15 minutes or overnight).", "Spread on a sheet pan; roast at 220 °C for 25 minutes.", "Broil 2–3 minutes for charred edges; slice.", "Stir the garlic sauce together.", "Build bowls: rice, chicken, chopped salad, pickles, lots of sauce."],
    tips: ["Wrap it in pita for a shawarma wrap.", "Keeps 4 days in the fridge."],
  }),
  recipe({
    id: "dumplings", title: "Pork and cabbage dumplings", photo: "1563245372-f21724e3856d", tags: ["chinese", "dumplings", "friends", "freezer"],
    summary: "Fold a big batch with friends, pan-fry some for potstickers and freeze the rest for nights you don't want to cook.",
    serves: "About 40 dumplings", time: "1 h 15 min", cost: "~$15 total", level: "Weekend project",
    ingredients: ["40 round dumpling wrappers", "450 g ground pork", "2 cups finely chopped napa cabbage + 1/2 tsp salt", "3 green onions, 1 tbsp grated ginger, 2 garlic cloves", "2 tbsp soy sauce, 1 tbsp sesame oil, 1 tbsp Shaoxing wine (optional), 1 tsp sugar", "Dipping sauce: soy sauce, black vinegar or rice vinegar, chili oil"],
    method: ["Salt the cabbage, wait 10 minutes, then squeeze out the water.", "Mix pork, cabbage and the rest of the filling ingredients in one direction for 2 minutes until sticky.", "Put 1 heaping tsp filling in a wrapper, wet the edge, fold in half and pleat one side.", "Potstickers: oil in a non-stick pan, dumplings flat side down 2 minutes, add 1/3 cup water, cover and steam 6 minutes, uncover until crisp.", "Freeze extras on a tray, then bag them. Cook from frozen, adding 2 minutes."],
    tips: ["Pleating takes 10 tries to get pretty. Ugly ones taste the same.", "Vegetarian: tofu, mushrooms and cabbage."],
  }),
  recipe({
    id: "no-knead-bread", title: "No-knead crusty bread", photo: "1509440159596-0249088772ff", tags: ["baking", "bread", "slow-hobby"],
    summary: "Four ingredients, five minutes of work and a bakery-style crackly crust. The oven and time do all the work.",
    serves: "1 loaf", time: "5 min + 12–18 h rest + 45 min bake", cost: "~$2", level: "Easy", tier: 0,
    ingredients: ["430 g all-purpose or bread flour (3 cups)", "1/2 tsp instant yeast", "1.5 tsp salt", "350 ml room-temperature water"],
    method: ["Stir everything into a shaggy dough. Cover and leave on the counter 12–18 hours.", "Turn out onto a floured surface and fold into a ball. Rest on parchment 1 hour.", "Meanwhile heat a lidded pot (Dutch oven) in the oven at 240 °C for 30 minutes.", "Lift the dough on its parchment into the hot pot, cover, bake 30 minutes.", "Uncover and bake 12–15 more minutes until deep brown.", "Cool at least 1 hour before slicing (it's still cooking inside)."],
    tips: ["Add rosemary and garlic, or cheddar and jalapeño, at the folding step.", "If you get hooked, try sourdough next."],
  }),
  recipe({
    id: "ramen-glow-up", title: "Instant ramen glow-up", photo: "1569718212165-3a8278d5f624", tags: ["noodles", "budget", "quick"],
    summary: "Turn a $1 pack into a real meal: jammy egg, garlic-chili oil, greens and a creamy broth trick, in 12 minutes.",
    serves: "1", time: "12 min", cost: "~$3", level: "Easy", tier: 0,
    ingredients: ["1 pack instant ramen", "1 egg", "1 garlic clove, 1 green onion", "1 tbsp butter or 1 slice American cheese (trust it)", "Handful of spinach or bok choy", "Chili oil or sriracha, sesame seeds"],
    method: ["Boil the egg 6.5 minutes, then into cold water; peel and halve.", "Cook noodles in about 2 cups water; add greens in the last minute.", "In your bowl, mix half the seasoning packet with minced garlic, butter or cheese.", "Pour noodles and water into the bowl and stir until creamy.", "Top with egg, green onion, chili oil and sesame."],
    tips: ["Leftover birria broth makes it next-level.", "Add frozen dumplings for a bigger meal."],
  }),
  recipe({
    id: "overnight-oats", title: "Overnight oats, 5 ways", photo: "1490371475955-4cb3bfc72f71", tags: ["breakfast", "meal-prep", "healthy", "budget"],
    summary: "Five minutes on Sunday night = five grab-and-go breakfasts. One base recipe and five flavours so you don't get bored.",
    serves: "5 jars", time: "10 min + overnight", cost: "~$10 for the week", level: "Easy", tier: 0,
    ingredients: ["Per jar: 1/2 cup rolled oats, 1/2 cup milk, 1/4 cup Greek yogurt, 1 tbsp chia seeds, 1 tsp maple syrup, pinch of salt", "Flavours: banana + peanut butter; apple pie (apple, cinnamon); berry cheesecake (berries, a spoon of cream cheese); chocolate (cocoa + banana); tropical (mango, coconut)"],
    method: ["Mix the base in each jar.", "Add a different flavour to each.", "Lid and refrigerate overnight (keeps 4–5 days).", "Eat cold or microwave 1 minute."],
    tips: ["Protein boost: add a scoop of protein powder and a splash more milk.", "Mason jars from the dollar store are perfect."],
  }),
  recipe({
    id: "meal-prep-sunday", title: "Meal-prep Sunday: 10 lunches in 90 minutes", photo: "1543352632-5a4b24e4d2a6", tags: ["meal-prep", "budget", "healthy", "planning"],
    summary: "A simple system: 2 proteins, 2 grains, 3 vegetables and 2 sauces you can mix and match all week. Saves money and stops the takeout spiral.",
    serves: "10 lunches", time: "90 min", cost: "~$45 for the week", level: "Easy", tier: 1,
    ingredients: ["Proteins: 1 kg chicken thighs + 1 can chickpeas (or tofu)", "Grains: 2 cups rice + 2 cups quinoa or pasta", "Vegetables: 2 sheet pans of broccoli, peppers, sweet potato; 1 cucumber + cherry tomatoes raw", "Sauces: garlic yogurt sauce; peanut-lime sauce (peanut butter, soy, lime, honey, water)", "10 containers"],
    method: ["Oven to 220 °C. Season chicken; roast 25 minutes. Roast vegetables on two more pans.", "Meanwhile cook rice and quinoa.", "Season and roast chickpeas until crispy (20 minutes).", "Mix the two sauces.", "Let everything cool, then build containers: grain + protein + 2 vegetables. Keep sauces separate.", "Eat the chicken boxes first (good 4 days); freeze two if needed."],
    tips: ["Change the spice mix each week (taco, Greek, teriyaki) to keep it fresh.", "Shop with a list to stay under budget."],
  }),
  recipe({
    id: "bubble-tea", title: "Brown-sugar bubble tea at home", photo: "1558857563-b371033873b8", tags: ["drinks", "bubble-tea", "treat"],
    summary: "Chewy tapioca pearls in dark brown-sugar syrup with cold milk tea. About $1 a cup instead of $7.",
    serves: "2 drinks", time: "25 min", cost: "~$2 per drink", level: "Easy", tier: 0,
    ingredients: ["1/2 cup quick-cook tapioca pearls (Asian grocery)", "1/3 cup dark brown sugar + 1/4 cup water (syrup)", "2 black tea bags (or Assam), 1 cup hot water", "1.5 cups milk (or oat milk), ice", "Wide straws"],
    method: ["Steep tea bags in hot water for 5 minutes; chill.", "Boil pearls per package (usually 5 minutes), then rest covered 5 minutes. Drain.", "Simmer brown sugar and water 3 minutes until syrupy; add pearls and stir for 2 minutes.", "Smear syrup up the inside of 2 tall glasses, add pearls, ice, tea and milk.", "Stir and drink right away (pearls harden as they cool)."],
    tips: ["Try matcha or Thai tea instead of black tea.", "Make the pearls fresh each time."],
  }),
];
