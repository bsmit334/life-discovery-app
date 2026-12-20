import { api, body } from "@/lib/session";
import { addReflection } from "@/lib/services";

export const POST = api(async (u, req) => {
  const b = await body<{ boardItemId?: string; enjoyment: number; wouldDoAgain: boolean; text: string }>(req);
  return addReflection(u.id, b);
});
