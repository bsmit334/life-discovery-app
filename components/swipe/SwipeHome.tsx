import type { ReactNode } from "react";
import type { CityId } from "@/lib/cities";
import { cityToday } from "@/lib/dates";
import type { Recommendation } from "@/lib/recommend";
import { todayStack } from "@/lib/swipe";
import HomeStack from "./HomeStack";

/**
 * The swipe section partway down Home: today's stack, swipeable right there. A tap opens that card's own page. Once today's
 * cards are done it steps aside for `after`. Pass `feed` if the page already has it, so it isn't worked out twice.
 */
export default async function SwipeHome({ userId, city, feed, after = null }: { userId: string; city: CityId; feed?: Recommendation[]; after?: ReactNode }) {
  const stack = await todayStack(userId, city, "all", { feed }).catch((e) => { console.error("swipe on Home failed", e); return null; });
  return stack?.left.length ? <HomeStack initial={stack} today={cityToday()} /> : after;
}
