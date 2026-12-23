"use client";
import { useEffect } from "react";
import { watchAccount } from "./accounts";
import { say } from "./live";
import { syncPush } from "./usePush";

/** Keeps every tab on the same account. Registers the service worker (production only, so local development never caches anything) and keeps phone alerts connected for people who turned them on. */
export default function PwaSetup() {
  useEffect(() => watchAccount(say), []);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(syncPush).catch(() => {});
  }, []);
  return null;
}
