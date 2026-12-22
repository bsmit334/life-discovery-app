import { api, body } from "@/lib/session";
import { highlightChoices, highlightsFor, saveHighlight } from "@/lib/highlights";

/** Your highlights, and the posts and stories you could add. */
export const GET = api(async (u) => ({ highlights: await highlightsFor(u.id, u.id), choices: await highlightChoices(u.id) }));

export const POST = api(async (u, req) => saveHighlight(u.id, null, await body(req)));
