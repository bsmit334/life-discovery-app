import { api, body } from "@/lib/session";
import { adminClaims, adminReviewClaim } from "@/lib/business";

export const GET = api((u) => adminClaims(u.id));
export const POST = api(async (u, req) => {
  const b = await body<{ id: string; approve: boolean }>(req);
  await adminReviewClaim(u.id, String(b.id), !!b.approve);
  return adminClaims(u.id);
});
