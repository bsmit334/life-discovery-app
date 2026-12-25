"use client";
// Two things every page gets: a thin progress line while the next page loads, and pop-ups that behave
// (screen readers hear "dialog", focus moves in and comes back, Escape closes, the page behind stays put).
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { dropOld, going, useGoing } from "./going";
import PageLoading from "./PageLoading";
import { preconnect } from "react-dom";

/** A page slower than this gets the grey shapes. Quicker ones just appear: shapes that flash by feel slower than none. */
const SLOW_MS = 350;

function BetweenPages() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams().toString();
  const next = useGoing();
  const [slow, setSlow] = useState(false);
  const here = useRef("");
  here.current = path;
  // Here (or on the same page with other choices): done.
  useLayoutEffect(() => going(null), [path, params]);
  useEffect(() => {
    const link = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return null;
      const to = new URL(a.href, location.href);
      return to.origin !== location.origin || to.pathname + to.search === location.pathname + location.search ? null : to.pathname;
    };
    // First of all, before the link itself hears the tap: don't open a copy from before they changed something.
    const before = (e: MouseEvent) => { const to = link(e); if (to) dropOld(router, to); };
    const click = (e: MouseEvent) => { const to = link(e); if (to) going(to); };
    const back = () => { if (location.pathname !== here.current) going(location.pathname); };
    document.addEventListener("click", before, true);
    document.addEventListener("click", click);
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("click", before, true);
      document.removeEventListener("click", click);
      window.removeEventListener("popstate", back);
    };
  }, [router]);
  useEffect(() => {
    setSlow(false);
    if (!next) return;
    const s = setTimeout(() => setSlow(true), SLOW_MS);
    // Never leave it running if a page load is cancelled.
    const t = setTimeout(() => going(null), 12000);
    return () => { clearTimeout(s); clearTimeout(t); };
  }, [next]);
  if (!next) return null;
  return (
    <>
      <div className="page-loading" role="progressbar" aria-label="Loading page" />
      {slow && next !== path && <PageLoading path={next} />}
    </>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function DialogManners() {
  useEffect(() => {
    // Open pop-ups, oldest first, with what had focus before each one opened.
    const open: { back: HTMLElement; before: HTMLElement | null }[] = [];
    let lastFocus: HTMLElement | null = null;
    const sheetOf = (back: HTMLElement) => (back.firstElementChild as HTMLElement | null) ?? back;

    const sync = () => {
      for (let i = open.length - 1; i >= 0; i--) {
        if (open[i].back.isConnected) continue;
        const [gone] = open.splice(i, 1);
        if (gone.before?.isConnected && (document.activeElement === document.body || !document.activeElement)) gone.before.focus({ preventScroll: true });
      }
      document.querySelectorAll<HTMLElement>(".modal-back").forEach((back) => {
        if (open.some((o) => o.back === back)) return;
        const sheet = sheetOf(back);
        if (!sheet.hasAttribute("role")) sheet.setAttribute("role", "dialog");
        sheet.setAttribute("aria-modal", "true");
        const title = sheet.querySelector<HTMLElement>("h1, h2, h3");
        if (title && !sheet.hasAttribute("aria-label") && !sheet.hasAttribute("aria-labelledby")) sheet.setAttribute("aria-label", title.textContent ?? "");
        open.push({ back, before: lastFocus });
        // Focus the sheet itself, not a field: jumping into a field pops the keyboard up on phones.
        if (!sheet.contains(document.activeElement)) { sheet.tabIndex = -1; sheet.focus({ preventScroll: true }); }
      });
      document.documentElement.classList.toggle("has-dialog", open.length > 0);
    };
    const focused = (e: FocusEvent) => { const t = e.target as HTMLElement; if (!t.closest?.(".modal-back")) lastFocus = t; };
    const key = (e: KeyboardEvent) => {
      const top = open[open.length - 1]?.back;
      if (!top) return;
      if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); top.click(); return; }
      if (e.key !== "Tab") return;
      const all = [...sheetOf(top).querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!all.length) return e.preventDefault();
      const at = document.activeElement;
      const inside = top.contains(at);
      if (e.shiftKey && (!inside || at === all[0] || at === sheetOf(top))) { e.preventDefault(); all[all.length - 1].focus(); }
      else if (!e.shiftKey && (!inside || at === all[all.length - 1])) { e.preventDefault(); all[0].focus(); }
    };
    const seen = new MutationObserver(sync);
    seen.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("focusin", focused);
    document.addEventListener("keydown", key);
    sync();
    return () => {
      seen.disconnect();
      document.removeEventListener("focusin", focused);
      document.removeEventListener("keydown", key);
      document.documentElement.classList.remove("has-dialog");
    };
  }, []);
  return null;
}

export default function PageChrome() {
  // Most photos come from here: shake hands while the page itself is still arriving.
  preconnect("https://images.unsplash.com");
  return <><Suspense fallback={null}><BetweenPages /></Suspense><DialogManners /></>;
}
