import { currentCityId } from "@/lib/city";
import { api, body, GUEST_ID } from "@/lib/session";
import { answerCard, todayStack, undoCard } from "@/lib/swipe";
import { cleanMix } from "@/lib/swipeKinds";

/** Today's stack for one mix (?mix=). Anyone can look. */
export const GET = api(async (u, req) => todayStack(u?.id ?? GUEST_ID, await currentCityId(), cleanMix(new URL(req.url).searchParams.get("mix"))), { public: true });

/** One swipe: { card, yes, mix }, or { card, yes, itemId, undo: true } to take it back. */
export const POST = api(async (u, req) => {
  const b = await body<{ card?: string; yes?: boolean; mix?: string; itemId?: string; undo?: boolean }>(req);
  return b.undo ? undoCard(u.id, b) : answerCard(u.id, { ...b, mix: cleanMix(b.mix) });
});
