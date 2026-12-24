"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { FoundPerson, Relation } from "@/lib/people";
import { say } from "./live";

export const FOLLOW_LABEL: Record<Relation, string> = { friends: "Friends", following: "Following", follows_you: "Follow back", none: "Follow" };
const FLIP: Record<Relation, Relation> = { friends: "follows_you", following: "none", follows_you: "friends", none: "following" };

/** Why someone is in the list. */
export function why(p: FoundPerson, relation: Relation): string {
  if (relation === "friends") return "You're friends";
  if (relation === "follows_you") return "Follows you";
  if (p.invite) return p.invite === "invited_you" ? "Invited you to Lively" : "Joined from your invite";
  if (p.together) return p.together === "chat" ? "In a group chat with you" : "In a plan with you";
  if (p.mutuals) return `${p.mutuals} friend${p.mutuals === 1 ? "" : "s"} in common`;
  return p.accountType === "creator" ? "Creator" : "";
}

/** Follow or unfollow someone found in a list. The button changes right away, and back if it didn't work. */
export function useFollow(p: FoundPerson, relation: Relation, onChange: (r: Relation) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const follows = relation === "friends" || relation === "following";
  async function toggle() {
    setBusy(true);
    setError("");
    onChange(FLIP[relation]);
    try {
      const r = await call<{ notice?: string }>(`/api/users/${p.username}/follow`, { follow: !follows });
      if (r.notice) say(r.notice);
    } catch (e) {
      onChange(relation);
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return { busy, error, follows, toggle, label: follows ? `${FOLLOW_LABEL[relation]}. Unfollow ${p.name}` : `${FOLLOW_LABEL[relation]}: ${p.name}` };
}
