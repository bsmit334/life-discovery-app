import { adminCloseContact } from "@/lib/contact";
import { api, body } from "@/lib/session";

export const POST = api(async (u, req) => {
  const b = await body<{ id?: string; resolution?: string }>(req);
  await adminCloseContact(u.id, String(b.id ?? ""), String(b.resolution ?? ""));
  return { ok: true };
});
