"use client";
import { useState } from "react";
import Icon from "./Icon";
import { call } from "@/lib/client";
import { shareLink, shareMessage } from "@/lib/share";

type Kind = "board" | "plan" | "event" | "activity" | "invite";

/**
 * Share anything worth sharing. Signed-in members get a link that counts as their invite (and,
 * for a Life Board or plan, a public page anyone can open). Guests just share the page they're on.
 */
export default function ShareButton({ kind, id, title, text, label = "Share", guest, className = "btn", small }: {
  kind: Kind; id?: string; title: string; text?: string; label?: string; guest?: boolean; className?: string; small?: boolean;
}) {
  const [state, setState] = useState<"idle" | "busy" | "copied">("idle");
  const [err, setErr] = useState("");
  async function share() {
    setErr("");
    setState("busy");
    try {
      const url = guest
        ? window.location.href.replace(/[?&]ref=[^&]*/, "")
        : new URL((await call<{ url: string }>("/api/share", { kind, id })).url, window.location.origin).toString();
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
      <button type="button" className={`${className}${small ? " sm" : ""}`} onClick={share} disabled={state === "busy"}>
        <Icon name="share" size={small ? 14 : 16} />
        {state === "copied" ? "Link copied" : label}
      </button>
      {err && <span className="error small" role="alert">{err}</span>}
    </>
  );
}
