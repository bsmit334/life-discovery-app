import { AppError } from "@/lib/errors";
import { pinDetails } from "@/lib/mapPins";
import { getActivity } from "@/lib/services";
import { api } from "@/lib/session";

/** The words on a place's card, when its pin is tapped. */
export const GET = api(async (_u, req) => {
  const a = await getActivity((new URL(req.url).searchParams.get("id") ?? "").slice(0, 64));
  if (!a) throw new AppError(404, "Place not found.");
  return pinDetails(a);
}, { public: true });
