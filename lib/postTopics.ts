// What a post is about. Optional: a post can pick one, say "Other", or leave it out.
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
  other: "Other",
} as const;
export type PostTopic = keyof typeof POST_TOPICS;
export const isPostTopic = (t: unknown): t is PostTopic => typeof t === "string" && Object.hasOwn(POST_TOPICS, t);
/** The ones worth filtering by: "Other" says nothing about a post, so it isn't a filter. */
export const FILTER_TOPICS = (Object.keys(POST_TOPICS) as PostTopic[]).filter((k) => k !== "other");
/** The closest area of Lively, for posts that aren't tagged to a place or idea. */
export const TOPIC_CATEGORY: Partial<Record<PostTopic, string>> = {
  food: "food", fitness: "movement", outdoors: "movement", making: "creative", music: "creative", travel: "travel", nights: "nightlife", learning: "learning", work: "career", community: "community",
};
