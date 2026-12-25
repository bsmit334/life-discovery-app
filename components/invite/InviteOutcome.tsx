"use client";
import { useState } from "react";
import type { InviteResult } from "@/lib/planInvites";
import { copyText } from "@/lib/share";
import { inviteText, showPhone, smsHref } from "@/lib/textInvite";
import Icon from "../Icon";

const list = (n: string[]) => (n.length < 2 ? n.join("") : n.length > 4 ? `${n.slice(0, 3).join(", ")} and ${n.length - 3} more` : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

/** Who was invited and how, in words. */
export const told = (r: Partial<InviteResult>) => [
  r.invited?.length ? `${list(r.invited)} ${r.invited.length === 1 ? "is" : "are"} invited.` : "",
  r.groups?.length ? `The plan is in ${list(r.groups)}.` : "",
  r.messaged?.length ? `${list(r.messaged)} ${r.messaged.length === 1 ? "has" : "have"} it as a message.` : "",
].filter(Boolean);

/** One button per number. Each opens the phone's own Messages app with the plan written out, ready to send. */
export function TextThem({ phones, plan, url, says }: { phones: string[]; plan: { title: string; planDate?: string; timeText?: string }; url: string; /** The whole text, for something that isn't a plan. */ says?: string }) {
  const [opened, setOpened] = useState<string[]>([]);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const text = says ?? inviteText(plan, url);
  return (
    <div className="inv-texts">
      {phones.map((p) => {
        const again = opened.includes(p);
        return <a key={p} className={`btn block ${again ? "" : "primary"}`} href={smsHref(p, text)} onClick={() => setOpened((o) => [...new Set([...o, p])])}><Icon name={again ? "check" : "chat"} size={18} /> {again ? "Text again" : "Text"} {showPhone(p)}</a>;
      })}
      <p className="muted small">Opens your Messages app with the {says ? "text" : "plan"} written out. You press send. Lively doesn&apos;t keep the number.</p>
      <button type="button" className="linkish small inv-note" onClick={async () => setCopied((await copyText(text)) ? "yes" : "no")}>{copied === "yes" ? "Message copied" : "Copy the message instead"}</button>
      {copied === "no" && <p className="small" style={{ overflowWrap: "anywhere" }}>{text}</p>}
    </div>
  );
}
