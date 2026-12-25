// Reads where everything on the board is right now, so a template can be turned into your own arrangement
// without anything jumping.
import { BOARD_SHAPES, type FreePos, type ShapeId } from "@/lib/boardTheme";
import { BOARD_ID, SQUARE_SHAPES, TITLE_ID, boardWidth } from "@/lib/freeBoard";

const toHex = (rgb: string) => { const m = /(\d+), (\d+), (\d+)/.exec(rgb); return m ? "#" + m.slice(1).map((n) => Number(n).toString(16).padStart(2, "0")).join("") : undefined; };

export function measureBoard(scale: number): Record<string, FreePos> | null {
  const world = document.querySelector<HTMLElement>(".bc-world");
  if (!world?.offsetWidth) return null;
  const from = world.getBoundingClientRect(), unit = world.offsetWidth / 100;
  const found = [...world.querySelectorAll<HTMLElement>("[data-pid]")].map((el, n) => {
    const b = el.getBoundingClientRect(), css = getComputedStyle(el);
    const m = css.transform === "none" ? null : new DOMMatrix(css.transform);
    const title = el.dataset.pid === TITLE_ID;
    // The middle stays put when something is tilted, so measure from there.
    let w = el.offsetWidth / unit, h = el.offsetHeight / unit;
    const cx = (b.left + b.width / 2 - from.left) / scale / unit, cy = (b.top + b.height / 2 - from.top) / scale / unit;
    let x = cx - w / 2;
    const y = cy - h / 2;
    if (title && w > 50) w = 50;
    const cut = /\bsh-(\w+)/.exec(el.querySelector(".cl-shape")?.className ?? "")?.[1];
    const s = (cut && cut in BOARD_SHAPES ? cut : el.matches(".sb-pol:not(.sb-plan)") ? "polaroid" : el.matches(".vb-cell, .layout-film *, .layout-checker *") ? "rect" : el.matches(".layout-arches .btile") ? "arch" : el.matches(".layout-bubbles .btile") ? "circle" : "round") as ShapeId;
    if (SQUARE_SHAPES.includes(s) && el.querySelector(".cl-shape")) h = w = Math.max(w, h);
    x = Math.max(-60, x);
    const back = el.querySelector(".cl-back");
    const p: FreePos = {
      x, y, w, h, r: m ? Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI) : 0, z: 0,
      ...(title ? {} : { s }), ...(el.querySelector(".cl-tape") ? { t: 1 as const } : {}),
      ...(back ? { b: toHex(getComputedStyle(back).backgroundColor) } : {}),
    };
    return { id: el.dataset.pid!, p, level: Number(css.zIndex) || 0, n };
  });
  if (!found.length) return null;
  found.sort((a, b) => a.level - b.level || a.n - b.n);
  const titled = found.some((f) => f.id === TITLE_ID), top = Math.min(...found.map((f) => f.p.y));
  const shift = titled ? Math.max(0, 2 - top) : 20 - top;
  const out: Record<string, FreePos> = { [BOARD_ID]: boardWidth(world.offsetWidth) };
  if (!titled) out[TITLE_ID] = { x: 3, y: 3, w: 44, h: 13, r: 0, z: found.length };
  found.forEach((f, z) => { out[f.id] = { ...f.p, y: f.p.y + shift, z }; });
  return out;
}
