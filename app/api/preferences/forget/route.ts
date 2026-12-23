import { api, body } from "@/lib/session";
import { forgetLearned } from "@/lib/services";

export const POST = api(async (u, req) => forgetLearned(u.id, (await body<{ key?: unknown }>(req)).key));
