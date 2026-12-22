"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { AuthShell } from "./AuthForm";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "off">("idle");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError("");
    try {
      const r = await call<{ available: boolean }>("/api/auth/forgot", { email });
      setState(r.available ? "sent" : "off");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }
  return (
    <AuthShell title="Reset your password">
      {state === "sent" ? (
        <div className="stack" style={{ marginTop: 16 }}>
          <p>If there's a Lively account for <b>{email}</b>, we've sent a link to reset the password. It works for 60 minutes.</p>
          <p className="muted small">Not there after a few minutes? Check your spam or junk folder.</p>
          <Link href="/login" className="btn block">Back to log in</Link>
        </div>
      ) : state === "off" ? (
        <div className="stack" style={{ marginTop: 16 }}>
          <p>Password reset isn't switched on yet. Please <Link href="/contact" className="linkish">contact us</Link> and we'll help you get back in.</p>
          <Link href="/login" className="btn block">Back to log in</Link>
        </div>
      ) : (
        <form onSubmit={submit} style={{ marginTop: 16 }}>
          <p className="muted" style={{ marginTop: 0 }}>Enter the email you signed up with and we'll send you a link to choose a new password.</p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn primary block" disabled={state === "busy"} style={{ marginTop: 20 }}>Send reset link</button>
          <p className="muted small center" style={{ marginTop: 16 }}><Link href="/login" style={{ fontWeight: 600, color: "var(--ink)" }}>Back to log in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      const r = await call<{ next: string }>("/api/auth/reset", { token, password });
      window.location.href = r.next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  if (!token) {
    return (
      <AuthShell title="Reset your password">
        <p style={{ marginTop: 16 }}>This link is missing its code. Open the link from your email again, or ask for a new one.</p>
        <Link href="/forgot-password" className="btn primary block">Send a new link</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="password">New password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} />
          <p className="muted small" style={{ marginTop: 6 }}>At least 8 characters. You'll be signed out on your other devices.</p>
        </div>
        <div className="field">
          <label htmlFor="confirm">Type it again</label>
          <input id="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        </div>
        {error && (
          <p className="error">
            {error} {/expired|already used/.test(error) && <Link href="/forgot-password" style={{ fontWeight: 600 }}>Send a new link</Link>}
          </p>
        )}
        <button className="btn primary block" disabled={busy} style={{ marginTop: 20 }}>Save new password</button>
      </form>
    </AuthShell>
  );
}
