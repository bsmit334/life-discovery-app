"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { DeviceAccount } from "@/lib/deviceAccounts";
import { logOut, switchTo } from "./accounts";
import Avatar from "./Avatar";
import Icon from "./Icon";

const MAX = 5; // same as MAX_ACCOUNTS on the server

/** The accounts signed in on this device: tap one to use it, add another, or log out. */
function AccountSheet({ onClose }: { onClose: () => void }) {
  const [accounts, setAccounts] = useState<DeviceAccount[] | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/accounts").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => setAccounts(j.accounts)).catch(() => setErr("Couldn't load your accounts. Close this and try again."));
  }, []);
  async function run(what: string, fn: () => Promise<void>) {
    setBusy(what);
    setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); setBusy(""); }
  }
  const me = accounts?.find((a) => a.current);
  const several = (accounts?.length ?? 0) > 1;
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="modal acc-sheet" role="dialog" aria-label="Your accounts" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2>Your accounts</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {accounts?.map((a) => (
          <button key={a.id} className="acc-row" disabled={!!busy} aria-current={a.current || undefined} onClick={() => (a.current ? onClose() : run(a.id, () => switchTo(a.id)))}>
            <Avatar p={a} size={48} />
            <span className="acc-who"><b className="ellipsis">{a.username}</b><span className="muted small ellipsis">{busy === a.id ? "Switching" : a.name}</span></span>
            {a.current && <span className="acc-on"><Icon name="check" size={16} /><span className="sr-only">In use now</span></span>}
          </button>
        ))}
        {!accounts && !err && <p className="muted small" role="status">Loading your accounts</p>}
        {accounts && accounts.length < MAX && (
          <Link href="/login" className="acc-row"><span className="acc-plus"><Icon name="plus" size={22} /></span><b>Add account</b></Link>
        )}
        {accounts && accounts.length >= MAX && <p className="muted small">That&apos;s the most accounts one device can hold. Log out of one to add another.</p>}
        {err && <p className="error" role="alert">{err}</p>}
        {me && <Link href="/settings#ep-user" className="acc-row" onClick={onClose}><span className="acc-plus"><Icon name="edit" size={20} /></span><b>Change username</b></Link>}
        <div className="acc-out">
          <button className="btn block" disabled={!!busy} onClick={() => run("out", () => logOut())}>{busy === "out" ? "Logging out" : several && me ? `Log out of ${me.username}` : "Log out"}</button>
          {several && <button className="btn block" disabled={!!busy} onClick={() => run("all", () => logOut(true))}>{busy === "all" ? "Logging out" : "Log out of all accounts"}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Your username at the top of your own profile. Tap it for your accounts. */
export function AccountName({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <h1><button type="button" className="acc-name" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${username}. Switch account or log out`}>
        <span>{username}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button></h1>
      {open && <AccountSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Top of Settings: who you're signed in as, with switching and logging out. */
export function AccountPanel({ me, email }: { me: { name: string; username: string; avatarUrl?: string }; email: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel acc-panel set-sec" id="accounts">
      <Avatar p={me} size={48} />
      <span className="acc-who"><b className="ellipsis">{me.username}</b><span className="muted small ellipsis">{email}</span></span>
      <button className="btn" onClick={() => setOpen(true)} aria-haspopup="dialog">Switch account or log out</button>
      {open && <AccountSheet onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Setting up a new account: a way back to the one you had. */
export function AccountLink({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  return (
    <p className="muted small center acc-link">
      Signed in as {username}. <button type="button" className="linkish" onClick={() => setOpen(true)} aria-haspopup="dialog">Switch account or log out</button>
      {open && <AccountSheet onClose={() => setOpen(false)} />}
    </p>
  );
}
