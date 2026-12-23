"use client";
import { call } from "./client";
import type { InviteResult } from "./planInvites";
import { forServer, type Invitees } from "./textInvite";

// Numbers to text once the plan's page opens. Only kept in memory, so a reload forgets them.
let waiting: { planId: string; phones: string[] } | null = null;
export const phonesFor = (planId: string) => (waiting?.planId === planId ? waiting.phones : []);
export const donePhones = () => { waiting = null; };

/**
 * Invite people to a plan that was just made, and say which page to go to. If someone couldn't be invited the
 * plan still stands, so it opens with the invite list up, ready to try again. Phone numbers are texted from there.
 */
export async function inviteTo(planId: string, who: Invitees): Promise<string> {
  const url = `/plan/${planId}`;
  waiting = who.phones?.length ? { planId, phones: who.phones } : null;
  if (!who.people.length && !who.groups.length) return url;
  try {
    const r = await call<InviteResult>(`/api/plans/${planId}`, { action: "invite", ...forServer(who) });
    return r.failed.length ? `${url}?invite=1` : url;
  } catch {
    return `${url}?invite=1`;
  }
}
