"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { CONTACT_KINDS, type ContactKind } from "@/lib/contactKinds";

export default function ContactForm({ kind, email, link }: { kind: ContactKind; email: string; link: string }) {
  const [f, setF] = useState({ kind, name: "", email, link, message: "", goodFaith: false, company: "" });
  const [state, setState] = useState<"idle" | "busy">("idle");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");
  const legal = f.kind === "copyright";
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setErr("");
    try {
      setRef((await call<{ ref: string }>("/api/contact", f)).ref);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setState("idle");
    }
  }
  if (ref) return <p className="notice" role="status"><b style={{ color: "var(--ink)" }}>We got it.</b> Your reference is {ref}. We&apos;ll reply to {f.email}.</p>;
  return (
    <form className="contact-form stack" onSubmit={submit}>
      <div><label htmlFor="ck">What is this about?</label>
        <select id="ck" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ContactKind })}>
          {(Object.keys(CONTACT_KINDS) as ContactKind[]).map((k) => <option key={k} value={k}>{CONTACT_KINDS[k]}</option>)}
        </select>
      </div>
      <div><label htmlFor="cn">Your {legal ? "full " : ""}name{!legal && <span className="muted"> (optional)</span>}</label><input id="cn" autoComplete="name" maxLength={120} required={legal} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label htmlFor="ce">Email we can reply to</label><input id="ce" type="email" autoComplete="email" maxLength={200} required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div><label htmlFor="cl">Link to the page or post{!legal && <span className="muted"> (optional)</span>}</label><input id="cl" maxLength={500} required={legal} value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></div>
      <div><label htmlFor="cm">{legal ? "What work is it, and where can we see the original?" : "What happened, and what would you like us to do?"}</label><textarea id="cm" maxLength={4000} required value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
      <div className="hp" aria-hidden="true"><label htmlFor="cc">Company</label><input id="cc" tabIndex={-1} autoComplete="off" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
      {legal && (
        <label className="check"><input type="checkbox" checked={f.goodFaith} onChange={(e) => setF({ ...f, goodFaith: e.target.checked })} /><span>I own this work or act for the owner, I believe this use isn&apos;t allowed, and what I&apos;ve written is accurate.</span></label>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary" disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send"}</button>
    </form>
  );
}
