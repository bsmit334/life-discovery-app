"use client";
// Swiping alone, shared by /swipe and the card on Home: what gets sent, and what this device remembers.
import { call } from "@/lib/client";
import type { SaveTarget } from "@/lib/savePlaces";
import { STACK_SIZE, type Mix, type SwipeCard, type TodayStack } from "@/lib/swipeKinds";
import type { Answer, Reply } from "./useSwipes";

/** Events are saved as their own line on the board, so they're found by the save. */
export const boardTarget = (c: SwipeCard, itemId?: string): SaveTarget => (c.kind === "event" ? { itemId } : { activityId: c.key.slice("activity:".length) });

export const solo = (guest: boolean, mix: () => Mix) => ({
  send: async (card: SwipeCard, yes: boolean) => (guest ? undefined : call<Reply>("/api/swipe", { card: card.key, yes, mix: mix() })),
  undo: async (a: Answer) => (guest ? undefined : call("/api/swipe", { card: a.card.key, yes: a.yes, itemId: a.reply?.fresh ? a.reply.itemId : undefined, undo: true })),
});

type Day = { guest?: boolean; mixes: Record<string, { card: SwipeCard; yes: boolean }[]> };
const KEY = "lively-swipe";
export function readToday(today: string): Day {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v?.day === today && v.mixes) return v;
  } catch { /* private browsing, or something else's data */ }
  return { mixes: {} };
}
export function writeToday(today: string, d: Day) {
  try { localStorage.setItem(KEY, JSON.stringify({ day: today, ...d })); } catch { /* storage is full or off: today just isn't remembered */ }
}
/** The server's stack with what this device already answered taken out. */
export function withDevice(s: TodayStack, today: string): Pick<TodayStack, "left" | "answered"> {
  const mine = readToday(today).mixes[s.mix] ?? [];
  return { answered: mine, left: s.left.filter((c) => !mine.some((a) => a.card.key === c.key)).slice(0, Math.max(0, STACK_SIZE - mine.length)) };
}
