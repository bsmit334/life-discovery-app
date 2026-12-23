import { startFiles } from "@/lib/chatFiles";
import { api, body } from "@/lib/session";

/** Step 1 of sending photos, videos or a voice message: { files: [{ type, size, small?, w?, h?, seconds?, peaks? }] } gives an upload link for each. */
export const POST = api(async (u, req) => startFiles(u.id, (await body<{ files?: unknown }>(req)).files));
