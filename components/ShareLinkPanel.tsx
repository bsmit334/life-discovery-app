"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";

/**
 * The public link to your Life Board or a plan. Off until you tap Share. Anyone with the link can
 * see the titles and photos (never your notes, links or dates), and you can turn it off any time.
 */
export default function ShareLinkPanel({ kind, id, token: initial, title }: { kind: "board" | "plan"; id?: string; token?: string; title: string }) {
  const [token, setToken] = useState(initial);
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = token ? `${origin}/s/${token}` : "";

  async function share() {
    setErr("");
    setBusy(true);
    try {
      let link = url;
      if (!token) {
        const r = await call<{ token: string; url: string }>("/api/share", { kind, id });
        setToken(r.token);
        link = `${window.location.origin}${r.url}`;
      }
      const text = kind === "board" ? "Here's what I want to try. Make your own on Lively:" : `${title}: are you in?`;
      if (navigator.share) {
        try { await navigator.share({ title, text, url: link }); } catch (e) { if ((e as Error).name !== "AbortError") throw e; }
      } else {
        await navigator.clipboard?.writeText(link).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  async function turnOff() {
    if (!token) return;
    await call("/api/share", { token, active: false }, "PATCH").catch((e) => setErr((e as Error).message));
    setToken(undefined);
  }

  return (
    <div className="share-panel">
      <div>
        <b>{kind === "board" ? "Share your board" : "Share with a group"}</b>
        <span className="muted small">
          {token
            ? "Anyone with the link can see it, no account needed."
            : kind === "board" ? "Post it to your story or send it to a friend. Your notes stay private." : "A link for a group chat: anyone with it can see the plan and say they're in."}
        </span>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn primary sm" onClick={share} disabled={busy}>{copied ? "Link copied" : token ? "Share link" : "Share"}</button>
        {token && <button type="button" className="btn sm" onClick={turnOff}>Turn off link</button>}
      </div>
      {err && <p className="error small" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}
