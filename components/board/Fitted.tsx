"use client";
// A board on a page, laid out exactly as it is on its owner's screen and then made small enough to fit.
// Laying it out again for the narrower page would move everything, and it would no longer be their design.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { layBoard, type Laid } from "@/lib/canvas";

export default function Fitted({ children, layout, squares, blocks, pieces }: { children: ReactNode; layout: string; squares: number; blocks?: number; pieces: number }) {
  const box = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ laid: Laid; scale: number } | null>(null);
  const [tall, setTall] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const lay = () => {
      const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 60;
      const laid = layBoard(layout, { squares, blocks, pieces }, { w: window.innerWidth, h: window.innerHeight - bar });
      setAt({ laid, scale: Math.min(1, el.clientWidth / laid.width) });
    };
    lay();
    // Only the width counts, so a phone's address bar coming and going doesn't rearrange anything.
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 1) { w = el.clientWidth; lay(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, squares, blocks, pieces]);
  useLayoutEffect(() => {
    const el = world.current!, measure = () => setTall(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const l = at?.laid;
  return (
    <div ref={box} className="shared-fit" style={{ height: at ? tall * at.scale : 480 }}>
      <div ref={world} className={`bc-world ${at ? "ready" : ""}`} style={{ width: l?.width ?? 720, transform: at ? `translateX(-50%) scale(${at.scale})` : undefined, "--cols": l?.cols ?? 4, "--vcols": l?.vision ?? 8, "--pcols": l?.pinned ?? 3, "--scols": l?.spreads ?? 1 } as CSSProperties}>{children}</div>
    </div>
  );
}
