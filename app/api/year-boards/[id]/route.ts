import { AppError } from "@/lib/errors";
import { api, body } from "@/lib/session";
import { addYearGoals, answerYearInvite, bringMyList, changeYearBoard, deleteYearBoard, getYearBoard, inviteToYear, leaveYearBoard } from "@/lib/yearBoards";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (u, _req, { params }) => getYearBoard(u.id, (await params).id));
/** Rename it, or turn its invite link on or off. */
export const PATCH = api<Ctx>(async (u, req, { params }) => changeYearBoard(u.id, (await params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, { params }) => deleteYearBoard(u.id, (await params).id));

/** action: add goals, bring your list from another board, invite, answer an invite, leave or take someone off. */
export const POST = api<Ctx>(async (u, req, { params }) => {
  const { id } = await params;
  const b = await body(req);
  switch (b.action) {
    case "add": return addYearGoals(u.id, id, b);
    case "bring": return bringMyList(u.id, id, b.from);
    case "invite": return inviteToYear(u.id, id, b);
    case "answer": return answerYearInvite(u.id, id, b.yes === true);
    case "leave": return leaveYearBoard(u.id, id, b.who);
    default: throw new AppError(400, "Unknown action.");
  }
});
