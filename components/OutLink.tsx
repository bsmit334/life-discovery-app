"use client";
import { sendEvent } from "./track";

/** External link (website, booking, directions) that records a tap so we know which ideas lead to action. */
export default function OutLink({ activityId, href, className, children }: { activityId: string; href: string; className?: string; children: React.ReactNode }) {
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer" onClick={() => sendEvent({ type: "outbound", activityId })}>
      {children}
    </a>
  );
}
