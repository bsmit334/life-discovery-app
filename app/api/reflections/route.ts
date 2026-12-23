import { api, body } from "@/lib/session";
import { addReflection, listReflections } from "@/lib/services";

export const GET = api((u) => listReflections(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ boardItemId?: string; enjoyment: number; wouldDoAgain: boolean; text: string; title?: string; date?: string }>(req);
  return addReflection(u.id, b);
});
