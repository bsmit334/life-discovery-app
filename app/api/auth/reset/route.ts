import { api, body } from "@/lib/session";
import { resetPassword } from "@/lib/trust";

export const POST = api(async (_u, req) => {
  const b = await body<{ token: string; password: string }>(req);
  await resetPassword(String(b.token || ""), String(b.password || ""));
  return { ok: true, next: "/login?reset=1" };
}, { public: true });
