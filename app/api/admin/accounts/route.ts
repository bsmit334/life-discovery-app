import { api, body } from "@/lib/session";
import { adminReviewAccount } from "@/lib/accountReview";

/** Let a new account into Reels and suggestions, or keep it out. */
export const POST = api(async (u, req) => {
  const b = await body<{ username: string; real: boolean }>(req);
  return adminReviewAccount(u.id, String(b.username), b.real === true);
});
