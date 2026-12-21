// Workout programs written for the app (Dec 2026). General fitness guidance for healthy adults,
// not medical advice: anyone with an injury or condition should check with a doctor or physio first.
import type { Guide } from "./types";

type W = {
  id: string; title: string; summary: string; photo: string; tags: string[];
  level: "Beginner" | "Intermediate" | "All levels"; days: string; length: string; equipment: string;
  energy?: "low" | "medium" | "high"; social?: "solo" | "social" | "either";
  plan: { heading: string; items: string[] }[]; tips: string[];
};
const SAFETY = "Warm up for 5–10 minutes first. Stop if anything hurts sharply. Not medical advice: check with a doctor or physio if you have an injury or condition.";

// First steps that fit the kind of workout: a stretch routine isn't "log what you lifted".
const STEPS = (tags: string[]): string[] =>
  tags.includes("mobility") ? ["Pick a time: after work or before bed", "Do the routine once today, gently and with no pain", "Repeat daily for two weeks and notice what loosens up"]
  : tags.includes("running") ? ["Pick three days a week and put them in your calendar", "Do run 1 this week, slower than you think", "Log each run so you can see the progress"]
  : tags.includes("classes") ? ["Pick a class type below and book a beginner session", "Tell the instructor it's your first class", "Book your second class before you leave"]
  : tags.includes("home") ? ["Clear a space the size of a yoga mat", "Do session 1 today, lighter than you think", "Tick off each session in your calendar"]
  : ["Pick your training days and put them in your calendar", "Do session 1 this week, lighter than you think", "Log what you lifted so you can beat it next time"];

function workout(w: W): Guide {
  return {
    id: `gd_workout-${w.id}`, kind: "workout", category: "movement", title: w.title, summary: w.summary, photos: [w.photo],
    tags: ["workout", "fitness", ...w.tags], costTier: 0, costText: w.equipment, timeText: `${w.days} · ${w.length}`,
    energy: w.energy ?? "high", social: w.social ?? "solo",
    facts: [["Level", w.level], ["How often", w.days], ["Session length", w.length], ["Equipment", w.equipment]],
    sections: [...w.plan.map((p) => ({ heading: p.heading, items: p.items })), { heading: "Coaching tips", items: [...w.tips, SAFETY] }],
    links: [], steps: STEPS(w.tags),
  };
}

export const WORKOUTS: Guide[] = [
  workout({
    id: "beginner-full-body", title: "Your first gym program: full body, 3 days a week", photo: "1761839258420-5c3e2f2e2a74", tags: ["gym", "strength", "beginner"],
    summary: "The best first program is simple: the same few big lifts, three times a week, adding a little weight each time. Expect to feel (and look) different in 8 weeks.",
    level: "Beginner", days: "3 days a week (e.g. Mon/Wed/Fri)", length: "45–60 min", equipment: "Any gym",
    plan: [
      { heading: "Workout A", items: ["Goblet squat: 3 sets of 8–10", "Dumbbell bench press: 3 × 8–10", "Seated cable row: 3 × 10–12", "Romanian deadlift (dumbbells): 3 × 10", "Plank: 3 × 30 seconds"] },
      { heading: "Workout B", items: ["Leg press: 3 × 10–12", "Lat pulldown: 3 × 10–12", "Dumbbell shoulder press: 3 × 8–10", "Walking lunges: 3 × 10 per leg", "Dead bug: 3 × 10 per side"] },
      { heading: "How to run it", items: ["Alternate A and B: week 1 is A-B-A, week 2 is B-A-B.", "Rest 1.5–2 minutes between sets.", "When you hit the top of the rep range on every set, go up 2.5–5 lb next time.", "Run it for 8–12 weeks before switching programs."] },
    ],
    tips: ["Leave 1–2 reps in the tank on every set at first.", "Film a set from the side to check your form.", "Most gyms offer a free intro session: take it."],
  }),
  workout({
    id: "push-pull-legs", title: "Push / pull / legs (6-day split)", photo: "1741478551868-a17b1644228d", tags: ["gym", "strength", "hypertrophy", "intermediate"],
    summary: "A classic bodybuilding-style split for people who love the gym and want to train most days. Each muscle gets hit twice a week.",
    level: "Intermediate", days: "6 days (Push, Pull, Legs, repeat, rest)", length: "60–75 min", equipment: "Full gym",
    plan: [
      { heading: "Push (chest, shoulders, triceps)", items: ["Bench press: 4 × 6–8", "Incline dumbbell press: 3 × 8–10", "Seated dumbbell shoulder press: 3 × 8–10", "Lateral raises: 4 × 12–15", "Cable triceps pushdown: 3 × 10–12"] },
      { heading: "Pull (back, biceps)", items: ["Deadlift or rack pull: 3 × 5", "Pull-ups or lat pulldown: 4 × 6–10", "Chest-supported row: 3 × 8–10", "Face pulls: 3 × 15", "Dumbbell curls: 3 × 10–12"] },
      { heading: "Legs", items: ["Back squat: 4 × 6–8", "Romanian deadlift: 3 × 8–10", "Leg press: 3 × 10–12", "Leg curl: 3 × 12", "Standing calf raise: 4 × 12–15"] },
    ],
    tips: ["Track your lifts in an app or notebook and try to beat last week.", "Sleep 7–9 hours; recovery is where you grow.", "Aim for roughly 1.6 g of protein per kg of body weight a day."],
  }),
  workout({
    id: "upper-lower", title: "Upper / lower strength (4 days)", photo: "1770026136877-8ddf98cd6500", tags: ["gym", "strength", "intermediate"],
    summary: "Four focused sessions a week that build real strength in the squat, bench and deadlift while still leaving time for life.",
    level: "Intermediate", days: "4 days (Upper, Lower, rest, Upper, Lower)", length: "60 min", equipment: "Barbell, rack, dumbbells",
    plan: [
      { heading: "Upper 1 (strength)", items: ["Bench press: 4 × 5", "Barbell row: 4 × 6", "Overhead press: 3 × 8", "Pull-ups: 3 × max", "Curls + triceps: 2 × 12 each"] },
      { heading: "Lower 1 (strength)", items: ["Back squat: 4 × 5", "Romanian deadlift: 3 × 8", "Bulgarian split squat: 3 × 8 per leg", "Hanging knee raise: 3 × 12"] },
      { heading: "Upper 2 (volume)", items: ["Incline dumbbell press: 4 × 10", "Lat pulldown: 4 × 10", "Dumbbell shoulder press: 3 × 10", "Cable row: 3 × 12", "Lateral raise: 3 × 15"] },
      { heading: "Lower 2 (volume)", items: ["Deadlift: 3 × 5", "Front squat or hack squat: 3 × 8", "Walking lunges: 3 × 12 per leg", "Calf raises: 4 × 15"] },
    ],
    tips: ["Add 5 lb to lower-body lifts and 2.5 lb to upper-body lifts when you complete all reps.", "Deload (half the sets) every 6th week."],
  }),
  workout({
    id: "home-bodyweight", title: "No-gym home workout (20 minutes)", photo: "1760084081757-6f918c08403b", tags: ["home", "bodyweight", "beginner", "free"],
    summary: "No equipment, no membership. A 20-minute circuit you can do in your bedroom that builds real strength and conditioning.",
    level: "All levels", days: "3–4 days a week", length: "20 min", equipment: "None (a backpack with books makes it harder)",
    plan: [
      { heading: "The circuit (repeat 4 rounds, 60 s rest between rounds)", items: ["Squats: 15", "Push-ups (knees if needed): 10", "Reverse lunges: 10 per leg", "Pike push-ups or shoulder taps: 10", "Glute bridges: 15", "Plank: 30 seconds", "Jumping jacks: 30 seconds"] },
      { heading: "Make it harder over time", items: ["Week 1–2: 3 rounds", "Week 3–4: 4 rounds", "Week 5+: wear a loaded backpack, or slow down every rep (3 seconds down)"] },
    ],
    tips: ["Do it at the same time every day to build the habit.", "Put on one song you love and start before you can talk yourself out of it."],
  }),
  workout({
    id: "couch-to-5k", title: "Couch to 5K in 9 weeks", photo: "1456613820599-bfe244172af5", tags: ["running", "cardio", "beginner", "free", "outdoors"],
    summary: "Go from not running at all to running 5 km without stopping, with three short sessions a week. Then go run Kiwanis parkrun on a Saturday.",
    level: "Beginner", days: "3 days a week", length: "20–35 min", equipment: "Running shoes", social: "either", energy: "medium",
    plan: [
      { heading: "The plan", items: ["Weeks 1–2: 8 × (run 60 s, walk 90 s)", "Weeks 3–4: 6 × (run 90 s, walk 2 min), then 3 × (run 3 min, walk 90 s)", "Week 5: run 5 min, walk 3 min × 3; end of week: run 20 min", "Week 6: run 10 min, walk 3 min, run 10 min; end of week: run 25 min", "Weeks 7–8: run 25–28 min", "Week 9: run 30 min (about 5 km)"] },
      { heading: "Where to run in London", items: ["Thames Valley Parkway: 40+ km of flat paved path along the river", "Springbank Park", "Kiwanis Park parkrun: free timed 5K every Saturday at 9 a.m."] },
    ],
    tips: ["Run slow enough to talk. Slow is the point.", "Repeat a week if it felt too hard. No rush.", "Get fitted for shoes at a running store if you can."],
  }),
  workout({
    id: "hiit-20", title: "20-minute HIIT conditioning", photo: "1571019613454-1cb2f99b2d8b", tags: ["hiit", "cardio", "home"],
    summary: "Short, hard intervals to get your heart rate way up. Great on busy days or as a finisher after lifting.",
    level: "All levels", days: "2–3 days a week", length: "20 min", equipment: "None, or a bike or rower",
    plan: [
      { heading: "Option 1: bodyweight (40 s work / 20 s rest, 4 rounds)", items: ["Burpees", "Mountain climbers", "Jump squats (or fast air squats)", "High knees", "Rest 1 minute between rounds"] },
      { heading: "Option 2: bike or rower", items: ["5 min easy warm-up", "10 × (30 s hard, 60 s easy)", "5 min easy cool-down"] },
    ],
    tips: ["Hard means hard: you shouldn't be able to talk during the work intervals.", "Don't do HIIT on back-to-back days."],
  }),
  workout({
    id: "kettlebell", title: "Kettlebell basics: one bell, whole body", photo: "1758875570600-8daf8d2f05f3", tags: ["kettlebell", "strength", "home"],
    summary: "One kettlebell (16 kg for most men starting, 8–12 kg for most women) can build strength and conditioning at home.",
    level: "Beginner", days: "3 days a week", length: "30 min", equipment: "One kettlebell",
    plan: [
      { heading: "Learn these first", items: ["Kettlebell deadlift", "Two-hand swing (it's a hip hinge, not a squat or a front raise)", "Goblet squat", "Single-arm row", "Halo"] },
      { heading: "The workout (EMOM: every minute on the minute, 20 minutes)", items: ["Minute 1: 15 swings", "Minute 2: 8 goblet squats", "Minute 3: 8 rows per arm", "Minute 4: rest", "Repeat 5 times"] },
    ],
    tips: ["Snap the hips forward on the swing and let the bell float.", "Book one class or coach session to learn the swing safely."],
  }),
  workout({
    id: "mobility", title: "10-minute daily mobility routine", photo: "1544367567-0f2fcb009e0b", tags: ["mobility", "yoga", "recovery", "low-energy"],
    summary: "Ten minutes a day for less stiffness from sitting, better squats and a calmer brain. Do it after work or before bed.",
    level: "All levels", days: "Daily", length: "10 min", equipment: "A mat or carpet", energy: "low",
    plan: [{ heading: "The routine (about 1 minute each)", items: ["Cat-cow", "World's greatest stretch (each side)", "90/90 hip switches", "Deep squat hold", "Thread the needle (each side)", "Couch stretch for hip flexors (each side)", "Child's pose with slow breathing"] }],
    tips: ["Breathe slowly through the nose; it calms your nervous system.", "Pair it with a habit you already have, like brushing your teeth."],
  }),
  workout({
    id: "core-abs", title: "Core in 12 minutes", photo: "1591258370814-01609b341790", tags: ["core", "abs", "home"],
    summary: "A strong core helps every lift, run and long day of sitting. Three rounds, four moves, no crunches needed.",
    level: "All levels", days: "3 days a week", length: "12 min", equipment: "None", energy: "medium",
    plan: [{ heading: "3 rounds", items: ["Dead bug: 10 per side", "Side plank: 30 s per side", "Hollow hold: 20–30 s", "Bird dog: 10 per side"] }],
    tips: ["Keep your lower back pressed into the floor on dead bugs and hollow holds.", "Visible abs are mostly about nutrition; a strong core is about training."],
  }),
  workout({
    id: "group-classes", title: "Try a group fitness class", photo: "1761839258420-5c3e2f2e2a74", tags: ["classes", "social", "beginner"],
    summary: "Spin, bootcamp, yoga, boxing, climbing: classes give you a coach, a plan and people who notice when you don't show up.",
    level: "All levels", days: "1–3 times a week", length: "45–60 min", equipment: "Usually provided", social: "social",
    plan: [{ heading: "How to pick one", items: ["Want sweat and music? Try spin or HIIT.", "Want strength? Try a barbell or bootcamp class.", "Want calm and mobility? Try yoga.", "Want something new? Try bouldering or boxing.", "Most studios offer a free or cheap first class or intro week."] }],
    tips: ["Arrive 10 minutes early and tell the coach it's your first time.", "Bring a friend for the first one."],
  }),
];
