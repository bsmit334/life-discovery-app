import { api } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { forgetSpot } from "@/lib/usual";

/** Take a place off your usual spots. */
export const DELETE = api(async (u, req) => {
  const id = new URL(req.url).searchParams.get("activityId") ?? "";
  if (!id) throw new AppError(400, "Pick a place.");
  if (!(await forgetSpot(u.id, id))) throw new AppError(503, "Removing usual spots needs a quick database update. Try again soon.");
});
