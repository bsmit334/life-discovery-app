import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { adminOfficial, adminRevokeClaim } from "@/lib/business";
import { adminClaims, adminDecide, adminPhoneChecked } from "@/lib/claimProof";

const state = async (adminId: string) => ({ claims: await adminClaims(adminId), official: await adminOfficial(adminId) });

export const GET = api((u) => state(u.id));
export const POST = api(async (u, req) => {
  const b = await body<{ id?: string; action?: string; note?: string }>(req);
  const id = String(b.id ?? ""), note = String(b.note ?? "");
  if (b.action === "approve") await adminDecide(u.id, id, true, note);
  else if (b.action === "reject") await adminDecide(u.id, id, false, note);
  else if (b.action === "phone") await adminPhoneChecked(u.id, id);
  else if (b.action === "revoke") await adminRevokeClaim(u.id, id, note);
  else throw new AppError(400, "Unknown action.");
  return state(u.id);
});
