import { api, body } from "@/lib/session";
import { shareToPeople } from "@/lib/messages";

/** { usernames, share: { kind: "activity" | "post" | "plan", id }, note? } */
export const POST = api(async (u, req) => {
  const b = await body<{ usernames?: unknown; share?: unknown; note?: unknown }>(req);
  return shareToPeople(u.id, b.usernames, b.share, b.note);
});
