import { saveNote } from "@/lib/photoNotes";
import { api, body } from "@/lib/session";

export const POST = api(async (u, req) => saveNote(u.id, await body(req)));
