"use client";
import { useEffect, useState } from "react";
import { nextBar, type BarState } from "@/lib/scrollBar";

/** Follows the page scroll for the phone top bar: slides away going down, floats back in going up. */
export function useScrollBar(): BarState["look"] {
  const [look, setLook] = useState<BarState["look"]>("top");
  useEffect(() => {
    const y0 = Math.max(0, window.scrollY);
    let bar: BarState = nextBar({ look: "top", y: y0, turn: y0 }, y0, Infinity);
    let frame = 0;
    setLook(bar.look);
    const read = () => {
      frame = 0;
      bar = nextBar(bar, window.scrollY, document.documentElement.scrollHeight - window.innerHeight);
      setLook(bar.look);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  // Bars that stick under the top bar move up with it.
  useEffect(() => {
    document.documentElement.classList.toggle("bar-away", look === "away");
    return () => document.documentElement.classList.remove("bar-away");
  }, [look]);
  return look;
}
