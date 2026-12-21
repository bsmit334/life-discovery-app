import { api, body } from "@/lib/session";
import { createStory, storyRings } from "@/lib/stories";

export const GET = api((u) => storyRings(u.id));
export const POST = api(async (u, req) => createStory(u.id, await body(req)));
