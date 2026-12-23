"use client";
import { useState } from "react";
import Icon from "./Icon";
import { call } from "@/lib/client";
import SendTo from "./messages/SendTo";
import { shareLink, shareMessage } from "@/lib/share";

type Kind = "board" | "plan" | "event" | "activity" | "invite";

/**
 * Share anything worth sharing. Signed-in members get a link that counts as their invite (and,
 * for a Life Board or plan, a public page anyone can open). Guests just share the page they're on.
 * Members send it to friends and group chats inside Lively first; texting or copying the link comes second.
 */
export default function ShareButton({ kind, id, title, text, label = "Share", guest, className = "btn", small }: {
  kind: Kind; id?: string; title: string; text?: string; label?: string; guest?: boolean; className?: string; small?: boolean;
}) {
  const [state, setState] = useState<"idle" | "busy" | "copied">("idle");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const card = !guest && id && (kind === "event" ? "cityEvent" : kind === "activity" || kind === "plan" ? kind : null);
  const makeLink = async () => new URL((await call<{ url: string }>("/api/share", { kind, id })).url, window.location.origin).toString();
  async function share() {
    setErr("");
    setState("busy");
    try {
      const url = guest
        ? window.location.href.replace(/[?&]ref=[^&]*/, "")
        : await makeLink();
      const r = await shareLink(url, title, text ?? `${title} on Lively`);
      const m = shareMessage(r, url);
      if (r === "failed") setErr(m);
      setState(r === "copied" ? "copied" : "idle");
      if (r === "copied") setTimeout(() => setState("idle"), 2200);
    } catch (e) {
      setErr((e as Error).message);
      setState("idle");
    }
  }
  return (
    <>
      <button type="button" className={`${className}${small ? " sm" : ""}`} onClick={card ? () => setSending(true) : share} disabled={state === "busy"}>
        <Icon name="share" size={small ? 14 : 16} />
        {state === "copied" ? "Link copied" : label}
      </button>
      {sending && card && <SendTo share={{ kind: card, id: id! }} getLink={makeLink} text={text ?? `${title} on Lively`} onClose={() => setSending(false)} onDone={(m) => { setToast(m); setTimeout(() => setToast(""), 2400); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      {err && <span className="error small" role="alert">{err}</span>}
    </>
  );
}
