import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { setFindable } from "@/lib/people";

export const POST = api(async (u, req) => {
  const { findable } = await body(req);
  if (typeof findable !== "boolean") throw new AppError(400, "Choose on or off.");
  return setFindable(u.id, findable);
});
