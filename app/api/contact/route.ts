import { sendContact } from "@/lib/contact";
import { clientIp, limit } from "@/lib/rateLimit";
import { api, body } from "@/lib/session";
import type { PublicUser } from "@/lib/services";

export const POST = api(async (u: PublicUser | null, req) => {
  const b = await body(req);
  if (b.company) return { ref: "OK" }; // a hidden box people never see: only bots fill it in
  await limit("contact", clientIp(req), 5, 60, "You've sent a few of these already. Please wait an hour before sending another.");
  return sendContact(b, u?.id ?? null);
}, { public: true });
