"use client";
import { outHref, outRel } from "@/lib/affiliate";
import { sendEvent } from "./track";

/**
 * External link (website, booking, directions) that records a tap so we know which ideas lead to action.
 * Links to referral-program sites (tickets, tours, stays, courses) go through /go, which adds our
 * referral ID; everything else links straight to the site.
 */
export default function OutLink({ activityId, href, className, children, src = "activity" }: { activityId?: string; href: string; className?: string; children: React.ReactNode; src?: string }) {
  return (
    <a className={className} href={outHref(href, { src, a: activityId })} target="_blank" rel={outRel(href)} onClick={() => activityId && sendEvent({ type: "outbound", activityId })}>
      {children}
    </a>
  );
}
