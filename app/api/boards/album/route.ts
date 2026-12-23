import { api, body } from "@/lib/session";
import { startAlbum } from "@/lib/sharedAlbums";

/** Start a shared album, empty or from one of your own. */
export const POST = api(async (u, req) => startAlbum(u.id, await body(req)));
