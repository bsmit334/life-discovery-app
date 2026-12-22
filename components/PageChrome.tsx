"use client";
// Two things every page gets: a thin progress line while the next page loads, and pop-ups that behave
// (screen readers hear "dialog", focus moves in and comes back, Escape closes, the page behind stays put).
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function LoadingLine() {
  const path = usePathname();
  const params = useSearchParams().toString();
  const [on, setOn] = useState(false);
  useEffect(() => setOn(false), [path, params]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || to.pathname + to.search === location.pathname + location.search) return;
      setOn(true);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  // Never leave it running if a page load is cancelled.
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 12000);
    return () => clearTimeout(t);
  }, [on]);
  return on ? <div className="page-loading" role="progressbar" aria-label="Loading page" /> : null;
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
  return <><Suspense fallback={null}><LoadingLine /></Suspense><DialogManners /></>;
}
