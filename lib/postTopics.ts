// What a post is about. Lively is for things people do, so every post picks one (or tags a place or idea).
export const POST_TOPICS = {
  food: "Food and drink",
  fitness: "Fitness and sport",
  outdoors: "Outdoors",
  making: "Making and crafts",
  music: "Music and arts",
  style: "Style",
  travel: "Travel",
  nights: "Nights out",
  learning: "Learning a skill",
  work: "My business or work",
  community: "Events and community",
  first: "A first for me",
} as const;
export type PostTopic = keyof typeof POST_TOPICS;
export const isPostTopic = (t: unknown): t is PostTopic => typeof t === "string" && Object.hasOwn(POST_TOPICS, t);
