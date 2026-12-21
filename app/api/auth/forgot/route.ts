import { api, body } from "@/lib/session";
import { requestPasswordReset } from "@/lib/trust";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string }>(req);
  return await requestPasswordReset(String(b.email || ""));
}, { public: true });
