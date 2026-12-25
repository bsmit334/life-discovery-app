// Core data model. Mirrors the entities suggested in the founding brief so it can
// move to Postgres/Supabase later with one table per type.

import type { AgeRange } from "./ageRange";

export const CATEGORIES = [
  "food",
  "movement",
  "creative",
  "collecting",
  "travel",
  "learning",
  "community",
  "career",
  "nightlife",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  food: "Food & cooking",
  movement: "Movement",
  creative: "Creative pursuits",
  collecting: "Collecting & niche interests",
  travel: "Travel & day trips",
  learning: "Learning",
  community: "Community",
  career: "Career & ambition",
  nightlife: "Nights out",
};

export type Energy = "low" | "medium" | "high";
export type Social = "solo" | "social" | "either";
/** A preset, or a range someone set in dollars: "20-60" or "20+". Read it with lib/ownRange.ts. */
export type Budget = "free" | "low" | "medium" | "any" | `${number}-${number}` | `${number}+`;
export type TimeWindow = "evening" | "weekend" | "flexible";

export type Role = "user" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  createdAt: string;
  username?: string;
}

export type AccountType = "person" | "creator" | "business";

/** What anyone signed in can see about an account. */
export interface Profile {
  id: string;
  username: string;
  name: string;
  bio: string;
  avatarUrl?: string;
  website?: string;
  accountType: AccountType;
  isDemo: boolean;
  /** Link in bio: up to 8 labelled links (creators and businesses show them on their page). */
  links?: ProfileLink[];
  /** The wide picture behind the profile photo: their own photo, or one of ours by id (lib/profileStyle.ts). */
  banner?: Banner;
  pronouns?: string;
  /** What a creator or business is about, like "Fitness" (from CATEGORIES in lib/profileStyle.ts). */
  category?: string;
}

export type Banner = { url: string } | { preset: string };

export interface ProfileLink {
  label: string;
  url: string;
}

export interface Post {
  id: string;
  userId: string;
  mediaKind: "image" | "video";
  mediaUrl: string;
  storagePath?: string;
  caption: string;
  activityId?: string;
  archived: boolean;
  status: "published" | "hidden";
  isDemo: boolean;
  createdAt: string;
  sponsored?: boolean; // "Paid partnership": the poster was paid or gifted something
  format?: "post" | "reel";
  aspect?: "1:1" | "4:5" | "16:9" | "9:16";
  slides?: import("./postMedia").Slide[]; // every photo/video in order (empty on older posts)
}

export interface PostView extends Post {
  author: Profile;
  likes: number;
  liked: boolean;
  activityTitle?: string;
  /** Kept at the front of its author's profile. Only set where the profile's own order matters. */
  pinned?: boolean;
  /** Set on a paid, labelled Featured post in Reels (lib/placements.ts). */
  featured?: { placementId: string; label: string; surface: "home" | "explore" | "reels" };
  /** What's inside its "See more", in a few words (lib/postMore.ts). Missing when there isn't one. */
  more?: string;
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: string;
}

export interface Preferences {
  userId: string;
  onboarded: boolean;
  interests: Category[]; // explicit picks
  curiousAbout: string; // free text "what do you want more of"
  typicalDay: string;
  budget: Budget;
  energy: Energy | "any";
  social: Social;
  time: TimeWindow;
  /** Only if they chose to share it. undefined = not switched on yet (supabase/057). */
  ageRange?: AgeRange | null;
  // Learned weights from feedback, keyed by "cat:<category>" or "tag:<tag>".
  learned: Record<string, number>;
  updatedAt: string;
}

export type ActivityStatus = "published" | "pending" | "rejected" | "hidden";
export type Permission = "demo" | "owned" | "licensed" | "embed-permitted" | "listing";
export type PlaceKind = "venue" | "court" | "park" | "club" | "trip" | "eatery" | "gym" | "shop" | "studio" | "idea";

export interface Media {
  kind: "placeholder" | "image" | "video";
  emoji: string;
  gradient: string; // CSS gradient for placeholder cards
  url?: string; // grid-size image
  large?: string; // detail-size image
  /** The place's own website preview photo, credited and linked back. Shown first; url/large are the fallback. */
  site?: { image: string; label: string; url: string };
  mapTile?: boolean; // the photo is a map of the place (no real photo yet)
}

export interface Activity {
  id: string;
  title: string;
  summary: string;
  category: Category;
  tags: string[];
  costTier: 0 | 1 | 2 | 3; // 0 free, 1 <$25, 2 $25-75, 3 $75+
  costText: string;
  timeText: string;
  skillLevel: "beginner" | "some experience" | "any";
  energy: Energy;
  social: Social;
  location?: string;
  howToBegin: string[];
  bookingUrl?: string;
  media: Media;
  sourceUrl?: string;
  permission: Permission;
  businessId?: string;
  submittedBy?: string; // userId of submitter (business path)
  status: ActivityStatus;
  isDemo: boolean;
  accessibility?: string;
  quality: number; // 0..1, curator-set
  createdAt: string;
  // Real places (London pilot): where it is and how to reach them.
  address?: string;
  lat?: number;
  lng?: number;
  website?: string;
  /** Phone from a hand-checked source (lib/placeInfo.ts); not stored in the database. */
  phone?: string;
  placeKind?: PlaceKind;
}

export interface Business {
  id: string;
  name: string;
  contactEmail: string;
  website?: string;
  ownerUserId?: string;
  createdAt: string;
}

export type FeedbackAction = "interested" | "want_to_try" | "not_for_me";

export interface Feedback {
  id: string;
  userId: string;
  activityId: string;
  action: FeedbackAction;
  createdAt: string;
}

export const BOARD_STATES = ["curious", "want_to_try", "planning", "tried", "ongoing"] as const;
export type BoardState = (typeof BOARD_STATES)[number];
export const BOARD_STATE_LABELS: Record<BoardState, string> = {
  curious: "Curious",
  want_to_try: "Want to try",
  planning: "Planning",
  tried: "Tried",
  ongoing: "Ongoing",
};

export interface BoardItem {
  id: string;
  userId: string;
  activityId?: string;
  postId?: string; // saved from someone's post
  title: string;
  state: BoardState;
  theme: string;
  notes: string;
  links: string[];
  planDate?: string;
  /** Where it is, in their own words. Private like their notes. */
  place?: import("./place").OwnPlace;
  isPrivate: true; // boards are private by default; sharing is out of MVP scope
  createdAt: string;
  updatedAt: string;
}

export interface Reflection {
  id: string;
  userId: string;
  boardItemId?: string;
  activityId?: string;
  enjoyment: 1 | 2 | 3 | 4 | 5;
  wouldDoAgain: boolean;
  text: string;
  createdAt: string;
}

export interface Report {
  id: string;
  userId: string;
  activityId: string;
  reason: string;
  status: "open" | "resolved";
  createdAt: string;
}
