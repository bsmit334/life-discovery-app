import { NextResponse } from "next/server";
import { programFor } from "@/lib/affiliate";
import { applyAffiliate, recordClick } from "@/lib/affiliateServer";
import { applyCreatorId } from "@/lib/creatorEarn";
import { creatorIdsFor } from "@/lib/creators";

export const dynamic = "force-dynamic";

// Outbound referral links: /go?u=<link>&s=<where>&a=<activity id>. Adds our referral ID,
// counts the tap (never who), then forwards. Only forwards to referral-program sites, so this
// can't be used to bounce people to arbitrary pages.
// On a creator's post (&c=<username>&p=<post id>) the creator's own ID is used instead, and Lively's
// never: if the creator hasn't set one for that program, the link goes out plain.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const raw = sp.get("u") ?? "";
  if (!programFor(raw)) return NextResponse.redirect(new URL("/", req.url), 302);
  const creator = sp.get("c") ? await creatorIdsFor(sp.get("c")!) : null;
  const out = creator ? applyCreatorId(raw, creator.ids) : applyAffiliate(raw);
  await recordClick({
    url: raw, program: out.program, affiliated: out.affiliated, src: sp.get("s"), activityId: sp.get("a"), userAgent: req.headers.get("user-agent"),
    creatorId: creator?.id, postId: creator ? sp.get("p") : null,
  });
  const res = NextResponse.redirect(out.url, 302);
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}
