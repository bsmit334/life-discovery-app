import { api, body } from "@/lib/session";
import { requestPasswordReset } from "@/lib/trust";
import { clientIp, limit } from "@/lib/rateLimit";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string }>(req);
  await limit("forgot", clientIp(req), 10, 60);
  return await requestPasswordReset(String(b.email || ""));
}, { public: true });
