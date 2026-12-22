import { api } from "@/lib/session";
import { acceptTerms, termsNoticeDue, TERMS_VERSION } from "@/lib/trust";

export const GET = api(async (u) => ({ due: await termsNoticeDue(u.id), version: TERMS_VERSION }));
export const POST = api(async (u) => {
  await acceptTerms(u.id);
  return { ok: true };
});
