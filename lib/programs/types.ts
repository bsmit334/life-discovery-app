// Training programs: multi-week plans you can follow, by goal or by sport.
export type GoalId = "start" | "muscle" | "strength" | "lean" | "fitness" | "race" | "sport" | "loosen";
export type SportId = "hockey" | "soccer" | "basketball" | "volleyball" | "racquet" | "golf" | "striking" | "grappling" | "climbing" | "snow" | "field" | "baseball" | "running" | "swimming" | "cycling" | "hyrox";
export type LevelId = "new" | "some" | "experienced";
export type KitId = "gym" | "dumbbells" | "none";
export type Muscle = "Legs" | "Glutes and hamstrings" | "Chest" | "Back" | "Shoulders" | "Arms" | "Core" | "Calves";

export interface Exercise {
  name: string;
  group: MoveGroup;
  works: string; // plain words
  how: string; // set-up and the cue that matters most
  swap: string; // easier version, or what to do without the kit
  main?: Muscle[]; // counted as a full set
  also?: Muscle[]; // counted as half a set
}
export type MoveGroup = "Squats and lunges" | "Hinges and hips" | "Pushing" | "Pulling" | "Arms and shoulders" | "Core and carries" | "Jumps, throws and sprints" | "Injury-proofing" | "Mobility" | "Conditioning";

/** One line of a session. `sets` can differ by phase (one entry per phase). */
export interface Move { ex: string; sets: string | string[]; rest?: string; note?: string }
export interface Session { id: string; name: string; time: string; about?: string; warmup?: string[]; moves: Move[] }

/** What to do in one week: each entry is a session id, or its own words (runs, swims, rides). */
export type Entry = string | { title: string; detail?: string };
export interface Week { phase: number; focus: string; days: Entry[] }

export interface Program {
  id: string; // also the activity gd_workout-<id>
  title: string;
  summary: string;
  photo: string; // Unsplash id
  goals: GoalId[];
  sport?: SportId;
  levels: LevelId[];
  days: number; // sessions a week
  minutes: string;
  kit: KitId[]; // every setup it works with
  kitText: string;
  expect: string; // honest result
  fit: string[];
  skip: string[];
  phases: { name: string; about: string }[];
  sessions: Session[];
  weeks: Week[];
  progress: string[]; // how to move up
  test: string[]; // measure in week 1, again at the end
  fuel?: string[];
  inSeason?: string[];
  why: string[]; // what the research says, plain words
  sources: string[];
  related?: string[]; // guide ids
  next: string[]; // program ids
  low?: boolean; // low energy
}
