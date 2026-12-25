// Browser only: draws the pages of "Your 2026 in Lively" at Instagram's story size, 1080 x 1920.
// What you see on the page is the same picture you share.
import type { Tile, YearData, YearPage } from "@/lib/yearKinds";

const W = 1080, H = 1920, SIDE = 84;
/** Instagram puts its own buttons over the top and bottom of a story, so words stay between these. */
const TOP = 250, FOOT = 1640;
const FOREST = "#164a3a", LIME = "#c5dc58", CREAM = "#fbf5e5";

interface Ink { bg: string; ink: string; pop: string }
export interface YearLook { id: string; name: string; /** Taken in turn, page by page. */ inks: Ink[] }
export const LOOKS: YearLook[] = [
  { id: "lively", name: "Lively", inks: [{ bg: FOREST, ink: "#ffffff", pop: LIME }, { bg: LIME, ink: FOREST, pop: FOREST }, { bg: CREAM, ink: FOREST, pop: "#c2410c" }] },
  { id: "sunset", name: "Sunset", inks: [{ bg: "#b8321a", ink: "#ffffff", pop: "#ffd36e" }, { bg: "#ffd36e", ink: "#5a1609", pop: "#b8321a" }, { bg: "#ffe9dc", ink: "#5a1609", pop: "#b8321a" }] },
  { id: "midnight", name: "Midnight", inks: [{ bg: "#15132b", ink: "#ffffff", pop: "#ff9ec4" }, { bg: "#2d2a6e", ink: "#ffffff", pop: "#ffd36e" }, { bg: "#ff9ec4", ink: "#15132b", pop: "#15132b" }] },
  { id: "paper", name: "Paper", inks: [{ bg: "#faf8f3", ink: "#1c1a17", pop: "#1c1a17" }, { bg: "#1c1a17", ink: "#faf8f3", pop: "#faf8f3" }, { bg: "#e9e3d6", ink: "#1c1a17", pop: "#1c1a17" }] },
];

const POSTER = '"Anybody Poster", "Inter Year", sans-serif', TEXT = '"Inter Year", -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
let fonts: Promise<unknown> | null = null;
function ready() {
  fonts ??= Promise.all([
    ...[500, 800].map(async (weight) => { const f = new FontFace("Inter Year", `url(/fonts/inter-${weight}.woff)`, { weight: String(weight) }); document.fonts.add(await f.load()); }),
    document.fonts.load(`800 100px "Anybody Poster"`, "2026"),
  ]).catch(() => { fonts = null; });
  return fonts;
}

/** Photos cut down once and kept, because the same few are on several pages. A phone can't hold them all full size. */
const kept = new Map<string, Promise<HTMLCanvasElement | null>>();
function photo(url: string): Promise<HTMLCanvasElement | null> {
  const had = kept.get(url);
  if (had) return had;
  const got = (async () => {
    const src = url.startsWith("https://images.unsplash.com/") ? `${url.split("?")[0]}?w=1080&q=80&fm=jpg&fit=max` : url;
    const r = await fetch(src);
    if (!r.ok) throw new Error("photo");
    const at = URL.createObjectURL(await r.blob());
    try {
      const img = new Image();
      img.src = at;
      await img.decode();
      const k = Math.min(1, 1080 / Math.min(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(at); }
  })().catch(() => { kept.delete(url); return null; });
  kept.set(url, got);
  return got;
}
export const forgetPhotos = () => kept.clear();

type G = CanvasRenderingContext2D;
function round(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
/** A photo filling a box. Tall ones keep a little more of the top, where faces are. */
function fill(g: G, c: HTMLCanvasElement, x: number, y: number, w: number, h: number, r = 0) {
  const k = Math.max(w / c.width, h / c.height), iw = c.width * k, ih = c.height * k;
  g.save();
  round(g, x, y, w, h, r);
  g.clip();
  g.drawImage(c, x - (iw - w) / 2, y - (ih - h) * 0.4, iw, ih);
  g.restore();
}
const set = (g: G, size: number, weight: 500 | 800 = 800, family = TEXT) => { g.font = `${weight} ${size}px ${family}`; };
/** The biggest one-line size up to `most` that fits. */
function sized(g: G, s: string, w: number, most: number, weight: 500 | 800 = 800, family = TEXT) {
  set(g, most, weight, family);
  const size = Math.min(most, Math.floor((most * w) / Math.max(1, g.measureText(s).width)));
  set(g, size, weight, family);
  return size;
}
/** Splits words over lines that fit; what doesn't fit ends in dots. */
function lines(g: G, s: string, w: number, max: number): string[] {
  const out: string[] = [];
  let line = "";
  const cut = (t: string) => { let x = t; while (x && g.measureText(`${x}…`).width > w) x = [...x].slice(0, -1).join(""); return `${x.trimEnd()}…`; };
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= w || !line) line = next;
    else { out.push(line); line = word; }
  }
  out.push(line);
  const shown = out.slice(0, max);
  if (out.length > max) shown[max - 1] = cut(`${shown[max - 1]} ${out[max]}`);
  return shown.map((l) => (g.measureText(l).width > w ? cut(l) : l));
}
function paragraph(g: G, s: string, x: number, y: number, w: number, max: number, lead: number) {
  const ls = lines(g, s, w, max);
  ls.forEach((l, i) => g.fillText(l, x, y + i * lead));
  return ls.length;
}
function stars(g: G, n: number, x: number, y: number, size: number, on: string) {
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, r = (k % 2 ? 0.42 : 1) * size / 2;
      g.lineTo(x + size / 2 + i * size * 1.15 + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = on;
    g.globalAlpha = i < n ? 1 : 0.25;
    g.fill();
  }
  g.globalAlpha = 1;
}
/** A heading at the top of a page. Gives back where the rest can start. */
function heading(g: G, k: Ink, words: string[]) {
  g.fillStyle = k.pop;
  const size = Math.min(...words.map((w) => sized(g, w, W - SIDE * 2, 150, 800, POSTER)));
  set(g, size, 800, POSTER);
  words.forEach((w, i) => g.fillText(w, SIDE, TOP + size * 0.8 + i * size * 0.98));
  return TOP + size * 0.8 + (words.length - 1) * size * 0.98 + 70;
}
/** One idea: its photo with the name on it, or the name on a block of colour. */
async function card(g: G, k: Ink, t: Tile, x: number, y: number, w: number, h: number) {
  const pic = t.photo ? await photo(t.photo) : null, pad = Math.min(32, w * 0.08);
  if (pic) {
    fill(g, pic, x, y, w, h, 28);
    const dark = g.createLinearGradient(0, y + h * 0.45, 0, y + h);
    dark.addColorStop(0, "rgba(0,0,0,0)"); dark.addColorStop(1, "rgba(0,0,0,.78)");
    g.fillStyle = dark; round(g, x, y, w, h, 28); g.fill();
    g.fillStyle = "#ffffff";
  } else { g.fillStyle = k.pop; round(g, x, y, w, h, 28); g.fill(); g.fillStyle = k.bg; }
  const size = pic ? 36 : Math.min(68, w * 0.11), lead = size * 1.15;
  set(g, size);
  const ls = lines(g, t.title, w - pad * 2, Math.max(1, Math.min(pic ? 2 : 4, Math.floor((h - pad * 2) / lead))));
  ls.forEach((l, i) => g.fillText(l, x + pad, y + h - pad - (ls.length - 1 - i) * lead - 6));
}

let logo: Promise<HTMLImageElement | null> | null = null;
/** Where it came from, on its own cream bar so it reads on every colour. */
async function foot(g: G) {
  logo ??= (async () => { const i = new Image(); i.src = "/brand/lively-logo.png"; await i.decode(); return i; })().catch(() => { logo = null; return null; });
  const mark = await logo, y = FOOT;
  g.fillStyle = CREAM;
  round(g, SIDE, y, W - SIDE * 2, 104, 30);
  g.fill();
  if (mark) g.drawImage(mark, SIDE + 30, y + 21, 212, 62);
  g.fillStyle = FOREST;
  g.textAlign = "right";
  set(g, 27, 500);
  g.fillText(location.host.startsWith("localhost") ? "Lively" : location.host, W - SIDE - 32, y + 62);
  g.textAlign = "left";
}

async function body(g: G, d: YearData, p: YearPage, k: Ink) {
  const wide = W - SIDE * 2, bottom = FOOT - 60;
  if (p.id === "cover") {
    const who = d.name ? `${d.name}'s` : "My", pics = (await Promise.all(p.photos.map(photo))).filter((c) => !!c);
    g.fillStyle = k.ink;
    sized(g, who, wide, 92);
    g.fillText(who, SIDE, TOP + 78);
    g.fillStyle = k.pop;
    const size = sized(g, String(d.year), wide + 12, 520, 800, POSTER), y = TOP + 130 + size * 0.74;
    g.fillText(String(d.year), SIDE - 8, y);
    // Prints laid over each other, the first one on top.
    const top = y + 60, high = bottom - top;
    const spots = pics.length === 1 ? [[0, 0, 1, 1, 0]] : pics.length === 2 ? [[0.02, 0, 0.6, 0.78, -3], [0.42, 0.26, 0.56, 0.72, 3]] : [[0.24, 0.3, 0.54, 0.68, -2], [0, 0.01, 0.5, 0.6, -5], [0.5, 0, 0.49, 0.6, 4]];
    if (!pics.length) { g.fillStyle = k.ink; set(g, 76); paragraph(g, "What I did, where I went and what I'd do again.", SIDE, top + 90, wide, 5, 92); }
    for (let i = pics.length - 1; i >= 0; i--) {
      const [x, yy, w, h, turn] = spots[i], bw = wide * w, bh = high * h;
      g.save();
      g.translate(SIDE + wide * x + bw / 2, top + high * yy + bh / 2);
      g.rotate((turn * Math.PI) / 180);
      if (pics.length > 1) { g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = "#ffffff"; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.shadowColor = "transparent"; }
      const m = pics.length > 1 ? 16 : 0;
      fill(g, pics[i], -bw / 2 + m, -bh / 2 + m, bw - m * 2, bh - m * 2, m ? 0 : 32);
      g.restore();
    }
  } else if (p.id === "numbers") {
    g.fillStyle = k.ink;
    set(g, 60);
    g.fillText(`${d.year} in numbers`, SIDE, TOP + 50);
    const from = TOP + 110, row = Math.min(400, (bottom - from) / p.stats.length);
    p.stats.forEach((s, i) => {
      const y = from + row * (i + 1) - row * 0.16, size = row * 0.95;
      g.fillStyle = k.pop;
      const got = sized(g, String(s.n), wide * 0.52, size, 800, POSTER);
      g.fillText(String(s.n), SIDE - 4, y);
      const x = SIDE + g.measureText(String(s.n)).width + 34;
      g.fillStyle = k.ink;
      sized(g, s.label, W - SIDE - x, Math.min(84, got * 0.42));
      g.fillText(s.label, x, y - 4);
    });
  } else if (p.id === "firsts") {
    const y = heading(g, k, [`${p.n} THINGS`, "FOR THE", "FIRST TIME"]), n = p.tiles.length, cols = n < 3 ? 1 : 2, rows = Math.ceil(n / cols), gap = 22;
    const h = (bottom - y - gap * (rows - 1)) / rows;
    for (const [i, t] of p.tiles.entries()) {
      const last = i === n - 1 && n % cols === 1 && cols > 1, w = last ? wide : (wide - gap * (cols - 1)) / cols;
      await card(g, k, t, SIDE + (last ? 0 : (i % cols) * (w + gap)), y + Math.floor(i / cols) * (h + gap), w, h);
    }
  } else if (p.id === "favourites") {
    const y = heading(g, k, ["MY", "FAVOURITES"]), row = Math.min(230, (bottom - y) / p.tiles.length), side = row - 34;
    for (const [i, t] of p.tiles.entries()) {
      const top = y + i * row, pic = t.photo ? await photo(t.photo) : null;
      if (pic) fill(g, pic, SIDE, top, side, side, 26);
      else { g.fillStyle = k.pop; round(g, SIDE, top, side, side, 26); g.fill(); g.fillStyle = k.bg; set(g, side * 0.5, 800, POSTER); g.textAlign = "center"; g.fillText(String(i + 1), SIDE + side / 2, top + side * 0.68); g.textAlign = "left"; }
      g.fillStyle = k.ink;
      set(g, 48);
      const x = SIDE + side + 36, ls = lines(g, t.title, W - SIDE - x, 2), high = ls.length * 56 + 44, at = top + (side - high) / 2 + 42;
      ls.forEach((l, j) => g.fillText(l, x, at + j * 56));
      stars(g, t.rating ?? 0, x, at + ls.length * 56 - 18, 32, k.pop);
    }
  } else if (p.id === "nights") {
    let y = heading(g, k, [`${p.n} ${p.n === 1 ? "NIGHT" : "NIGHTS"}`, "OUT"]);
    if (p.friends) { g.fillStyle = k.ink; set(g, 48); g.fillText(p.friends === 1 ? "and someone to share it with" : `with ${p.friends} other people`, SIDE, y + 10); y += 70; }
    const n = p.tiles.length, gap = 22, h = Math.min(420, (bottom - y - gap * (n - 1)) / Math.max(1, n));
    for (const [i, t] of p.tiles.entries()) await card(g, k, t, SIDE, y + i * (h + gap), wide, h);
  } else if (p.id === "months") {
    let y = heading(g, k, ["MONTH", "BY MONTH"]);
    if (p.busiest) { g.fillStyle = k.ink; set(g, 46); g.fillText(`${p.busiest} was the big one`, SIDE, y + 6); y += 60; }
    const gap = 18, w = (wide - gap * 2) / 3, h = (bottom - y - gap * 3) / 4;
    for (const [i, m] of p.months.entries()) {
      const x = SIDE + (i % 3) * (w + gap), top = y + Math.floor(i / 3) * (h + gap), pic = m.photo ? await photo(m.photo) : null;
      const label = new Date(Date.UTC(2026, i, 15)).toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" }).replace(".", "");
      if (pic) {
        fill(g, pic, x, top, w, h, 22);
        g.fillStyle = "rgba(0,0,0,.34)"; round(g, x, top, w, h, 22); g.fill();
      } else { g.globalAlpha = m.n ? 1 : 0.14; g.fillStyle = m.n ? k.pop : k.ink; round(g, x, top, w, h, 22); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = pic ? "#ffffff" : m.n ? k.bg : k.ink;
      set(g, 44);
      g.fillText(label, x + 22, top + 60);
      if (m.n) { set(g, 72, 800, POSTER); g.fillText(String(m.n), x + 22, top + h - 26); }
    }
  } else if (p.id === "photos") {
    const n = p.photos.length, from = TOP - 10, gap = 14;
    // Rows of two or three, mixed so it doesn't look like a table.
    const plan: Record<number, number[]> = { 5: [2, 3], 6: [2, 1, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [2, 3, 1, 3], 10: [3, 2, 3, 2], 11: [3, 2, 3, 3], 12: [3, 3, 3, 3] };
    const rows = plan[n] ?? [n], tall = rows.map((c) => (c === 1 ? 1.15 : c === 2 ? 1.1 : 0.9)), sum = tall.reduce((a, b) => a + b, 0);
    let y = from, i = 0;
    for (const [r, c] of rows.entries()) {
      const h = ((bottom - from - gap * (rows.length - 1)) * tall[r]) / sum, w = (wide - gap * (c - 1)) / c;
      for (let j = 0; j < c; j++, i++) {
        const pic = await photo(p.photos[i]), x = SIDE + j * (w + gap);
        if (pic) fill(g, pic, x, y, w, h, 20); else { g.fillStyle = k.pop; round(g, x, y, w, h, 20); g.fill(); }
      }
      y += h + gap;
    }
  } else {
    const pic = p.photo ? await photo(p.photo) : null;
    g.fillStyle = k.pop;
    const size = sized(g, `MY ${d.year}`, wide, 230, 800, POSTER);
    let y = TOP + size * 0.75;
    g.fillText(`MY ${d.year}`, SIDE - 4, y);
    y += 56;
    if (pic) { fill(g, pic, SIDE, y, wide, 440, 30); y += 440 + 30; }
    const cols = p.stats.length < 2 ? 1 : 2, w = wide / cols;
    p.stats.forEach((s, i) => {
      const x = SIDE + (i % cols) * w, at = y + 100 + Math.floor(i / cols) * 128;
      g.fillStyle = k.pop; set(g, 104, 800, POSTER); g.fillText(String(s.n), x, at);
      const nx = x + g.measureText(String(s.n)).width + 18;
      g.fillStyle = k.ink; sized(g, s.label, x + w - nx - 16, 42); g.fillText(s.label, nx, at - 4);
    });
    y += Math.ceil(p.stats.length / cols) * 128 + 60;
    if (p.best.length) {
      g.fillStyle = k.ink; set(g, 36, 500); g.fillText("The best of it", SIDE, y + 20);
      set(g, 50);
      p.best.forEach((b, i) => g.fillText(lines(g, b, wide, 1)[0], SIDE, y + 84 + i * 64));
      y += 84 + p.best.length * 64;
    }
    g.fillStyle = k.pop;
    sized(g, `What's your first for ${d.year + 1}?`, wide, 60);
    g.fillText(`What's your first for ${d.year + 1}?`, SIDE, bottom - 6);
  }
}

/** One page as a file, ready for the phone's share menu. */
export async function paintPage(d: YearData, p: YearPage, at: number, look: YearLook): Promise<File> {
  await ready();
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!, k = look.inks[at % look.inks.length];
  g.fillStyle = k.bg;
  g.fillRect(0, 0, W, H);
  g.imageSmoothingQuality = "high";
  await body(g, d, p, k);
  await foot(g);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
  c.width = c.height = 0; // iPhones only allow so much canvas memory at once
  if (!blob) throw new Error("That page couldn't be drawn. Try again.");
  return new File([blob], `lively-${d.year}-${at + 1}-${p.id}.jpg`, { type: "image/jpeg" });
}
