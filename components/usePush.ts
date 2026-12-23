"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import type { PushSettings, PushState } from "@/lib/push";

// Turning phone alerts on and off for this browser. Permission is only ever asked for from a tap.

/** Remembers who turned alerts on here (more than one, with several accounts), so logging or switching back reconnects them. */
const OWNER_KEY = "lively-alerts-user";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const owners = (): string[] => { try { return (localStorage.getItem(OWNER_KEY) ?? "").split(",").filter(Boolean); } catch { return []; } };
function setOwner(id: string, on: boolean) {
  const next = [...owners().filter((o) => o !== id), ...(on ? [id] : [])];
  try { next.length ? localStorage.setItem(OWNER_KEY, next.join(",")) : localStorage.removeItem(OWNER_KEY); } catch {}
}

async function browserSubscription(publicKey: string) {
  const reg = await navigator.serviceWorker.ready;
  const key = keyBytes(publicKey);
  const old = await reg.pushManager.getSubscription();
  // One made with a different key can never receive our alerts.
  const oldKey = old?.options.applicationServerKey;
  if (old && oldKey && String(new Uint8Array(oldKey)) !== String(key)) await old.unsubscribe();
  else if (old) return old;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/** After logging back in, or if the phone dropped its address: reconnect without asking again. */
export async function syncPush() {
  if (!owners().length || !pushSupported() || Notification.permission !== "granted") return;
  const res = await fetch("/api/push");
  if (!res.ok) return;
  const s = (await res.json()) as PushState;
  if (!s.available || !owners().includes(s.userId) || s.on) return;
  const sub = await browserSubscription(s.publicKey!);
  await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "sync", userId: s.userId, subscription: sub.toJSON() }) });
}

export function usePush() {
  const [state, setState] = useState<PushState | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const ok = pushSupported();
    setSupported(ok);
    if (ok) {
      setPermission(Notification.permission);
      // Ready before the tap: iPhones only allow asking straight from one.
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    fetch("/api/push").then((r) => (r.ok ? r.json() : null)).then(setState).catch(() => {});
  }, []);

  async function run(fn: () => Promise<PushState | void>) {
    setBusy(true);
    setErr("");
    let ok = false;
    try {
      const next = await fn();
      if (next) setState(next);
      ok = true;
    } catch (e) {
      setErr((e as Error).message || "Something went wrong. Try again.");
    }
    setBusy(false);
    return ok;
  }

  return {
    state, supported, permission, busy, err,
    turnOn: () => run(async () => {
      const p = await Notification.requestPermission();
      setPermission(p);
      if (p !== "granted") return;
      let sub: PushSubscription;
      try {
        sub = await browserSubscription(state!.publicKey!);
      } catch {
        throw new Error("Your browser couldn't set up alerts. Check your connection and try again.");
      }
      const next = await call<PushState>("/api/push", { action: "on", subscription: sub.toJSON() });
      if (!next.on) {
        await sub.unsubscribe().catch(() => {}); // the address was already dead: start fresh next time
        throw new Error("Your phone didn't accept the alert. Try again.");
      }
      setOwner(next.userId, true);
      return next;
    }),
    turnOff: () => run(async () => {
      const next = await call<PushState>("/api/push", { action: "off" });
      setOwner(next.userId, false);
      if (owners().length) return next; // another account here still uses this phone's address
      const reg = await navigator.serviceWorker.getRegistration();
      await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => {});
      return next;
    }),
    test: () => run(() => call<PushState>("/api/push", { action: "test" })),
    save: (patch: Partial<PushSettings>) => run(() => call<PushState>("/api/push", { action: "settings", settings: patch })),
  };
}
