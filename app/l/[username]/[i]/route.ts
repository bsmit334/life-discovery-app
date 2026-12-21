import { NextResponse } from "next/server";
import { creatorLinkTarget } from "@/lib/creators";
import { recordClick } from "@/lib/affiliateServer";
import type { ProgramId } from "@/lib/affiliate";

export const dynamic = "force-dynamic";

// A link from a creator's link in bio: /l/<username>/<n>. The address comes from the creator's
// saved links (never from the request), so this can't bounce people to arbitrary pages. Counts
// the tap for the creator's studio (never who), adds the creator's own referral ID, and forwards.
export async function GET(req: Request, ctx: { params: Promise<{ username: string; i: string }> }) {
  const { username, i } = await ctx.params;
  const index = Number(i);
  const t = Number.isInteger(index) && index >= 0 && index < 8 ? await creatorLinkTarget(decodeURIComponent(username), index) : null;
  if (!t) return NextResponse.redirect(new URL(`/u/${encodeURIComponent(username)}`, req.url), 302);
  await recordClick({ url: t.url, program: t.program as ProgramId | undefined, affiliated: t.affiliated, src: "bio", userAgent: req.headers.get("user-agent"), creatorId: t.creatorId, linkIndex: index });
  const res = NextResponse.redirect(t.url, 302);
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}
