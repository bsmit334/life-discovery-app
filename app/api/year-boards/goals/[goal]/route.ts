import { api, body } from "@/lib/session";
import { changeYearGoal, cheerYearGoal, removeYearGoal } from "@/lib/yearBoards";

type Ctx = { params: Promise<{ goal: string }> };

/** Reword a goal, tick it off or move its count. */
export const PATCH = api<Ctx>(async (u, req, { params }) => changeYearGoal(u.id, (await params).goal, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, { params }) => removeYearGoal(u.id, (await params).goal));
/** Cheer (word), or take the cheer back (word: null). */
export const POST = api<Ctx>(async (u, req, { params }) => cheerYearGoal(u.id, (await params).goal, (await body(req)).word ?? null));
