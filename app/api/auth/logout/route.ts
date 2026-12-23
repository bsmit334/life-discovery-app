import { api } from "@/lib/session";
import { accountsHere, answer, leaveAccount, leaveAll } from "@/lib/deviceAccounts";

/** Logs out of the account in use. { all: true } logs out of every account on this device. */
export const POST = api(async (_u, req) => {
  const { all } = (await req.json().catch(() => ({}))) as { all?: boolean };
  const was = await accountsHere();
  return answer(req, was, all === true ? await leaveAll(was) : await leaveAccount(was));
}, { public: true });
