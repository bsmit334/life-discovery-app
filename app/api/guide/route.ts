import { api, body, GUEST_ID } from "@/lib/session";
import { guide, parseAnswers, surprise } from "@/lib/guide";
import { currentCityId } from "@/lib/city";

// Open to signed-out visitors too: it only reads published listings and, for members, their own data.
export const POST = api(async (u, req) => {
  const raw = await body(req);
  const who = u?.id ?? GUEST_ID;
  const answers = parseAnswers(raw);
  const city = await currentCityId();
  if (raw.surprise) return { pick: await surprise(who, answers, Array.isArray(raw.seen) ? raw.seen.slice(-100).map(String) : [], city) };
  return guide(who, answers, city);
}, { public: true });
