import { api, body } from "@/lib/session";
import { blockedAccounts, getMessageSettings, saveMessageSettings } from "@/lib/messages";

export const GET = api(async (u) => ({ ...(await getMessageSettings(u.id)), blocked: await blockedAccounts(u.id) }));

export const POST = api(async (u, req) => {
  const b = await body<{ allowRequests?: boolean }>(req);
  await saveMessageSettings(u.id, b.allowRequests !== false);
  return getMessageSettings(u.id);
});
