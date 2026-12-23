import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { addPollOption, endPoll, pinMessage, pollPlanned, react, votePoll } from "@/lib/chatExtras";
import { editMessage, findCard, reportMessage, unsendMessage } from "@/lib/messages";

type Ctx = { params: Promise<{ id: string }> };
type In = { action?: string; reason?: string; text?: unknown; kind?: unknown; option?: unknown; on?: unknown; planId?: unknown };

/**
 * Something about one message. Yours: unsend, edit { text }, end-poll. Someone else's: report { reason }.
 * Anyone in the chat: react { kind or null }, vote { option, on }, add-option { option }, pin { on }, planned { planId }.
 */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<In>(req);
  switch (b.action) {
    case "unsend": await unsendMessage(u.id, id); break;
    case "report": await reportMessage(u.id, id, b.reason); break;
    case "edit": await editMessage(u.id, id, b.text); break;
    case "react": await react(u.id, id, b.kind ?? null); break;
    case "vote": await votePoll(u.id, id, b.option, b.on !== false); break;
    case "add-option": await addPollOption(u.id, id, b.option, findCard(u.id)); break;
    case "end-poll": await endPoll(u.id, id); break;
    case "planned": await pollPlanned(u.id, id, b.planId); break;
    case "pin": await pinMessage(u.id, id, b.on !== false); break;
    default: throw new AppError(400, "Unknown action.");
  }
  return { ok: true };
});
