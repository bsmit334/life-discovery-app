import { NextResponse } from "next/server";
import { programFor } from "@/lib/affiliate";
import { applyAffiliate, recordClick } from "@/lib/affiliateServer";

export const dynamic = "force-dynamic";

// Outbound referral links: /go?u=<link>&s=<where>&a=<activity id>. Adds our referral ID,
// counts the tap (never who), then forwards. Only forwards to referral-program sites, so this
// can't be used to bounce people to arbitrary pages.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const raw = sp.get("u") ?? "";
  if (!programFor(raw)) return NextResponse.redirect(new URL("/", req.url), 302);
  const out = applyAffiliate(raw);
  await recordClick({ url: raw, program: out.program, affiliated: out.affiliated, src: sp.get("s"), activityId: sp.get("a"), userAgent: req.headers.get("user-agent") });
  const res = NextResponse.redirect(out.url, 302);
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}
