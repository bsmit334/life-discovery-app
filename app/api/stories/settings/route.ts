import { api, body } from "@/lib/session";
import { getStorySettings, saveStorySettings, setStoryPerson } from "@/lib/stories";

export const GET = api((u) => getStorySettings(u.id));
export const PATCH = api(async (u, req) => saveStorySettings(u.id, await body(req)));
/** Close friends, hidden from, muted. */
export const POST = api(async (u, req) => setStoryPerson(u.id, await body(req)));
