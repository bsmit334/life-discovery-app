import { api, body } from "@/lib/session";
import { addNote, deleteNote } from "@/lib/cityEvents";

type Ctx = { params: Promise<{ id: string }> };
/** Add a tip, meetup, link or deal to an event, or ({ delete: noteId }) remove your own. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const b = await body<{ kind: string; text: string; url?: string; delete?: string }>(req);
  if (b.delete) return deleteNote(u.id, String(b.delete));
  return addNote(u.id, (await ctx.params).id, b);
});
