import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { createShareLink, recordShare, setShareActive } from "@/lib/growth";

/**
 * Make a share link. Life Boards and plans get a public page (/s/<token>); events and ideas get their own page with ?ref=<your invite code>, so anyone who joins from it is
 * counted as your invite.
 */
export const POST = api(async (u, req) => {
  const b = await body<{ kind: string; id?: string }>(req);
  const id = String(b.id ?? "");
  if (b.kind === "board" || b.kind === "plan") {
    const link = await createShareLink(u.id, b.kind, b.kind === "plan" ? id : undefined);
    return { url: `/s/${link.token}`, token: link.token };
  }
  if (b.kind === "event") {
    const { inviteCode } = await recordShare(u.id, "event", id);
    return { url: `/events/${encodeURIComponent(id)}?ref=${inviteCode}` };
  }
  if (b.kind === "activity") {
    const { inviteCode } = await recordShare(u.id, "activity", id);
    return { url: `/activity/${encodeURIComponent(id)}?ref=${inviteCode}` };
  }
  if (b.kind === "invite") {
    const { inviteCode } = await recordShare(u.id, "invite", "");
    return { url: `/join/${inviteCode}` };
  }
  throw new AppError(400, "Nothing to share.");
});

/** Turn a board or plan link off (or back on). */
export const PATCH = api(async (u, req) => {
  const b = await body<{ token: string; active: boolean }>(req);
  return setShareActive(u.id, String(b.token ?? ""), !!b.active);
});
