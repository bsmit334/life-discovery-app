import { askHelper, helperMode, helperState } from "@/lib/helper";
import { saveHelperSettings } from "@/lib/helper/store";
import { AppError } from "@/lib/errors";
import { api, body } from "@/lib/session";

/** An answer can take a minute or two when there's a lot to read. */
export const maxDuration = 120;
export const GET = api((u) => helperState(u));
export const POST = api(async (u, req) => askHelper(u, await body(req)));
export const PUT = api(async (u, req) => {
  if (helperMode(u) === "off") throw new AppError(404, "There's nothing here.");
  return saveHelperSettings(u.id, await body(req));
});
