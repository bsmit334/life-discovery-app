// Guides: original, in-depth content (recipes, big trips, career skills, certifications,
// side businesses, workouts, local teams). Each guide is also an activity (id "gd_<slug>"),
// so it can be saved to a Life Board, planned with a date and shown in the feed. The long
// content below lives in code and is rendered on the activity page.
import type { Category, Energy, Social } from "../types";

export type GuideKind = "recipe" | "bigtrip" | "skill" | "cert" | "business" | "workout" | "team" | "class" | "style" | "hobby" | "hood";

export interface GuideSection {
  heading: string;
  items?: string[];
  ordered?: boolean;
  text?: string;
}

export interface Guide {
  id: string; // gd_<slug>
  kind: GuideKind;
  category: Category;
  title: string;
  summary: string;
  photos: string[]; // Unsplash ids; the first is the cover
  photoNote?: string;
  tags: string[];
  costTier: 0 | 1 | 2 | 3;
  costText: string;
  timeText: string;
  energy: Energy;
  social: Social;
  facts: [string, string][];
  sections: GuideSection[];
  links: { label: string; url: string }[];
  steps: string[]; // "How to begin"
  // Optional place (teams, venues)
  address?: string;
  lat?: number;
  lng?: number;
  website?: string;
}

export interface BigTrip extends Guide {
  place: string;
  days: string;
  budget: string;
  bestTime: string;
  flight: string;
}
