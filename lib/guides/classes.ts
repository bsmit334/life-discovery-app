// Class guides written for the app (Dec 2026): what a first class of each kind is like, what it
// costs, what to bring and how to pick a place. London studios that teach each one are linked
// on the guide's page (lib/related.ts matches them by style tag). General guidance, not medical
// advice; prices are typical ranges, so check each studio's own site.
import type { Guide } from "./types";

type C = {
  id: string; title: string; summary: string; photos: string[]; styles: string[]; tags: string[];
  cost: string; costTier: 0 | 1 | 2 | 3; firstClass: string; wear: string; good: string;
  energy?: "low" | "medium" | "high"; social?: "solo" | "social" | "either";
  first: string[]; bring: string[]; pick: string[]; progress: string[]; safety?: string;
  links?: { label: string; url: string }[];
};
const SAFETY = "Tell the coach about any injuries before class. Stop if something hurts sharply. Not medical advice: check with a doctor if you have a condition.";

function cls(c: C): Guide {
  return {
    id: `gd_class-${c.id}`, kind: "class", category: "movement", title: c.title, summary: c.summary, photos: c.photos,
    tags: ["classes", "fitness", ...c.styles, ...c.tags], costTier: c.costTier, costText: c.cost, timeText: c.firstClass,
    energy: c.energy ?? "high", social: c.social ?? "social",
    facts: [["Typical cost", c.cost], ["First class", c.firstClass], ["Wear", c.wear], ["Good for", c.good]],
    sections: [
      { heading: "What your first class is like", items: c.first, ordered: true },
      { heading: "What to bring", items: c.bring },
      { heading: "How to pick a gym", items: c.pick },
      { heading: "Getting better", items: [...c.progress, c.safety ?? SAFETY] },
    ],
    links: c.links ?? [],
    steps: ["Pick a London gym below and check its beginner class times", "Book or message them about a free first class", "Go once, then book your second class before you leave"],
  };
}

export const CLASS_GUIDES: Guide[] = [
  cls({
    id: "boxing", title: "Try a boxing class", photos: ["1517438322307-e67111335449", "1549719386-74dfcbf7dbed"], styles: ["boxing"], tags: ["combat-sports", "cardio", "stress-relief"],
    summary: "Boxing fitness is one of the best workouts going: footwork, combinations on pads and bags, and a sweat you can't fake. You never have to spar unless you want to.",
    cost: "About $15–25 a drop-in, $100–180 a month", costTier: 2, firstClass: "60 min, no contact", wear: "Gym clothes, indoor runners", good: "Cardio, confidence, stress relief",
    first: ["Skipping rope or shadowboxing to warm up.", "The coach teaches stance, guard and the jab-cross.", "Rounds on the heavy bag or partner pads: 2–3 minutes on, 1 off.", "Core and conditioning to finish."],
    bring: ["Hand wraps (about $10; ask the coach to show you how to wrap)", "Water bottle and a small towel", "Gloves: most gyms lend them for a first class; buy 12–14 oz later"],
    pick: ["Look for a 'boxing fundamentals' or 'boxing fitness' class, not competition training.", "Ask whether sparring is optional (it should be).", "Visit at class time: a good gym has coaches correcting form, not just shouting."],
    progress: ["Learn the six basic punches (jab, cross, two hooks, two uppercuts) and drill them on the bag.", "After 2–3 months, ask about technical sparring if you're curious.", "Skip rope 10 minutes at home to sharpen footwork."],
  }),
  cls({
    id: "muay-thai", title: "Muay Thai and kickboxing for beginners", photos: ["1773289337835-7703c1f03d59", "1773289338244-b3e881c7020c", "1525680996651-0222228be6f0"], styles: ["muay-thai", "kickboxing"], tags: ["combat-sports", "cardio"],
    summary: "Thailand's 'art of eight limbs': punches, kicks, knees and elbows. Classes are hard, friendly and very good at getting you fit. Kickboxing is the same idea with fewer techniques.",
    cost: "About $20–25 a drop-in, $120–180 a month", costTier: 2, firstClass: "60–75 min, light partner drills", wear: "Shorts, t-shirt, barefoot", good: "Full-body fitness, flexibility, self-defence",
    first: ["Warm-up: skipping, shadowboxing, stretching.", "Learn the stance, the teep (push kick) and the roundhouse kick.", "Partner drills on Thai pads: you hit, then you hold.", "Clinch basics or conditioning at the end."],
    bring: ["Hand wraps and water", "Gloves and shin guards are usually lent for a first class", "Flip-flops for the walk to the mat"],
    pick: ["Look for a beginners or 'fundamentals' class on the schedule.", "Ask how sparring works: it should be optional and controlled.", "Check that classes are taught by someone with real Muay Thai experience."],
    progress: ["Kick a heavy bag 50 times per side after class to build shins and timing.", "Expect sore hips and shins for a few weeks: that's normal.", "After a few months, try a local smoker or interclub as a spectator."],
  }),
  cls({
    id: "bjj", title: "Brazilian jiu-jitsu: your first month", photos: ["1564415315949-7a0c4c73aab4", "1656653121475-e33829581294"], styles: ["bjj", "grappling"], tags: ["combat-sports", "problem-solving"],
    summary: "BJJ is grappling: no punches or kicks, just position, leverage and submissions. It's like physical chess, very social, and the smaller person can win with technique.",
    cost: "About $120–180 a month; a gi is about $80–150", costTier: 2, firstClass: "60 min fundamentals class", wear: "Rash guard and shorts (no-gi) or a borrowed gi", good: "Problem-solvers, fitness, friendships",
    first: ["Warm-up drills: shrimping, bridging, rolls.", "Learn one position and one technique (for example, a guard pass or an escape).", "Drill it with a partner, slowly.", "'Positional rolling' or watching the open roll at the end; beginners are often told to sit the first one out."],
    bring: ["Water, a towel and flip-flops", "No-gi: rash guard and shorts without zippers or pockets", "Short, clean nails and no jewellery: hygiene matters on the mat"],
    pick: ["Pick a gym with a separate fundamentals or beginners class.", "Ask if there's a women's class if that helps you feel comfortable.", "Watch a class: the upper belts should be helpful, not crushing newcomers."],
    progress: ["Go 2–3 times a week for the first three months; it starts to click around month two.", "Tap early and often. Nobody cares, and it keeps you training.", "Take notes after class on the one thing you learned."],
  }),
  cls({
    id: "mma", title: "MMA and wrestling classes, without fighting", photos: ["1780476870650-5f5ef733c78e", "1773289337835-7703c1f03d59"], styles: ["mma", "wrestling"], tags: ["combat-sports", "strength"],
    summary: "Mixed martial arts blends striking, wrestling and grappling. Most people in an MMA gym never compete; they come for the variety and the fitness. Wrestling classes build serious strength.",
    cost: "About $140–200 a month for unlimited classes", costTier: 2, firstClass: "60 min, technique and drills", wear: "Shorts, rash guard or t-shirt", good: "Variety, strength, conditioning",
    first: ["Warm-up and footwork.", "A striking or takedown technique, drilled with a partner.", "Transitions: how a takedown becomes a grappling position.", "Conditioning circuit."],
    bring: ["Hand wraps, water, towel", "A mouthguard if you'll do any contact (about $10–30)", "Gloves are often lent at first"],
    pick: ["Choose a gym that runs separate beginner classes in boxing, kickboxing and BJJ; MMA class comes after the basics.", "Ask about sparring rules and how often it happens.", "Unlimited memberships make it easy to try every discipline."],
    progress: ["Spend your first months in the separate striking and BJJ classes.", "Add one wrestling class a week: it fixes almost everyone's weak spot.", "If you get curious about competing, ask about amateur interclubs."],
  }),
  cls({
    id: "karate-taekwondo", title: "Karate, taekwondo and traditional martial arts as an adult", photos: ["1555597408-26bc8e548a46", "1564415315949-7a0c4c73aab4"], styles: ["karate", "taekwondo", "martial-arts", "jiu-jitsu", "self-defence"], tags: ["discipline", "flexibility"],
    summary: "Traditional martial arts use belts, patterns (kata) and a clear path from white belt to black. Adult classes are calmer than you'd think, and the structure keeps you showing up.",
    cost: "About $90–150 a month, plus a uniform and belt testing fees", costTier: 2, firstClass: "45–60 min, no contact", wear: "Comfortable clothes; buy a uniform later", good: "Structure, flexibility, self-defence",
    first: ["A bow and a short warm-up.", "Basic stances, blocks and strikes, done in lines.", "A simple pattern (kata) or partner drill.", "Kicks and flexibility work."],
    bring: ["Water and comfortable clothes you can kick in", "Bare feet on the mat (bring sandals)"],
    pick: ["Ask if there's an adult-only class: many schools are mostly kids.", "Ask how belt testing works and what it costs.", "Watch a class to see whether you like the pace and the teacher."],
    progress: ["Practise your pattern for 10 minutes at home between classes.", "Expect a new belt every 3–6 months at first.", "Stretch daily for better kicks."],
  }),
  cls({
    id: "pole-fitness", title: "Pole fitness: the strength workout that's secretly fun", photos: ["1524594152303-9fd13543fe6e"], styles: ["pole"], tags: ["dance", "strength", "confidence"],
    summary: "Pole classes build grip, shoulder and core strength faster than most gym routines, with spins and moves as goals. Beginner classes assume zero strength and zero dance experience.",
    cost: "About $20–30 a drop-in, class packs cheaper", costTier: 2, firstClass: "60 min beginner class", wear: "Shorts and a tank top (skin grips the pole)", good: "Upper-body strength, confidence",
    first: ["Warm-up and wrist and shoulder prep.", "Basic walks around the pole and a first spin.", "Strength drills like pole sits or climbs, scaled to you.", "A short sequence put together at the end."],
    bring: ["Water", "No lotion that day: it makes the pole slippery", "Remove rings and bracelets"],
    pick: ["Book a 'level 1' or intro class.", "Check class size: fewer students per pole means more turns.", "Studios usually offer intro packs for new students."],
    progress: ["Expect bruises on your legs at first: they fade as you learn grips.", "Do dead hangs and push-ups at home for strength.", "Film a combo every month to see your progress."],
  }),
  cls({
    id: "spin", title: "Spin and rhythm-riding classes", photos: ["1520877880798-5ee004e3f11e"], styles: ["spin"], tags: ["cardio", "music"],
    summary: "Indoor cycling to loud music in a dark room. You control your own resistance, so the same class works for a first-timer and a marathoner. Rhythm rides add choreography to the beat.",
    cost: "About $20–30 a ride, packs and memberships cheaper", costTier: 2, firstClass: "45 min", wear: "Fitted shorts or leggings, runners or clip-in shoes", good: "Cardio, a quick stress reset",
    first: ["Arrive early: staff help set your seat and handlebar height.", "Warm-up at easy resistance.", "Intervals of climbs and sprints set to the music.", "Cool-down and stretch."],
    bring: ["Water bottle and a small towel", "Most studios have cycling shoes to borrow or rent"],
    pick: ["Book online; popular times fill up.", "Look for an intro offer for new riders.", "Pick a bike near the back for your first class so you can watch others."],
    progress: ["Turn the resistance up a little each class.", "Two rides a week builds real cardio fitness in a month.", "Add one strength day so your legs stay balanced."],
  }),
  cls({
    id: "pilates", title: "Pilates (mat and reformer) for beginners", photos: ["1747239069226-55382c570116"], styles: ["pilates"], tags: ["core", "posture", "low-impact"],
    summary: "Slow, controlled movements that build deep core strength and better posture. Reformer classes use a sliding machine with springs, and they're harder than they look.",
    cost: "Mat about $15–25, reformer about $30–45 a class", costTier: 2, firstClass: "50 min", wear: "Fitted clothes and grip socks", good: "Core, posture, recovering from desk life",
    energy: "medium",
    first: ["The instructor sets up your machine or mat and explains the springs.", "Breathing and core activation.", "Leg, arm and core series, slow and controlled.", "Stretch to finish."],
    bring: ["Grip socks (studios sell them)", "Water"],
    pick: ["Start with an intro or fundamentals class.", "Small classes mean more hands-on corrections.", "Tell the instructor about any back or neck issues."],
    progress: ["Two classes a week for a month is where most people notice a difference.", "Practise a 10-minute mat routine at home between classes."],
  }),
];
