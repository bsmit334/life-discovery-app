import { api, body } from "@/lib/session";
import { allFlags, setFlag } from "@/lib/flags";
import { referralStats } from "@/lib/affiliateServer";
import { adminPlacements, createPlacement, setPlacementStatus, type PlacementInput } from "@/lib/placements";
import { adminSetPlan, adminSubscriptions } from "@/lib/bizPlans";
import { forgetPhotoCache } from "@/lib/sitephoto";
import { AppError } from "@/lib/errors";
import { addPick, adminPicks, removePick } from "@/lib/picks";
import { adminOrders, endOrder, reviewOrder } from "@/lib/promote";
import { adminClaimTotals } from "@/lib/offers";
import { stripeConfigured } from "@/lib/stripe";

async function overview(adminId: string) {
  const [referrals, placements, subs, picks, orders, claims] = await Promise.all([
    referralStats(adminId), adminPlacements(adminId), adminSubscriptions(adminId), adminPicks(adminId), adminOrders(adminId), adminClaimTotals(adminId),
  ]);
  return { flags: await allFlags(), referrals, placements, subs, picks, orders, claims, stripe: stripeConfigured() };
}

export const GET = api(async (u) => overview(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ action?: string; key?: string; enabled?: boolean; id?: string; status?: string; placement?: PlacementInput; email?: string; plan?: string; months?: number; note?: string; pick?: { activityId?: string; city?: string; note?: string; startsOn?: string; endsOn?: string }; approve?: boolean }>(req);
  if (b.action === "flag") {
    await setFlag(u.id, String(b.key), !!b.enabled);
    forgetPhotoCache();
  }
  else if (b.action === "placement") await createPlacement(u.id, b.placement ?? {});
  else if (b.action === "placement-status") await setPlacementStatus(u.id, String(b.id), String(b.status));
  else if (b.action === "plan") await adminSetPlan(u.id, { email: b.email, plan: b.plan, months: b.months, note: b.note });
  else if (b.action === "pick") await addPick(u.id, b.pick ?? {});
  else if (b.action === "pick-remove") await removePick(u.id, String(b.id));
  else if (b.action === "order-review") await reviewOrder(u.id, String(b.id), !!b.approve, b.note ?? "");
  else if (b.action === "order-end") await endOrder(u.id, String(b.id));
  else throw new AppError(400, "Unknown action.");
  return overview(u.id);
});
