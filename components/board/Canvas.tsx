"use client";
// The Life Board as a big surface you move around: drag in any direction, pinch or use the buttons
// to zoom, scroll with a trackpad or mouse wheel. Arrow keys, plus, minus and 0 do the same.
// It has no edges: you can keep going any way you like, and a button brings you back if you lose your board.
// The board is moved directly on the page (not through React), so it stays smooth with many photos.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import Icon from "../Icon";
import { MAX_ZOOM, fitAll, keepInside, layBoard, lookingAt, minZoom, onPiece, openView, roam, steppedBack, tether, touches, zoomAt, type Box, type Laid, type Room, type Size, type View } from "@/lib/canvas";

export interface CanvasHandle { scale: () => number; stepOut: () => boolean; flyTo: (el: Element, then: () => void) => void; show: (el: Element) => void; reveal: (el: Element | null) => void; pan: (dx: number, dy: number) => void }
/** Where the pieces are on a board you arranged yourself, in board pixels. */
export interface Spread { all: Box; home: Box; hits: (seen: Box) => boolean }

/** How you got here: into a section through its photo, or back out of one. */
export type Arrival = { way: "in"; photo: string | null } | { way: "out"; from: string };
/** Where each board was when you left it, so zooming back out returns you to the same spot. */
const lastSeen = new Map<string, { view: View; width: number }>();

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Canvas({ children, layout, squares, blocks, pieces, wide, name, handle, locked, whole = false, spot, arrival, onArrived, onLeave, onDeep, spread, onSee, onEmpty }: {
  children: ReactNode;
  /** What it's laid out from (see layBoard). */
  layout: string; squares: number; blocks?: number; pieces: number;
  /** A board you arranged yourself keeps its own width. */
  wide?: number;
  /** What's on it, for screen readers. */
  name: string;
  handle?: Ref<CanvasHandle>;
  /** While arranging: dragging a piece moves the piece, not the board. */
  locked: boolean;
  /** While customizing: the whole board stays in view, so you see what a change does. */
  whole?: boolean;
  /** Which board this is, to remember where you were on it. */
  spot: string;
  arrival: Arrival | null;
  onArrived?: () => void;
  /** Zooming out past the whole board steps back to the one it sits on. */
  onLeave?: () => void;
  /** Zooming right into a section's photo goes through it. */
  onDeep?: (section: string, el: Element) => void;
  /** Where the pieces are, when they can be anywhere. Otherwise the board is as big as what's in it. */
  spread?: () => Spread | null;
  /** Told which part is on screen after it moves, so only that part needs drawing. */
  onSee?: (seen: Box) => void;
  /** A tap on empty space. */
  onEmpty?: () => void;
}) {
  const port = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  /** Moved so far that nothing of the board is on screen. */
  const [lost, setLost] = useState(false);
  const view = useRef<View>({ x: 0, y: 0, s: 1 });
  const touched = useRef(false);
  const anim = useRef(0);
  const [laid, setLaid] = useState<Laid | null>(null);
  const way = useRef(arrival);
  const [cameIn] = useState(arrival?.way === "in");
  /** Your place on this board from before it flew into a photo or shrank away. */
  const kept = useRef<View | null>(null);
  const [through, setThrough] = useState(arrival?.way === "in" ? arrival.photo : null);
  const leave = useRef(onLeave), deep = useRef(onDeep), where = useRef(spread), see = useRef(onSee);
  useLayoutEffect(() => { leave.current = onLeave; deep.current = onDeep; where.current = spread; see.current = onSee; });

  const screen = (): Size => ({ w: port.current!.clientWidth, h: port.current!.clientHeight });
  const sheet = (): Box => ({ x: 0, y: 0, w: world.current!.offsetWidth, h: world.current!.offsetHeight });
  const board = (): Box => where.current?.()?.all ?? sheet();
  /** The part it opens on. */
  const home = (): Box => where.current?.()?.home ?? sheet();
  const room = (): Room => {
    const c = getComputedStyle(port.current!);
    const px = (n: string) => parseFloat(c.getPropertyValue(n)) || 0;
    return { top: px("padding-top"), right: px("padding-right"), bottom: px("padding-bottom"), left: px("padding-left") };
  };
  const told = useRef(0);
  const tell = () => {
    told.current = 0;
    if (!port.current || !world.current) return;
    const seen = lookingAt(view.current, screen()), on = where.current?.();
    see.current?.(seen);
    setLost(on ? !on.hits(seen) : !touches(sheet(), seen));
  };
  useEffect(() => () => window.clearTimeout(told.current), []);
  const draw = (v: View) => {
    view.current = v;
    if (!told.current) told.current = window.setTimeout(tell, 90);
    if (dots.current) {
      // The dots go on for ever by only ever moving one step. Zoomed out, every second row is left out so they never crowd.
      let gap = 24 * v.s;
      while (gap < 18) gap *= 2;
      dots.current.style.backgroundSize = `${gap}px ${gap}px`;
      dots.current.style.transform = `translate3d(${(v.x % gap) - gap}px, ${(v.y % gap) - gap}px, 0)`;
    }
    if (world.current) world.current.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.s})`;
    // Handles on a piece stay the same size however far you've zoomed.
    world.current?.style.setProperty("--inv", (1 / v.s).toFixed(3));
  };
  const stop = () => cancelAnimationFrame(anim.current);
  const glide = useCallback((to: View, ms = 260, then?: () => void) => {
    stop();
    if (calm() || ms === 0) { draw(to); then?.(); return; }
    const from = view.current, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      draw({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s: from.s + (to.s - from.s) * e });
      if (k < 1) anim.current = requestAnimationFrame(step);
      else then?.();
    };
    anim.current = requestAnimationFrame(step);
  }, []);
  /** Shrink away, then show the board this one sits on. */
  const stepOut = useCallback(() => {
    const go = leave.current;
    if (!go) return false;
    leave.current = undefined;
    kept.current = view.current;
    const v = view.current, p = screen(), k = 0.55;
    world.current?.classList.add("leaving");
    glide({ s: v.s * k, x: p.w / 2 - (p.w / 2 - v.x) * k, y: p.h / 2 - (p.h / 2 - v.y) * k }, 220, go);
    return true;
  }, [glide]);
  const inside = (v: View) => roam(v, screen());
  const settled = (v: View) => keepInside(v, home(), screen(), room());
  const own = useRef(wide);
  useEffect(() => { own.current = wide; });
  /** How the board opens: filling the screen. One you arranged yourself never opens with its sides cut off. */
  const all = useRef(whole);
  const few = useRef(pieces < 5);
  useEffect(() => { few.current = pieces < 5; });
  const opening = (): View => {
    // With only a few things on it, filling the screen would zoom right past them.
    if (all.current || (few.current && !own.current)) return settled({ x: 0, y: 0, s: Math.min(1.5, fitAll(home(), screen(), room())) });
    const at = home(), v = openView(at, screen(), room()), g = room(), fits = (screen().w - g.left - g.right) / at.w;
    return own.current && v.s > fits ? settled({ s: fits, x: g.left - at.x * fits, y: g.top - at.y * fits }) : v;
  };
  // Zooming out past a section leaves it. Anywhere else there's room to see the space around the board.
  const least = () => minZoom(board(), screen(), room(), leave.current ? 0.9 : 0.4);

  const zoom = useCallback((factor: number) => {
    const s = screen();
    touched.current = true;
    // Already as small as it goes: one more step out leaves the section.
    if (factor < 1 && view.current.s <= least() * 1.02 && stepOut()) return;
    glide(inside(zoomAt(view.current, factor, { x: s.w / 2, y: s.h / 2 }, least())));
  }, [glide, stepOut]);
  const fit = useCallback(() => {
    touched.current = true;
    const s = fitAll(board(), screen(), room());
    glide(keepInside({ x: 0, y: 0, s: Math.min(1.5, s) }, board(), screen(), room()), 320);
  }, [glide]);
  const comeBack = useCallback(() => { touched.current = true; glide(opening(), 420); }, [glide]);

  useImperativeHandle(handle, () => ({
    scale: () => view.current.s,
    pan: (dx, dy) => { stop(); touched.current = true; draw(inside({ ...view.current, x: view.current.x + dx, y: view.current.y + dy })); },
    stepOut,
    // Bring something into the middle, big enough to read.
    show: (el) => {
      touched.current = true;
      const p = port.current!.getBoundingClientRect(), r = el.getBoundingClientRect(), v = view.current, g = room();
      const w = p.width - g.left - g.right, h = p.height - g.top - g.bottom;
      const s = Math.min(1.5, Math.max(least(), v.s * Math.min((w * 0.94) / r.width, (h * 0.94) / r.height))), k = s / v.s;
      const cx = r.left - p.left + r.width / 2, cy = r.top - p.top + r.height / 2;
      glide(inside({ s, x: g.left + w / 2 - (cx - v.x) * k, y: g.top + h / 2 - (cy - v.y) * k }), 420);
    },
    // Move just enough that a piece isn't hidden behind the controls. Without one, line the board up with the screen again.
    reveal: (el) => {
      if (!el) return glide(where.current ? view.current : settled(view.current), 220);
      const v = view.current, p = port.current!.getBoundingClientRect(), g = room(), r = el.getBoundingClientRect();
      const dy = r.top < p.top + g.top ? p.top + g.top - r.top : r.bottom > p.bottom - g.bottom ? Math.max(p.bottom - g.bottom - r.bottom, p.top + g.top - r.top) : 0;
      const dx = r.left < p.left + g.left ? p.left + g.left - r.left : r.right > p.right - g.right ? Math.max(p.right - g.right - r.right, p.left + g.left - r.left) : 0;
      touched.current = true;
      glide(inside({ ...v, x: v.x + dx, y: v.y + dy }), 220);
    },
    flyTo: (el, then) => {
      // Zoomed right in, coming back to the same spot would only show this photo again.
      kept.current = view.current.s > 1.7 ? opening() : view.current;
      const p = port.current!.getBoundingClientRect(), r = el.getBoundingClientRect(), v = view.current;
      const k = Math.min(8, Math.max(p.width / r.width, p.height / r.height));
      const cx = r.left - p.left + r.width / 2, cy = r.top - p.top + r.height / 2;
      glide({ s: v.s * k, x: p.width / 2 - (cx - v.x) * k, y: p.height / 2 - (cy - v.y) * k }, 300, then);
    },
  }), [glide, stepOut]);

  // Pull back to the whole board while customizing, then return to where you were.
  const prior = useRef<View | null>(null);
  useEffect(() => {
    if (all.current === whole) return;
    all.current = whole;
    if (whole) { prior.current = touched.current ? view.current : null; touched.current = false; glide(opening(), 320); return; }
    const back = prior.current;
    prior.current = null;
    touched.current = !!back;
    glide(back ? inside(back) : opening(), 320);
  }, [whole]);

  // Lay the board out to match the screen's shape. Only the width counts on phones, so the
  // address bar or keyboard coming and going doesn't rearrange everything.
  useLayoutEffect(() => {
    const el = port.current!;
    const lay = () => { const l = layBoard(layout, { squares, blocks, pieces }, { w: el.clientWidth, h: el.clientHeight }); setLaid(wide ? { ...l, width: wide } : l); };
    lay();
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 1) { w = el.clientWidth; touched.current = false; lay(); } draw(touched.current ? inside(view.current) : settled(view.current)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, squares, blocks, pieces, wide]);
  // Open filling the screen, and keep doing so while photos load, until you move it yourself.
  useLayoutEffect(() => {
    if (!laid) return;
    const settle = () => draw(touched.current ? inside(view.current) : opening());
    const came = way.current, seen = lastSeen.get(spot);
    way.current = null;
    let ro: ResizeObserver | null = null;
    const landing = seen && Math.abs(seen.width - laid.width) < 1 && came?.way === "out" ? inside(seen.view) : opening();
    const el = came?.way === "out" ? [...world.current!.querySelectorAll("[data-sec]")].find((x) => x.getAttribute("data-sec") === came.from)?.closest("button") : null;
    if (el) {
      // Start on the section you were in and pull back to where you were.
      draw({ x: 0, y: 0, s: 1 });
      const w = world.current!.getBoundingClientRect(), b = el.getBoundingClientRect();
      draw(onPiece({ x: b.left - w.left, y: b.top - w.top, w: b.width, h: b.height }, screen()));
      touched.current = true;
      glide(landing, 420);
    } else if (came) {
      const p = screen(), k = came.way === "in" ? 0.72 : 1.25;
      draw({ s: landing.s * k, x: p.w / 2 - (p.w / 2 - landing.x) * k, y: p.h / 2 - (p.h / 2 - landing.y) * k });
      touched.current = true;
      glide(landing, 420, () => { if (came.way === "in") touched.current = false; });
    } else settle();
    let first = true;
    ro = new ResizeObserver(() => { if (first) { first = false; if (came) return; } settle(); });
    ro.observe(world.current!);
    return () => { ro?.disconnect(); lastSeen.set(spot, { view: kept.current ?? view.current, width: laid.width }); };
  }, [laid?.width]);
  // The dots only show while arranging, so they need placing when that starts.
  useLayoutEffect(() => { if (laid) draw(view.current); }, [locked]);
  useEffect(() => { onArrived?.(); }, []);
  // The photo you came in through fades away over the board behind it.
  useEffect(() => {
    if (!through) return;
    const t = setTimeout(() => setThrough(null), 460);
    return () => clearTimeout(t);
  }, [through]);

  useEffect(() => {
    const el = port.current!;
    const fingers = new Map<number, { x: number; y: number }>();
    let from: View | null = null, pinched = false, pull = 0, start = { x: 0, y: 0, gap: 0 }, moved = false, speed = { x: 0, y: 0 }, last = { x: 0, y: 0, t: 0 };
    const spot = (x: number, y: number) => { const r = el.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
    const grip = () => {
      const [a, b] = [...fingers.values()];
      return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) || 1 } : { x: a.x, y: a.y, gap: 0 };
    };
    const restart = () => { from = view.current; start = grip(); };
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (e.button !== 0) return;
      if (fingers.size === 0 && t.closest("[data-piece-drag]")) { touched.current = true; return; }
      if (fingers.size === 0 && e.pointerType === "mouse" && t.closest("[draggable=true]")) return;
      stop();
      if (fingers.size === 0) moved = false;
      fingers.set(e.pointerId, spot(e.clientX, e.clientY));
      if (fingers.size > 1) { moved = true; for (const id of fingers.keys()) grab(id); }
      restart();
      speed = { x: 0, y: 0 };
      last = { ...start, t: e.timeStamp };
    };
    // A section's photo that fills the screen after zooming in opens.
    const goDeep = () => {
      if (!deep.current) return false;
      const p = el.getBoundingClientRect();
      const mid = document.elementsFromPoint(p.left + p.width / 2, p.top + p.height / 2).map((x) => x.closest(".bc-world button")).find((x) => x?.querySelector("[data-sec]"));
      const id = mid?.querySelector("[data-sec]")?.getAttribute("data-sec");
      if (!mid || !id) return false;
      const b = mid.getBoundingClientRect();
      const seen = Math.max(0, Math.min(b.right, p.right) - Math.max(b.left, p.left)) * Math.max(0, Math.min(b.bottom, p.bottom) - Math.max(b.top, p.top));
      if (seen < p.width * p.height * 0.88 && view.current.s < MAX_ZOOM * 0.98) return false;
      deep.current(id, mid);
      return true;
    };
    const grab = (id: number) => { try { el.setPointerCapture(id); } catch { /* the finger already lifted */ } };
    const move = (e: PointerEvent) => {
      if (!fingers.has(e.pointerId) || !from) return;
      fingers.set(e.pointerId, spot(e.clientX, e.clientY));
      const now = grip();
      if (!moved) {
        if (Math.hypot(now.x - start.x, now.y - start.y) < 7) return;
        moved = true;
        grab(e.pointerId);
        restart();
        el.classList.add("moving");
        return;
      }
      touched.current = true;
      let v: View = { ...from, x: from.x + now.x - start.x, y: from.y + now.y - start.y };
      if (start.gap && now.gap) {
        if (steppedBack(from.s * (now.gap / start.gap), least()) && leave.current) { fingers.clear(); from = null; el.classList.remove("moving"); stepOut(); return; }
        v = zoomAt(v, now.gap / start.gap, now, least());
        pinched = now.gap > start.gap;
      }
      draw(inside(v));
      const dt = e.timeStamp - last.t;
      if (dt > 0) speed = { x: speed.x * 0.6 + ((now.x - last.x) / dt) * 0.4, y: speed.y * 0.6 + ((now.y - last.y) / dt) * 0.4 };
      last = { x: now.x, y: now.y, t: e.timeStamp };
    };
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      if (pinched) { pinched = false; if (goDeep()) { fingers.clear(); from = null; el.classList.remove("moving"); return; } }
      if (fingers.size) { restart(); last = { ...start, t: e.timeStamp }; speed = { x: 0, y: 0 }; return; }
      from = null;
      el.classList.remove("moving");
      // A flick keeps going a little, then slows down.
      if (moved && e.timeStamp - last.t < 60 && Math.hypot(speed.x, speed.y) > 0.25 && !calm()) {
        let t0 = performance.now(), { x, y } = speed;
        const all = board(), near = touches(all, lookingAt(view.current, screen()));
        const coast = (t: number) => {
          const dt = Math.min(40, t - t0);
          t0 = t;
          const to = inside({ ...view.current, x: view.current.x + x * dt, y: view.current.y + y * dt });
          draw(near ? tether(to, all, screen()) : to);
          const slow = Math.pow(0.995, dt);
          x *= slow; y *= slow;
          if (Math.hypot(x, y) > 0.02) anim.current = requestAnimationFrame(coast);
        };
        anim.current = requestAnimationFrame(coast);
      }
    };
    // Letting go after a drag shouldn't open whatever was under your finger.
    const click = (e: MouseEvent) => { if (moved && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); } moved = false; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      stop();
      touched.current = true;
      const unit = e.deltaMode === 1 ? 18 : 1;
      if (e.ctrlKey || e.metaKey) {
        pull = e.deltaY > 0 && view.current.s <= least() * 1.02 ? pull + e.deltaY * unit : 0;
        if (pull > 60 && stepOut()) return;
        if (e.deltaY < 0 && view.current.s > 1.8 && goDeep()) return;
      }
      if (e.ctrlKey || e.metaKey) draw(inside(zoomAt(view.current, Math.exp(-e.deltaY * unit * 0.008), spot(e.clientX, e.clientY), least())));
      else draw(inside({ ...view.current, x: view.current.x - (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit, y: view.current.y - (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit }));
    };
    const key = (e: KeyboardEvent) => {
      if (e.target !== el || e.ctrlKey || e.metaKey || e.altKey) return;
      const by = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key];
      if (by) glide(inside({ ...view.current, x: view.current.x + by[0], y: view.current.y + by[1] }), 140);
      else if (e.key === "+" || e.key === "=") zoom(1.3);
      else if (e.key === "-") zoom(1 / 1.3);
      else if (e.key === "0") fit();
      else return;
      touched.current = true;
      e.preventDefault();
    };
    // Tabbing to a piece brings it on screen. The browser would scroll the frame, so undo that and move the board instead.
    const focus = (e: FocusEvent) => {
      el.scrollTop = 0; el.scrollLeft = 0;
      const t = e.target as HTMLElement;
      if (t === el || !t.matches(":focus-visible")) return;
      const p = el.getBoundingClientRect(), r = t.getBoundingClientRect(), m = room(), v = view.current;
      const dx = r.left < p.left + m.left ? p.left + m.left - r.left : r.right > p.right - m.right ? p.right - m.right - r.right : 0;
      const dy = r.top < p.top + m.top ? p.top + m.top - r.top : r.bottom > p.bottom - m.bottom ? p.bottom - m.bottom - r.bottom : 0;
      if (dx || dy) { touched.current = true; glide(inside({ ...v, x: v.x + dx, y: v.y + dy }), 180); }
    };
    const noGhost = (e: DragEvent) => { if (!(e.target as Element).closest?.("[draggable=true]")) e.preventDefault(); };
    const noScroll = () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("keydown", key);
    el.addEventListener("focusin", focus);
    el.addEventListener("dragstart", noGhost);
    el.addEventListener("scroll", noScroll);
    return () => {
      stop();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("keydown", key);
      el.removeEventListener("focusin", focus);
      el.removeEventListener("dragstart", noGhost);
      el.removeEventListener("scroll", noScroll);
    };
  }, [glide, zoom, fit, stepOut]);

  return (
    <>
      <div ref={port} className={`bc-port ${locked ? "locked" : ""}`} tabIndex={0} role="group" aria-label={`${name}. Drag to move around, pinch or use the zoom buttons.`} onClick={(e) => { if (!(e.target as Element).closest("[data-pid]")) onEmpty?.(); }}>
        {locked && spread && <div ref={dots} className="bc-dots" />}
        <div ref={world} className={`bc-world ${laid ? "ready" : ""} ${cameIn ? "arrive" : ""}`} style={{ width: laid?.width ?? 720, "--cols": laid?.cols ?? 4, "--vcols": laid?.vision ?? 8, "--pcols": laid?.pinned ?? 3, "--scols": laid?.spreads ?? 1 } as CSSProperties}>{children}</div>
        {through && <img className="bc-through" src={through} alt="" referrerPolicy="no-referrer" />}
      </div>
      {lost && <button className="bc-lost" onClick={comeBack}><Icon name="fit" size={16} /> Back to your board</button>}
      <div className="bc-zoom" role="group" aria-label="Zoom">
        <button onClick={() => zoom(1.35)} aria-label="Zoom in"><Icon name="plus" size={18} /></button>
        <button onClick={() => zoom(1 / 1.35)} aria-label="Zoom out"><Icon name="minus" size={18} /></button>
        <button onClick={fit} aria-label="See the whole board"><Icon name="fit" size={18} /></button>
      </div>
    </>
  );
}
