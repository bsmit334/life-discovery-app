// Short workouts to do any day, written for the app (Dec 2026). Multi-week programs live in lib/programs.
// General fitness guidance for healthy adults,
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

/** One-off workouts. The multi-week programs are added from lib/programs. */
export const QUICK_WORKOUTS: Guide[] = [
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
