"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [form, setForm] = useState({ email: "", name: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [qs, setQs] = useState("");
  useEffect(() => setQs(window.location.search), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await call<{ next: string }>(`/api/auth/${mode}`, form);
      // Come back to the page they were on (only same-site paths), unless they still need onboarding.
      // Invite links (a plan or shared board) work even before onboarding, so new sign-ups land there too.
      const back = new URLSearchParams(window.location.search).get("next") ?? "";
      const invite = /^\/(plan|shared)\/[A-Za-z0-9_]+(\?code=[A-Za-z0-9_-]+)?$/.test(back);
      const safe = back.startsWith("/") && !back.startsWith("//") && (r.next === "/home" || invite);
      window.location.href = safe ? back : r.next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--soft)" }}>
      <div className="panel" style={{ width: "100%", maxWidth: 440, padding: "32px 28px" }}>
      <div className="center">
        <img src="/brand/lively-mark.png" alt="Lively" style={{ width: 48, height: 48, margin: "0 auto 12px", display: "block" }} />
        <h1>{mode === "signup" ? "Find your next first" : "Welcome back"}</h1>
      </div>
      <form onSubmit={submit} style={{ marginTop: 16 }}>
        {mode === "signup" && (
          <div className="field">
            <label htmlFor="name">First name</label>
            <input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="given-name" />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          {mode === "signup" && <p className="muted small" style={{ marginTop: 6 }}>At least 8 characters.</p>}
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn primary block" disabled={busy} style={{ marginTop: 20 }}>
          {mode === "signup" ? "Sign up" : "Log in"}
        </button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        {mode === "signup" ? <>Already have an account? <Link href={`/login${qs}`} style={{ fontWeight: 600, color: "var(--ink)" }}>Log in</Link></> : <>New here? <Link href={`/signup${qs}`} style={{ fontWeight: 600, color: "var(--ink)" }}>Create an account</Link></>}
      </p>
      {mode === "signup" && (
        <p className="muted small center">We only collect your name, email and the preferences you choose to share. You can export or delete everything from your profile.</p>
      )}
      </div>
    </main>
  );
}
