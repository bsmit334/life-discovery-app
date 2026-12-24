// The shapes a photo can be cut into, shared by the board and the picture of it you can post elsewhere.
import type { CSSProperties } from "react";

/** Shapes drawn with a clip path (the rest are border radius in CSS). */
export const SHAPE_CLIP: Partial<Record<string, CSSProperties>> = {
  burst: { clipPath: (() => { const p: string[] = []; for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, r = k % 2 ? 43 : 50; p.push(`${(50 + Math.cos(a) * r).toFixed(1)}% ${(50 + Math.sin(a) * r).toFixed(1)}%`); } return `polygon(${p.join(",")})`; })() },
  star: { clipPath: "polygon(50% 0%, 61.8% 35.4%, 100% 38.2%, 69.1% 61.8%, 79.4% 100%, 50% 76.4%, 20.6% 100%, 30.9% 61.8%, 0% 38.2%, 38.2% 35.4%)" },
  heart: { clipPath: "polygon(50% 100%, 8% 58%, 1% 40%, 3% 22%, 13% 9%, 27% 4%, 40% 8%, 50% 19%, 60% 8%, 73% 4%, 87% 9%, 97% 22%, 99% 40%, 92% 58%)" },
  torn: { clipPath: "polygon(0 4%, 12% 0, 26% 3%, 41% 0, 57% 4%, 72% 1%, 88% 4%, 100% 1%, 97% 30%, 100% 58%, 98% 100%, 80% 96%, 63% 100%, 45% 97%, 28% 100%, 10% 96%, 0 99%, 3% 62%, 0 33%)" },
};

/** The same shape as SVG points in a w by h box, for pictures drawn on the server. Undefined for the rounded shapes. */
export function shapePoints(shape: string, w: number, h: number): string | undefined {
  const inside = /polygon\((.+)\)/.exec(String(SHAPE_CLIP[shape]?.clipPath ?? ""))?.[1];
  return inside?.split(",").map((xy) => { const [x, y] = xy.trim().split(/\s+/).map(parseFloat); return `${((x / 100) * w).toFixed(1)},${((y / 100) * h).toFixed(1)}`; }).join(" ");
}
