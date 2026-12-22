import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { currentCityId } from "@/lib/city";
import { getPlan } from "@/lib/friends";
import { addStopWithIdeas, freshIdeas, spotPicker } from "@/lib/nightOut";
import { addOption, pickOption, removeOption, removeStop, reopenNight, setStopTime, settleNight, vote } from "@/lib/planStops";

type Ctx = { params: Promise<{ id: string }> };

/** Spots to add to one stop: ?stop=ID, and &q= to search. */
export const GET = api<Ctx>(async (u, req, ctx) => {
  const q = new URL(req.url).searchParams;
  return spotPicker(u.id, (await ctx.params).id, q.get("stop") ?? "", q.get("q") ?? "", await currentCityId());
});

/** Voting and changing the stops of a night out. Always answers with the plan as it is now. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Record<string, unknown>>(req);
  switch (b.action) {
    case "vote": await vote(u.id, id, b.optionId, b.on !== false); break;
    case "add_spot": await addOption(u.id, id, b); break;
    case "remove_spot": await removeOption(u.id, id, b.optionId); break;
    case "swap": await freshIdeas(u.id, id, b.stopId, await currentCityId()); break;
    case "add_stop": await addStopWithIdeas(u.id, id, b, await currentCityId()); break;
    case "remove_stop": await removeStop(u.id, id, b.stopId); break;
    case "time": await setStopTime(u.id, id, b.stopId, b.timeText); break;
    case "pick": await pickOption(u.id, id, b.optionId); break;
    case "settle": {
      const p = await getPlan(id, u.id);
      if (!p) throw new AppError(404, "Plan not found.");
      await settleNight(u.id, id, p.night, b);
      break;
    }
    case "reopen": await reopenNight(u.id, id); break;
    default: throw new AppError(400, "Unknown action.");
  }
  return getPlan(id, u.id);
});
