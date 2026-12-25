import { recordGrowth } from "@/lib/growth";
import { api } from "@/lib/session";

/** Counted when someone shares or saves their year, for the growth numbers. Nothing about what's in it. */
export const POST = api(async (u) => {
  await recordGrowth("share", { userId: u.id, target: "recap:year" });
  return { ok: true };
});
