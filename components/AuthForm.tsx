"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { COMMUNITIES } from "@/lib/communities";
import { clearRef, readRef } from "@/lib/refClient";
import type { Changed, DeviceAccount } from "@/lib/deviceAccounts";
import { changedAccount, switchTo } from "./accounts";
import Avatar from "./Avatar";
import BirthDate from "./BirthDate";

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--soft)" }}>
      <div className="panel" style={{ width: "100%", maxWidth: 440, padding: "32px 28px" }}>
        <div className="center">
          <Link href="/" aria-label="Lively home">
            <img src="/brand/lively-logo.png" alt="Lively" style={{ height: 44, width: "auto", margin: "0 auto 14px", display: "block" }} />
          </Link>
          <h1>{title}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}

const linkStyle = { fontWeight: 600, color: "var(--ink)" } as const;

export default function AuthForm({ mode, notice, here = [] }: { mode: "login" | "signup"; notice?: string; /** Accounts already signed in on this device. */ here?: DeviceAccount[] }) {
  const me = here.find((a) => a.current);
  const [form, setForm] = useState({ email: "", name: "", password: "", birthDate: "", acceptTerms: false, community: "", communityNote: "" });
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [qs, setQs] = useState("");
  const [showCommunity, setShowCommunity] = useState(false);
  useEffect(() => {
    setQs(window.location.search);
    // Arriving from a campus page or poster (/signup?community=western) picks the school for them.
    const c = new URLSearchParams(window.location.search).get("community");
    if (c && COMMUNITIES.some((x) => x.slug === c)) { setForm((f) => ({ ...f, community: c })); setShowCommunity(true); }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && form.password !== again) {
      setError("The two passwords don't match. Type them again.");
      document.getElementById("again")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const ref = mode === "signup" ? readRef() : null;
      const data = mode === "signup" ? { ...form, ref: ref?.code, source: ref?.source } : { email: form.email, password: form.password };
      const r = await call<Changed>(`/api/auth/${mode}`, data);
      if (mode === "signup") clearRef();
      // Come back to the page they were on (only same-site paths), unless they still need onboarding.
      // Invite links (a plan or shared board) work even before onboarding, so new sign-ups land there too.
      const back = new URLSearchParams(window.location.search).get("next") ?? "";
      const invite = /^\/(plan|shared|2027\/join)\/[A-Za-z0-9_]+(\?(code|ref)=[A-Za-z0-9_-]+)?$/.test(back);
      const safe = back.startsWith("/") && !back.startsWith("//") && (r.next === "/home" || invite);
      // New sign-ups still go through onboarding first, then on to the page they came from.
      const later = back.startsWith("/") && !back.startsWith("//") && r.next === "/onboarding" ? `/onboarding?next=${encodeURIComponent(back)}` : r.next;
      await changedAccount(r, safe ? back : later);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function use(id: string) {
    setBusy(true);
    setError("");
    try {
      const back = new URLSearchParams(window.location.search).get("next") ?? "";
      await switchTo(id, /^\/(?![/\\])/.test(back) ? back : undefined);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthShell title={me ? (mode === "signup" ? "Create another account" : "Add an account") : mode === "signup" ? "Find your next first" : "Welcome back"}>
      {me && <p className="muted center" style={{ margin: "8px 0 0" }}>You&apos;ll stay signed in as {me.username} and can switch between them any time. <Link href="/home" style={linkStyle}>Go back</Link></p>}
      {!me && here.length > 0 && (
        <div style={{ marginTop: 16 }}>
          {here.map((a) => (
            <button key={a.id} type="button" className="acc-row" disabled={busy} onClick={() => use(a.id)}>
              <Avatar p={a} size={44} /><span className="acc-who"><b className="ellipsis">Continue as {a.username}</b><span className="muted small ellipsis">{a.name}</span></span>
            </button>
          ))}
        </div>
      )}
      {notice && <p className="notice" style={{ marginTop: 16 }}>{notice}</p>}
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
          <input id="password" type={show ? "text" : "password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          {mode === "signup" && <p className="muted small" style={{ marginTop: 6 }}>At least 8 characters.</p>}
          {mode === "login" && (
            <p className="small" style={{ marginTop: 8, textAlign: "right" }}>
              <Link href="/forgot-password" style={linkStyle}>Forgot password?</Link>
            </p>
          )}
        </div>
        {mode === "signup" && (
          <>
            <div className="field">
              <label htmlFor="again">Type your password again</label>
              <input id="again" type={show ? "text" : "password"} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" aria-describedby="again-note" />
              <div className="row between" style={{ marginTop: 6, minHeight: 20 }}>
                <span id="again-note" className="small" role="status" style={{ color: again && again === form.password ? "var(--accent)" : "var(--bad)" }}>
                  {!again ? "" : again === form.password ? "They match." : form.password.startsWith(again) ? "" : "These don't match yet."}
                </span>
                <button type="button" className="linkish small" aria-pressed={show} onClick={() => setShow(!show)}>{show ? "Hide passwords" : "Show passwords"}</button>
              </div>
            </div>
            <BirthDate lastYear={new Date().getFullYear() - 18} onChange={(birthDate) => setForm((f) => ({ ...f, birthDate }))} />
            {!showCommunity ? (
              <button type="button" className="linkish small" style={{ marginTop: 14 }} onClick={() => setShowCommunity(true)}>Add your school or community (optional)</button>
            ) : (
              <div className="field">
                <label htmlFor="community">School or community <span className="muted">(optional)</span></label>
                <select id="community" value={form.community} onChange={(e) => setForm({ ...form, community: e.target.value })}>
                  <option value="">None or prefer not to say</option>
                  <optgroup label="London">
                    {COMMUNITIES.filter((c) => c.city === "london").map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </optgroup>
                  <optgroup label="Toronto">
                    {COMMUNITIES.filter((c) => c.city === "toronto").map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </optgroup>
                  <option value="other">Mine isn't listed</option>
                </select>
                {form.community && (
                  <input aria-label={form.community === "other" ? "Your school or community" : "Club, team or program (optional)"} placeholder={form.community === "other" ? "Type your school, club or community" : "Club, team or program (optional)"} maxLength={60} value={form.communityNote} onChange={(e) => setForm({ ...form, communityNote: e.target.value })} style={{ marginTop: 8 }} />
                )}
                <p className="muted small" style={{ marginTop: 6 }}>Helps us show what's popular with people like you. Nobody else sees it.</p>
              </div>
            )}
            <label className="cremote" style={{ alignItems: "flex-start", fontWeight: 400, marginTop: 16 }}>
              <input type="checkbox" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} style={{ marginTop: 2, flexShrink: 0 }} />
              <span className="small" style={{ fontSize: 13 }}>
                I'm 18 or older and I agree to the <Link href="/terms" target="_blank" style={linkStyle}>Terms</Link> and <Link href="/privacy" target="_blank" style={linkStyle}>Privacy Policy</Link>.
              </span>
            </label>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn primary block" disabled={busy} style={{ marginTop: 20 }}>
          {mode === "signup" ? "Sign up" : "Log in"}
        </button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        {mode === "signup" ? <>Already have an account? <Link href={`/login${qs}`} style={linkStyle}>Log in</Link></> : <>New here? <Link href={`/signup${qs}`} style={linkStyle}>Create an account</Link></>}
      </p>
      {mode === "signup" && (
        <p className="muted small center">Make travel or food content? <Link href="/creators" style={linkStyle}>Lively for creators</Link></p>
      )}
      {mode === "signup" && (
        <p className="muted small center">We ask for your name, email and what you like, and keep what you save and do in the app so your picks fit you. You can download or delete everything from Settings.</p>
      )}
    </AuthShell>
  );
}
