import { currentCityId } from "@/lib/city";
import { api, body } from "@/lib/session";
import { addCommunityItem, deleteOwnAddition, updateOwnAddition, type AddInput } from "@/lib/community";

/** A member adds a place, activity or skill. It goes live right away (reportable). */
export const POST = api(async (u, req) => addCommunityItem(u.id, await body<AddInput>(req), await currentCityId()));

/** Fix something you added yourself. */
export const PATCH = api(async (u, req) => {
  const b = await body<AddInput & { id: string; removePhoto?: boolean }>(req);
  return updateOwnAddition(u.id, String(b.id ?? ""), b);
});

export const DELETE = api(async (u, req) => {
  const { id } = await body<{ id: string }>(req);
  await deleteOwnAddition(u.id, id);
  return { ok: true };
});
