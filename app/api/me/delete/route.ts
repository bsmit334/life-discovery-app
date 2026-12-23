import { api } from "@/lib/session";
import { deleteMyAccount } from "@/lib/services";
import { accountsHere, answer, leaveAccount } from "@/lib/deviceAccounts";

export const POST = api(async (u, req) => {
  const was = await accountsHere();
  await deleteMyAccount(u.id);
  return answer(req, was, await leaveAccount(was));
});
