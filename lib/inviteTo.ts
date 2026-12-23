"use client";
import { call } from "./client";
import type { InviteResult, Who } from "./planInvites";

/**
 * Invite people to a plan that was just made, and say which page to go to. If someone couldn't be invited the
 * plan still stands, so it opens with the invite list up, ready to try again.
 */
export async function inviteTo(planId: string, who: Who): Promise<string> {
  const url = `/plan/${planId}`;
  if (!who.people.length && !who.groups.length) return url;
  try {
    const r = await call<InviteResult>(`/api/plans/${planId}`, { action: "invite", ...who });
    return r.failed.length ? `${url}?invite=1` : url;
  } catch {
    return `${url}?invite=1`;
  }
}
