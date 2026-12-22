// Makes lib/data/foods.json, the food list behind the food diary's search.
// Source: USDA National Nutrient Database for Standard Reference, Release 28 (public domain).
// Run: npm pack fda-nutrient-database, unpack it, then node scripts/build-foods.mjs <folder with ABBREV.txt and FOOD_DES.txt>
// Each row: [name, kcal, protein, carbs, fat (per 100 g), [[portion name, grams], ...], everyday name or 0]
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const read = (f) => fs.readFileSync(path.join(dir, f), "latin1").split(/\r?\n/).filter(Boolean).map((l) => l.split("^").map((x) => x.replace(/^~|~$/g, "")));

// Everyday foods get a plain name and come first in search. The numbers are still the USDA's.
const EVERYDAY = {
  "09040": "Banana", "09003": "Apple", "09200": "Orange", "09316": "Strawberries", "09050": "Blueberries", "09132": "Grapes", "09037": "Avocado", "09070": "Cherries", "09148": "Kiwi", "09176": "Mango", "09236": "Peach", "09252": "Pear", "09266": "Pineapple", "09302": "Raspberries", "09326": "Watermelon",
  "20045": "White rice, cooked", "20037": "Brown rice, cooked", "20121": "Pasta, cooked", "20125": "Whole wheat pasta, cooked", "20137": "Quinoa, cooked", "20029": "Couscous, cooked", "20110": "Egg noodles, cooked", "20115": "Soba noodles, cooked", "08121": "Oatmeal, cooked with water", "08120": "Rolled oats, dry",
  "18069": "White bread", "18075": "Whole wheat bread", "18060": "Rye bread", "18029": "Sourdough or French bread", "18041": "Pita bread", "28307": "Naan", "18001": "Bagel, plain", "18970": "Flour tortilla", "18363": "Corn tortilla", "18239": "Croissant", "18274": "Blueberry muffin", "18293": "Pancakes", "18367": "Waffle", "18255": "Glazed doughnut", "18159": "Chocolate chip cookie",
  "01077": "Milk, whole (3.25%)", "01079": "Milk, 2%", "01082": "Milk, 1%", "01085": "Milk, skim", "14091": "Almond milk, unsweetened", "16120": "Soy milk", "01116": "Yogurt, plain, whole milk", "01256": "Greek yogurt, plain, nonfat", "01293": "Greek yogurt, plain, whole milk", "01009": "Cheddar cheese", "01026": "Mozzarella", "01019": "Feta", "01017": "Cream cheese", "01015": "Cottage cheese, 2%", "01032": "Parmesan, grated", "01001": "Butter",
  "01123": "Egg, raw", "01129": "Egg, boiled", "01128": "Egg, fried", "01132": "Eggs, scrambled", "04053": "Olive oil", "04582": "Canola oil", "04025": "Mayonnaise", "04639": "Ranch dressing", "43015": "Caesar dressing", "11935": "Ketchup", "16123": "Soy sauce", "19296": "Honey", "19297": "Jam", "16158": "Hummus",
  "12061": "Almonds", "12087": "Cashews", "12155": "Walnuts", "05064": "Chicken breast, roasted", "05747": "Chicken breast, grilled", "05220": "Turkey breast, roasted", "23573": "Ground beef patty, 80% lean, cooked", "23563": "Ground beef patty, 90% lean, cooked", "15121": "Tuna, canned in water", "15212": "Salmon, pink, cooked", "15086": "Salmon, sockeye, cooked", "15016": "Cod, cooked", "15271": "Shrimp, cooked", "10862": "Bacon, cooked",
  "16126": "Tofu, firm", "16070": "Lentils, cooked", "16057": "Chickpeas, cooked", "16015": "Black beans, cooked", "16028": "Kidney beans, cooked", "11356": "Baked potato", "11371": "Mashed potatoes", "11508": "Sweet potato, baked", "11091": "Broccoli, cooked", "11090": "Broccoli, raw", "11124": "Carrots, raw", "11457": "Spinach, raw", "11251": "Romaine lettuce", "11529": "Tomato", "11205": "Cucumber", "11282": "Onion", "11333": "Green pepper", "11260": "Mushrooms, raw", "11168": "Corn, cooked", "11136": "Cauliflower, cooked", "11053": "Green beans, cooked", "11233": "Kale, raw",
  "14209": "Coffee, black", "14210": "Espresso", "14148": "Cola", "14003": "Beer", "14096": "Red wine", "14051": "Vodka", "09206": "Orange juice", "09016": "Apple juice", "19411": "Potato chips", "19034": "Popcorn, air-popped", "19056": "Tortilla chips", "19059": "Trail mix", "19015": "Granola bar", "21224": "Pizza, cheese", "22903": "Pizza, pepperoni", "21138": "French fries", "21089": "Cheeseburger", "21082": "Taco, beef", "21064": "Burrito, bean, cheese and beef", "36602": "Fried rice", "36618": "General Tso's chicken", "36625": "Vegetable lo mein", "36041": "Lasagna with meat", "36630": "Spaghetti with meat sauce", "06419": "Chicken noodle soup", "06559": "Tomato soup",
};
// The short file only has two portions per food and often leaves out "one medium". These come from the same USDA release.
const ONE = { "09040": ["1 medium", 118], "09003": ["1 medium", 182], "09200": ["1 medium", 131], "09148": ["1 kiwi", 69], "09236": ["1 medium", 150], "09252": ["1 medium", 178], "09037": ["1 avocado", 201], "01123": ["1 large", 50], "01129": ["1 large", 50], "01128": ["1 large", 46], "01132": ["1 large egg", 61], "11356": ["1 medium", 173], "11508": ["1 medium", 114], "11529": ["1 medium", 123], "11124": ["1 medium", 61], "11282": ["1 medium", 110] };
const SKIP_GROUPS = new Set(["0300", "3500"]);
const SKIP = /\btrimmed to 1\/8|, (choice|select|prime)\b|unenriched|industrial|, imported, |variety meats|separable fat|mechanically|for (food service|institutional)|dehydrated.*unprepared|with salt added.*unenriched/i;
const tidy = (s) => s.replace(/, broilers? or fryers|, ready-to-bake or -fry|, commercially prepared|, all commercial varieties|, mature seeds|^Fish, |^Crustaceans, |^Mollusks, |^Beverages, |^Snacks, |^Nuts, |^Restaurant, |^Alcoholic beverage, | \((may have been|not) previously frozen\)|, separable lean (only|and fat)|, all grades|, trimmed to 0" fat/gi, "").replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
const portion = (d) => d.replace(/\s*\(.*?\)/g, "").replace(/\s+/g, " ").trim().slice(0, 40).replace(/[,\s]+$/, "");
const num = (v) => Math.round(Number(v || 0) * 10) / 10;

const des = new Map(read("FOOD_DES.txt").map((r) => [r[0], { group: r[1], name: r[2] }]));
const out = [];
const used = new Set();
for (const r of read("ABBREV.txt")) {
  const d = des.get(r[0]);
  if (!d || r[3] === "") continue;
  const common = EVERYDAY[r[0]];
  if (common) used.add(r[0]);
  else if (SKIP_GROUPS.has(d.group) || SKIP.test(d.name)) continue;
  const [w1, n1, w2, n2] = r.slice(-5);
  const portions = [...(ONE[r[0]] ? [ONE[r[0]]] : []), [n1, w1], [n2, w2]].filter(([n, w]) => n && Number(w) > 0).map(([n, w]) => [portion(n), num(w)]).filter(([n], i, a) => n && a.findIndex((x) => x[0] === n) === i);
  out.push([tidy(d.name), Math.round(Number(r[3])), num(r[4]), num(r[7]), num(r[5]), portions, common ?? 0]);
}
const lost = Object.keys(EVERYDAY).filter((k) => !used.has(k));
if (lost.length) throw new Error(`Not in the source: ${lost.join(", ")}`);
fs.writeFileSync(new URL("../lib/data/foods.json", import.meta.url), `[\n${out.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log(out.length, "foods");
