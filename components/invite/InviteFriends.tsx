"use client";
import { useEffect, useState } from "react";
import Icon from "../Icon";
import InviteSheet, { type PlanSource } from "./InviteSheet";

/** The "Invite friends" button. Once it has made a plan, tapping it again adds people to that same plan. */
export default function InviteFriends({ title, source, guest, askWhen, className = "btn", auto }: {
  title: string; source: PlanSource; guest?: boolean; askWhen?: boolean; className?: string; /** Open by itself after someone signs up to use it (?invite=1). */ auto?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<{ id: string; people: string[] } | null>(null);
  useEffect(() => { if (auto && !guest && new URLSearchParams(window.location.search).get("invite") === "1") setOpen(true); }, [auto, guest]);
  const start = () => {
    if (guest) window.location.href = `/signup?next=${encodeURIComponent(`${window.location.pathname}?invite=1`)}`;
    else setOpen(true);
  };
  return (
    <>
      <button type="button" className={className} onClick={start}><Icon name="people" size={18} /> {plan ? "Invite more" : "Invite friends"}</button>
      {open && <InviteSheet title={title} source={source} plan={plan ?? undefined} askWhen={askWhen} exclude={plan?.people} onPlan={(p) => setPlan({ id: p.id, people: p.members.map((m) => m.username) })} onClose={() => setOpen(false)} />}
    </>
  );
}
