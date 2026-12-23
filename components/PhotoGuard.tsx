"use client";
import { useEffect } from "react";
import { smallPhoto } from "@/lib/photoSize";

/** How long a photo on screen may take before we ask for it again. Phones drop connections without telling the page. */
const WAIT_MS = 10_000;

/**
 * Watches every photo in the app, so one that stops partway never stays half drawn.
 * A photo shows its grey space until all of it has arrived. If it fails or stalls while on screen, we ask
 * once more, for a smaller copy when the site has one. If that stalls too, the photo's own fallback takes over.
 */
export default function PhotoGuard() {
  useEffect(() => {
    const timers = new Map<HTMLImageElement, ReturnType<typeof setTimeout>>();
    const tries = new WeakMap<HTMLImageElement, string>();
    const skip = (i: HTMLImageElement) => !!i.closest(".leaflet-container") || !/^https?:/.test(i.src);
    const stop = (i: HTMLImageElement) => { clearTimeout(timers.get(i)); timers.delete(i); };
    const again = (i: HTMLImageElement) => {
      if (tries.get(i) === i.src) return false;
      const smaller = smallPhoto(i.src, 500);
      tries.set(i, smaller);
      i.dataset.wait = "";
      i.src = smaller;
      start(i);
      return true;
    };
    const start = (i: HTMLImageElement) => {
      stop(i);
      timers.set(i, setTimeout(() => {
        if (!i.isConnected || i.complete) return stop(i);
        if (!again(i)) { stop(i); delete i.dataset.wait; i.dispatchEvent(new Event("error")); }
      }, WAIT_MS));
    };
    const onScreen = new IntersectionObserver((seen) => {
      for (const s of seen) {
        const i = s.target as HTMLImageElement;
        if (i.complete) onScreen.unobserve(i);
        else if (s.isIntersecting) { if (!timers.has(i)) start(i); } else stop(i);
      }
    });
    const watch = (i: HTMLImageElement) => {
      if (!(i instanceof HTMLImageElement) || skip(i)) return;
      if (!i.complete) { i.dataset.wait = ""; onScreen.observe(i); }
      else if (!i.naturalWidth) again(i); // it failed before this ran
    };
    const onLoad = (e: Event) => {
      if (!(e.target instanceof HTMLImageElement)) return;
      stop(e.target); onScreen.unobserve(e.target); delete e.target.dataset.wait;
    };
    const onError = (e: Event) => {
      const i = e.target;
      if (!(i instanceof HTMLImageElement) || skip(i) || !e.isTrusted) return;
      stop(i);
      delete i.dataset.wait;
      const src = i.src;
      // Photos with their own fallback change their address straight away. Leave those alone.
      const broken = () => i.isConnected && i.src === src && i.complete && !i.naturalWidth;
      const tell = () => { if (broken()) i.dispatchEvent(new Event("error")); };
      setTimeout(() => {
        if (!broken()) { if (i.isConnected && !i.complete) watch(i); }
        // Failed twice. The page may not have been listening the first time, so tell it again.
        else if (!again(i)) { tell(); setTimeout(tell, 3000); }
      }, 800);
    };
    const found = new MutationObserver((changes) => {
      for (const c of changes) if (c.type === "attributes") watch(c.target as HTMLImageElement); // a carousel swapping its photo
      else for (const n of c.addedNodes) {
        if (n instanceof HTMLImageElement) watch(n);
        else if (n instanceof HTMLElement) n.querySelectorAll("img").forEach(watch);
      }
    });
    // Photo events don't bubble, so listen on the way down.
    document.addEventListener("load", onLoad, true);
    document.addEventListener("error", onError, true);
    document.querySelectorAll("img").forEach(watch);
    found.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    return () => {
      document.removeEventListener("load", onLoad, true);
      document.removeEventListener("error", onError, true);
      found.disconnect(); onScreen.disconnect();
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);
  return null;
}
