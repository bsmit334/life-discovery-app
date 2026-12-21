"use client";
import { useState } from "react";
import { call } from "@/lib/client";

const MESSAGES: Record<string, string> = {
  sent: "Sent. Check your inbox (and spam folder) for a link from Lively.",
  verified: "Your email is already confirmed.",
  too_many: "We've sent a few links already. Please check your inbox or try again in an hour.",
  not_configured: "Email isn't switched on yet, so there's nothing to confirm for now.",
  unavailable: "Email confirmation isn't switched on yet.",
};

export default function VerifyEmailBanner({ email }: { email: string }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="notice row between" style={{ margin: "0 4px 16px", gap: 10 }}>
      <span>
        <b style={{ color: "var(--ink)" }}>Confirm your email.</b> We sent a link to {email}. It lets you reset your password if you ever forget it.
        {msg && <span style={{ display: "block", marginTop: 4 }}>{msg}</span>}
      </span>
      <button
        className="btn sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await call<{ result: string }>("/api/auth/resend-verification");
            setMsg(MESSAGES[r.result] ?? "Done.");
          } catch (e) {
            setMsg((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Resend link
      </button>
    </div>
  );
}
