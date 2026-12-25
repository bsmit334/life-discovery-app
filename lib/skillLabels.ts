// The words the browser needs, without pulling the whole list of skills into every page that shows one.
import type { SkillArea, VideoKind } from "./skills";

export const AREAS: Record<SkillArea, string> = {
  gym: "Gym", sports: "Sports", dance: "Dance", music: "Music", performing: "Performing", art: "Art and photography",
  making: "Making and crafts", food: "Cooking and drinks", outdoors: "Outdoors", games: "Games and collecting", beauty: "Beauty and style", home: "Home and car", tech: "Tech and work", learning: "Learning",
};
export const ASK: Record<VideoKind, string> = { lesson: "It teaches how to do it", song: "It teaches a song", doing: "It shows me doing it" };
export const HEADING: Record<VideoKind, string> = { lesson: "Lessons", song: "Songs to learn", doing: "People doing it" };
export const MAX_PICKS = 5;
