import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { accountsHere, answer, listAccounts, switchAccount } from "@/lib/deviceAccounts";

/** The accounts signed in on this device. */
export const GET = api(async () => ({ accounts: listAccounts(await accountsHere()) }), { public: true });

/** { action: "switch", id } */
export const POST = api(async (_u, req) => {
  const b = await body<{ action?: string; id?: string }>(req);
  if (b.action !== "switch") throw new AppError(400, "Unknown action.");
  const was = await accountsHere();
  return answer(req, was, await switchAccount(was, String(b.id ?? "")));
}, { public: true });
