import { api, body } from "@/lib/session";
import { addSection } from "@/lib/pages";

/** { kind, title? } : add a section to your business page. */
export const POST = api(async (u, req) => addSection(u.id, await body(req)));
