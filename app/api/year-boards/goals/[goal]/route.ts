import { AppError } from "@/lib/errors";
import { api, body } from "@/lib/session";
import { changeYearGoal, cheerYearGoal, logYearGoal, removeYearGoal, removeYearLog, yearLogs } from "@/lib/yearBoards";

type Ctx = { params: Promise<{ goal: string }> };

/** Everything added to one of your goals. */
export const GET = api<Ctx>(async (u, _req, { params }) => yearLogs(u.id, (await params).goal));
/** Reword a goal, change how it's tracked, or tick it off. */
export const PATCH = api<Ctx>(async (u, req, { params }) => changeYearGoal(u.id, (await params).goal, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, { params }) => removeYearGoal(u.id, (await params).goal));

/** action: add progress, take some back, or cheer (word, or null to take it back). */
export const POST = api<Ctx>(async (u, req, { params }) => {
  const { goal } = await params;
  const b = await body(req);
  switch (b.action) {
    case "log": return logYearGoal(u.id, goal, b);
    case "unlog": return removeYearLog(u.id, goal, String(b.log ?? ""));
    case "cheer": return cheerYearGoal(u.id, goal, b.word ?? null);
    default: throw new AppError(400, "Unknown action.");
  }
});
