import { currentCityId } from "@/lib/city";
import { api, body } from "@/lib/session";
import { addCommunityItem, deleteOwnAddition, type AddInput } from "@/lib/community";

/** A member adds a place, activity or skill. It goes live right away (reportable). */
export const POST = api(async (u, req) => addCommunityItem(u.id, await body<AddInput>(req), await currentCityId()));

export const DELETE = api(async (u, req) => {
  const { id } = await body<{ id: string }>(req);
  await deleteOwnAddition(u.id, id);
  return { ok: true };
});
