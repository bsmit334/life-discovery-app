"use client";
// The browser's side of having several accounts on one device: what's kept in the browser stays with the
// account it belongs to, and no tab is left showing one account while acting as another.
import { call } from "@/lib/client";
import { showOnIcon } from "./appIcon";
import type { Changed } from "@/lib/deviceAccounts";

/** Changes whenever the account in use does. Other tabs, and pages kept in memory, notice and reload. */
const STAMP_KEY = "lively-account-changed";
const NOTE_KEY = "lively-account-note";
/** Personal things kept in the browser. Add a key here when a page stores someone's own choices. */
const PERSONAL = ["lively-workout-now", "lively-music-taste", "careerPlans.v1", "lively.boardStyle", "lively-recent-searches", "lively-hidden-days", "lively-year-recap", "lively-hidden-year", "lively-hidden-year-board"];

/** This tab is on its way to a new page already. */
let moving = false;

function carry(from: string | null, to: string | null) {
  if (from === to) return;
  for (const key of PERSONAL) {
    if (from) {
      const v = localStorage.getItem(key);
      if (v === null) localStorage.removeItem(`${key}@${from}`);
      else localStorage.setItem(`${key}@${from}`, v);
      localStorage.removeItem(key);
    }
    // Someone who browsed first and then signed in keeps what they picked while browsing.
    const own = to && localStorage.getItem(`${key}@${to}`);
    if (own) localStorage.setItem(key, own);
  }
}

/** The server switched accounts: tidy the browser, then load everything fresh as the new one. */
export async function changedAccount(c: Changed, next = c.next, note = "", deleted = false) {
  moving = true;
  try {
    carry(c.from, c.to);
    if (deleted) for (const key of PERSONAL) localStorage.removeItem(`${key}@${c.from}`);
  } catch { /* storage blocked */ }
  try {
    sessionStorage.removeItem("lively-terms-checked");
    if (note) sessionStorage.setItem(NOTE_KEY, note);
    localStorage.setItem(STAMP_KEY, String(Date.now()));
  } catch { /* fine */ }
  // Alerts on the lock screen and the number on the icon were for the account that just left.
  if (c.from && c.from !== c.to) {
    showOnIcon(0, []);
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      (await reg?.getNotifications())?.forEach((n) => n.close());
    } catch { /* fine */ }
  }
  window.location.href = next;
}

export async function switchTo(id: string, next?: string) {
  const c = await call<Changed>("/api/accounts", { action: "switch", id });
  await changedAccount(c, next, `Now using ${c.username}`);
}

export async function logOut(all = false) {
  const c = await call<Changed>("/api/auth/logout", { all });
  await changedAccount(c, undefined, c.to ? `Logged out. Now using ${c.username}` : "");
}

/** Runs on every page: shows the note after a switch, and reloads if another tab changed the account. */
export function watchAccount(say: (text: string) => void): () => void {
  const read = () => { try { return localStorage.getItem(STAMP_KEY); } catch { return null; } };
  const mine = read();
  try {
    const note = sessionStorage.getItem(NOTE_KEY);
    if (note) { sessionStorage.removeItem(NOTE_KEY); say(note); }
  } catch { /* fine */ }
  const check = () => {
    if (moving || read() === mine) return;
    moving = true;
    window.location.reload();
  };
  const stored = (e: StorageEvent) => { if (e.key === STAMP_KEY) check(); };
  const back = (e: PageTransitionEvent) => { if (e.persisted) check(); };
  const seen = () => { if (document.visibilityState === "visible") check(); };
  window.addEventListener("storage", stored);
  window.addEventListener("pageshow", back);
  document.addEventListener("visibilitychange", seen);
  return () => {
    window.removeEventListener("storage", stored);
    window.removeEventListener("pageshow", back);
    document.removeEventListener("visibilitychange", seen);
  };
}
