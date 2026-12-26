import type { Metadata } from "next";
import Nav from "@/components/Nav";
import SwipeSolo from "@/components/swipe/SwipeSolo";
import { currentCityId } from "@/lib/city";
import { cityToday } from "@/lib/dates";
import { pageViewer } from "@/lib/session";
import { todayStack } from "@/lib/swipe";
import { cleanMix } from "@/lib/swipeKinds";
import { myStacks, swipeTogetherOn } from "@/lib/swipeTogether";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Swipe through things to do · Lively", description: "Ten things to do a day. Swipe right to save, left to skip, or swipe with friends and see what you both pick." };

/** Today's ten cards. ?mix= picks what kind, ?card= is the one to start with, ?group= sends the stack to that group chat. */
export default async function Page({ searchParams }: { searchParams: Promise<{ mix?: string; card?: string; group?: string }> }) {
  const { mix, card, group } = await searchParams;
  const { user: u, id } = await pageViewer();
  const city = await currentCityId();
  const [stack, together, stacks] = await Promise.all([todayStack(id, city, cleanMix(mix), { first: card }), swipeTogetherOn(), u ? myStacks(u.id) : []]);
  return (
    <main className="page swipe-page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <SwipeSolo key={city} initial={stack} guest={!u} together={together} stacks={stacks} today={cityToday()} group={group && /^[A-Za-z0-9_-]{1,80}$/.test(group) ? group : undefined} />
    </main>
  );
}
