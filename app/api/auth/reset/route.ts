import { api, body } from "@/lib/session";
import { resetPassword } from "@/lib/trust";
import { clientIp, limit } from "@/lib/rateLimit";

export const POST = api(async (_u, req) => {
  const b = await body<{ token: string; password: string }>(req);
  await limit("reset", clientIp(req), 20, 60);
  await resetPassword(String(b.token || ""), String(b.password || ""));
  return { ok: true, next: "/login?reset=1" };
}, { public: true });
