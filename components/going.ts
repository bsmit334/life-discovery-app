"use client";
// What happens between a tap and the next page. The tapped tab lights up at once and the page you're on stays until the
// new one is ready, which is usually before you'd notice. Only a slow one gets the grey shapes (components/PageChrome.tsx).
import { useRouter } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { isKept } from "@/lib/keptPages";
import { caughtUp, hasChanged } from "@/lib/ownChange";
import { loadInFull } from "./newVersion";

type Router = Pick<ReturnType<typeof useRouter>, "prefetch" | "refresh" | "push">;

let to: string | null = null; // the path being opened
const listeners = new Set<() => void>();
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** The path being opened right now, or null once it's here. */
export const useGoing = () => useSyncExternalStore(listen, () => to, () => null);
export function going(path: string | null) {
  if (path === to) return;
  to = path;
  listeners.forEach((l) => l());
}

/** Just before opening a page we may have kept: if they changed something since, let go of the old copies. */
export function dropOld(router: Router, path: string) {
  if (!hasChanged() || !isKept(path)) return;
  caughtUp();
  readied.clear();
  router.refresh();
}

/** Like router.push, for buttons and menus that open a page. Links get all this by themselves. */
export function useGo() {
  const router = useRouter();
  return useCallback((href: string) => {
    const next = new URL(href, location.href);
    if (next.origin === location.origin && next.pathname + next.search !== location.pathname + location.search) {
      // A newer version is out: this is when it comes in (tabs do the same in newVersion.ts).
      if (loadInFull()) { going(next.pathname); location.assign(next.href); return; }
      dropOld(router, next.pathname);
      going(next.pathname);
    }
    router.push(href);
  }, [router]);
}

/** The browser keeps a page it fetched ahead for five minutes. Asked again a little before that. */
const FRESH_MS = 4 * 60_000;
/** Everything they save makes the kept tabs out of date, so don't fetch them all again more often than this. */
const ALL_MS = 60_000;
const readied = new Map<string, number>();
let lastAll = -ALL_MS;

/** Fetch a tab before it's tapped, its code included, so the tap opens it straight away. */
export function getReady(router: Router, href: string) {
  if (hasChanged() || href === location.pathname || Date.now() - (readied.get(href) ?? 0) < FRESH_MS) return;
  readied.set(href, Date.now());
  router.prefetch(href, { kind: "full", onInvalidate: () => readied.delete(href) });
}

const saver = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Once the page they're on has settled: get the other tabs ready, one after another. Returns a way to stop. */
export function getTabsReady(router: Router, hrefs: string[]) {
  let timer: ReturnType<typeof setTimeout>;
  const step = (i: number) => {
    if (i >= hrefs.length || document.visibilityState !== "visible" || !navigator.onLine) return;
    getReady(router, hrefs[i]);
    timer = setTimeout(step, 250, i + 1);
  };
  timer = setTimeout(() => {
    if (saver() || Date.now() - lastAll < ALL_MS) return;
    lastAll = Date.now();
    step(0);
  }, 1200);
  return () => clearTimeout(timer);
}
