// Browser only: turns a photo, its background, filter and drawing into one 1080 x 1920 picture.
import { filterCss } from "./postMedia";
import { cropRect, decorSvg, edge, svgUrl, type Crop, type Slot, type Template } from "./storyTemplates";
import type { TextSticker } from "./storyStickers";

export const W = 1080, H = 1920;
/** Where a photo sits: size is a multiple of "the whole photo just fits"; x and y are its centre in percent. */
export interface View { size: number; x: number; y: number; rot: number }
export interface Stroke { color: string; /** Percent of the width. */ width: number; points: [number, number][] }

/** Our own backgrounds for stories with no photo, and behind photos that don't fill the frame. */
export const BACKDROPS: [string, string][] = [["#164A3A", "#C5DC58"], ["#1B1B1F", "#4B4B55"], ["#E4572E", "#F2B134"], ["#2E86AB", "#A7D8E8"], ["#8E5BA6", "#F4A6B8"], ["#0F2A43", "#2E86AB"], ["#F6F1E7", "#E4D8C3"]];

export const fitSize = (w: number, h: number) => { const s = Math.min(W / w, H / h); return { w: w * s, h: h * s }; };
/** How much bigger than "just fits" it has to be to leave no gaps. */
export const fillSize = (w: number, h: number) => Math.max(W / w, H / h) / Math.min(W / w, H / h);

/** Soft colours from the top and bottom of the photo, for the space around it. */
export function edgeColors(img: HTMLImageElement): [string, string] {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 8;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 8, 8);
    const of = (y: number) => {
      const d = ctx.getImageData(0, y, 8, 2).data;
      const sum = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k];
      return `rgb(${sum.map((v) => Math.round((v / 16) * 0.75)).join(",")})`;
    };
    return [of(0), of(6)];
  } catch {
    return BACKDROPS[1];
  }
}

type M = number[]; // 3 x 4 colour matrix
const mul = (a: M, b: M): M => [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)));
const mix = (p: number, q: number[]): M => [0, 1, 2].flatMap((r) => [...[0, 1, 2].map((c) => (1 - p) * (r === c ? 1 : 0) + p * q[r * 3 + c]), 0]);
const LUM = [0.2126, 0.7152, 0.0722];
const GREY = [...LUM, ...LUM, ...LUM];
const SEPIA = [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131];

/** Our CSS filters as one colour matrix. iPhones show CSS filters but can't paint with them, so we do the sums. */
export function filterMatrix(css: string): M {
  let m: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  for (const [, name, raw] of css.matchAll(/([a-z-]+)\((-?[\d.]+)(?:deg)?\)/g)) {
    const v = Number(raw);
    let f: M | null = null;
    if (name === "brightness") f = [v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0];
    else if (name === "contrast") { const o = 127.5 * (1 - v); f = [v, 0, 0, o, 0, v, 0, o, 0, 0, v, o]; }
    else if (name === "saturate") f = mix(1 - v, GREY);
    else if (name === "grayscale") f = mix(v, GREY);
    else if (name === "sepia") f = mix(v, SEPIA);
    else if (name === "hue-rotate") {
      const a = (v * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      f = [
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0,
      ];
    }
    if (f) m = mul(f, m);
  }
  return m;
}

/** A photo in one of a template's spaces. */
export interface Filled { url: string; w: number; h: number; crop: Crop; /** YYYY-MM-DD, when we know the day it was taken. */ day?: string | null }
export interface Art { t: Template; photos: (Filled | null)[]; pct: number; /** Words written for spots this template doesn't have. */ kept?: TextSticker[] }

async function load(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
function layer(w: number, h: number, css: string, draw: (l: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const l = c.getContext("2d")!;
  draw(l);
  if (css) {
    const m = filterMatrix(css);
    const d = l.getImageData(0, 0, w, h);
    const a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const r = a[i], gr = a[i + 1], b = a[i + 2];
      a[i] = m[0] * r + m[1] * gr + m[2] * b + m[3];
      a[i + 1] = m[4] * r + m[5] * gr + m[6] * b + m[7];
      a[i + 2] = m[8] * r + m[9] * gr + m[10] * b + m[11];
    }
    l.putImageData(d, 0, 0);
  }
  return c;
}
/** Rounded corners by hand: older iPhones have no roundRect. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
async function paintSlot(ctx: CanvasRenderingContext2D, s: Slot, p: Filled, css: string) {
  const img = await load(p.url);
  const r = cropRect(s, p.w, p.h, p.crop);
  const pic = layer(s.w, s.h, css, (l) => { l.imageSmoothingQuality = "high"; l.drawImage(img, r.x, r.y, r.w, r.h); });
  const e = edge(s);
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
  ctx.rotate(((s.rot ?? 0) * Math.PI) / 180);
  ctx.translate(-s.w / 2, -s.h / 2);
  if (e.side) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.28)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#fff";
    box(ctx, -e.side, -e.side, s.w + e.side * 2, s.h + e.side + e.bottom, e.round);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  box(ctx, 0, 0, s.w, s.h, e.side ? 0 : e.round);
  ctx.clip();
  ctx.drawImage(pic, 0, 0);
  ctx.restore();
  if (s.frame === "tape") {
    ctx.translate(s.w / 2, -e.side);
    ctx.rotate(-0.05);
    ctx.fillStyle = "rgba(242,217,140,.85)";
    ctx.fillRect(-90, -28, 180, 56);
  }
  ctx.restore();
}

export async function paintStory(p: { url?: string; w: number; h: number; view: View; filter: string; back: [string, string]; strokes: Stroke[]; art?: Art }): Promise<File> {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.back[0]);
  g.addColorStop(1, p.back[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const css = filterCss(p.filter) ?? "";
  if (p.art) {
    const svg = decorSvg(p.art.t, p.back, p.art.pct);
    if (svg) ctx.drawImage(await load(svgUrl(svg)), 0, 0, W, H);
    // One at a time, so a phone never holds nine open photos at once.
    for (const [i, s] of p.art.t.slots.entries()) { const f = p.art.photos[i]; if (f) await paintSlot(ctx, s, f, css); }
  } else if (p.url) {
    const img = await load(p.url);
    const fit = fitSize(p.w, p.h);
    ctx.drawImage(layer(W, H, css, (l) => {
      l.translate((p.view.x / 100) * W, (p.view.y / 100) * H);
      l.rotate((p.view.rot * Math.PI) / 180);
      l.scale(p.view.size, p.view.size);
      l.drawImage(img, -fit.w / 2, -fit.h / 2, fit.w, fit.h);
    }), 0, 0);
  }
  ctx.lineCap = ctx.lineJoin = "round";
  for (const s of p.strokes) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = (s.width / 100) * W;
    ctx.beginPath();
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo((x / 100) * W, (y / 100) * H) : ctx.moveTo((x / 100) * W, (y / 100) * H)));
    if (s.points.length === 1) ctx.lineTo((s.points[0][0] / 100) * W + 0.1, (s.points[0][1] / 100) * H);
    ctx.stroke();
  }
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Couldn't prepare that photo. Try again.");
  return new File([blob], "story.jpg", { type: "image/jpeg" });
}

/** A photo made small enough that a phone can hold nine of them, turned the right way up and without its camera details. */
export async function smallPhoto(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await load(url).catch(() => { throw new Error("That photo can't be opened here. Try a JPG or PNG, or a screenshot of it."); });
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = layer(w, h, "", (l) => { l.fillStyle = "#fff"; l.fillRect(0, 0, w, h); l.imageSmoothingQuality = "high"; l.drawImage(img, 0, 0, w, h); });
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
    if (!blob) throw new Error("Couldn't prepare that photo. Try again.");
    return { blob, w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}
