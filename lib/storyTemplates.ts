// Ready-made layouts for stories: collages, progress updates, birthdays and trips. Pure data and sums, shared by
// the preview (components/stories/TemplateArt.tsx) and the picture we upload (lib/storyPhoto.ts), so both match.
// Everything is measured on a 1080 x 1920 frame. The words are ordinary text stickers: people can edit, move or
// remove them, and the word check reads them like any other text.
import type { Font, TextSticker } from "./storyStickers";

export type Frame = "plain" | "polaroid" | "tape" | "circle";
export interface Slot { x: number; y: number; w: number; h: number; rot?: number; frame?: Frame; /** Rounded corners. */ round?: number }
export interface Word {
  /** What the words are for. It keeps your words when you switch to another template. */
  role: string; text: string;
  /** Only a suggestion: it never shows up on the story unless you write something there. */
  hint?: boolean;
  x: number; y: number; scale: number; font?: Font; rot?: number; color?: string; box?: boolean;
}
export type Group = "Collage" | "Progress" | "Birthday" | "Trip" | "Everyday";
export const GROUPS: Group[] = ["Collage", "Progress", "Birthday", "Trip", "Everyday"];
export interface Template {
  id: string; name: string; group: Group; back: [string, string]; slots: Slot[]; words: Word[];
  /** Shapes drawn behind the photos, as SVG. */
  decor?: (o: { ink: string; pct: number }) => string;
  /** Has a "how far along" bar. */
  pct?: number;
  /** The first photo is the earliest and the last one is the latest. */
  inOrder?: boolean;
}

// ---------- sums ----------
/** A photo in a space: zoom 1 just covers it, and fx, fy (0 to 1) say which part shows. */
export interface Crop { zoom: number; fx: number; fy: number }
export const CENTRED: Crop = { zoom: 1, fx: 0.5, fy: 0.5 };
/** Where the whole photo sits, measured from the space's top left corner. It always covers the space. */
export function cropRect(s: { w: number; h: number }, w: number, h: number, c: Crop) {
  const k = Math.max(s.w / w, s.h / h) * Math.max(1, c.zoom);
  const pw = w * k, ph = h * k;
  return { x: -(pw - s.w) * c.fx, y: -(ph - s.h) * c.fy, w: pw, h: ph };
}
/** Slide the photo inside its space by dx, dy (in frame units, as seen on screen), following the space's tilt. */
export function slide(s: Slot, w: number, h: number, c: Crop, dx: number, dy: number): Crop {
  const a = (-(s.rot ?? 0) * Math.PI) / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const r = cropRect(s, w, h, c);
  const move = (f: number, by: number, spare: number) => (spare > 1 ? Math.min(1, Math.max(0, f - by / spare)) : f);
  return { ...c, fx: move(c.fx, x, r.w - s.w), fy: move(c.fy, y, r.h - s.h) };
}
/** The white card around a photo: how far it reaches past each side, and its corners. */
export function edge(s: Slot): { side: number; bottom: number; round: number } {
  if (s.frame === "polaroid") return { side: s.w * 0.05, bottom: s.w * 0.17, round: 6 };
  if (s.frame === "tape") return { side: s.w * 0.035, bottom: s.w * 0.035, round: 4 };
  return { side: 0, bottom: 0, round: s.frame === "circle" ? s.w / 2 : s.round ?? 0 };
}
/** Whether a background is light, so words and shapes on it should be dark. */
export function isLight([a, b]: [string, string]): boolean {
  const lum = (c: string) => {
    const n = c.startsWith("#") ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : (c.match(/\d+/g) ?? []).map(Number);
    return n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11;
  };
  return (lum(a) + lum(b)) / 2 > 150;
}
export const inkFor = (back: [string, string]) => (isLight(back) ? "#164A3A" : "#ffffff");
export const decorSvg = (t: Template, back: [string, string], pct: number) => (t.decor ? `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${t.decor({ ink: inkFor(back), pct })}</svg>` : "");
export const svgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
export const pctText = (pct: number) => (pct >= 100 ? "Done!" : `${Math.round(pct)}% there`);

// ---------- words ----------
export const wordId = (role: string) => `w${role}`;
/** A template's words as stickers. Anything already written for the same spot is carried over. */
export function wordsFor(t: Template, back: [string, string], pct: number, had: TextSticker[] = []): { stickers: TextSticker[]; hints: string[] } {
  const hints: string[] = [];
  const stickers = t.words.map((w): TextSticker => {
    const id = wordId(w.role), old = w.role === "pct" ? undefined : had.find((s) => s.id === id);
    if (w.hint && !old) hints.push(id);
    return { id, kind: "text", text: old?.text ?? (w.role === "pct" ? pctText(pct) : w.text), font: w.font ?? "modern", color: w.color ?? inkFor(back), box: !!w.box, x: w.x, y: w.y, scale: w.scale, rot: w.rot ?? 0 };
  });
  return { stickers, hints };
}

// ---------- layouts ----------
/** Rows of photos edge to edge: [2, 1, 2] is two, one, two. */
function rows(counts: number[], heights = counts.map(() => 1), gap = 12): Slot[] {
  const tall = 1920 - gap * (counts.length - 1), sum = heights.reduce((a, b) => a + b, 0);
  let y = 0;
  return counts.flatMap((n, r) => {
    const h = Math.round((tall * heights[r]) / sum), w = (1080 - gap * (n - 1)) / n, at = y;
    y += h + gap;
    return Array.from({ length: n }, (_, i) => ({ x: Math.round(i * (w + gap)), y: at, w: Math.round(w), h }));
  });
}
const grid = (n: number, slots: Slot[]): Template => ({ id: `grid${n}`, name: `${n} photos`, group: "Collage", back: ["#ffffff", "#ffffff"], slots, words: [] });
const GRIDS = [
  grid(2, rows([1, 1])), grid(3, rows([1, 2], [1.35, 1])), grid(4, rows([2, 2])), grid(5, rows([2, 1, 2], [1, 1.15, 1])),
  grid(6, rows([2, 2, 2])), grid(7, rows([2, 3, 2], [1.1, 0.9, 1.1])), grid(8, rows([2, 2, 2, 2])), grid(9, rows([3, 3, 3])),
];

const PARTY = ["#E4572E", "#F2B134", "#2E86AB", "#C5DC58", "#F4A6B8", "#8E5BA6"];
/** The same scatter every time, so the preview and the picture agree. */
function confetti(n: number, seed: number, top = 0, bottom = 1920, /** Bands kept clear for words, from and to. */ clear: [number, number][] = []): string {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const x = Math.round(r() * 1080), y = Math.round(top + r() * (bottom - top)), a = Math.round(r() * 180), c = PARTY[i % PARTY.length];
    if (x > 130 && x < 950 && clear.some(([from, to]) => y > from - 40 && y < to)) return "";
    return i % 3 ? `<rect x="${x}" y="${y}" width="${14 + (i % 4) * 4}" height="${30 + (i % 3) * 8}" rx="4" fill="${c}" transform="rotate(${a} ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${9 + (i % 4) * 3}" fill="${c}"/>`;
  }).join("");
}
function bunting(y: number, ink: string): string {
  const flags = 9;
  const at = (t: number) => [t * 1160 - 40, y + Math.sin(t * Math.PI) * 120];
  const line = Array.from({ length: 25 }, (_, i) => at(i / 24).map(Math.round).join(",")).join(" ");
  return `<polyline points="${line}" fill="none" stroke="${ink}" stroke-width="5"/>` + Array.from({ length: flags }, (_, i) => {
    const [x1, y1] = at((i + 0.12) / flags), [x2, y2] = at((i + 0.88) / flags);
    return `<path d="M${Math.round(x1)} ${Math.round(y1)}L${Math.round(x2)} ${Math.round(y2)}L${Math.round((x1 + x2) / 2)} ${Math.round((y1 + y2) / 2 + 105)}z" fill="${PARTY[i % PARTY.length]}"/>`;
  }).join("");
}
const balloon = (x: number, y: number, r: number, c: string, ink: string, to: number) =>
  `<path d="M${x} ${y + r * 1.25}q${r * 0.4} ${(to - y) * 0.3} 0 ${(to - y) * 0.5}t0 ${(to - y) * 0.4}" fill="none" stroke="${ink}" stroke-width="4" opacity=".5"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="${c}"/><path d="M${x - 14} ${y + r * 1.32}l14 -22l14 22z" fill="${c}"/><ellipse cx="${x - r * 0.35}" cy="${y - r * 0.5}" rx="${r * 0.16}" ry="${r * 0.28}" fill="#fff" opacity=".45" transform="rotate(25 ${x - r * 0.35} ${y - r * 0.5})"/>`;
const pin = (x: number, y: number) => `<path d="M${x} ${y}c-34 -46 -48 -70 -48 -96a48 48 0 0 1 96 0c0 26 -14 50 -48 96z" fill="#E4572E"/><circle cx="${x}" cy="${y - 96}" r="18" fill="#fff"/>`;

export const TEMPLATES: Template[] = [
  ...GRIDS,
  {
    id: "taped", name: "Taped", group: "Collage", back: ["#F6F1E7", "#E4D8C3"],
    slots: [{ x: 80, y: 330, w: 520, h: 640, rot: -4, frame: "tape" }, { x: 560, y: 470, w: 440, h: 440, rot: 5, frame: "tape" }, { x: 90, y: 1050, w: 430, h: 520, rot: 3, frame: "tape" }, { x: 500, y: 980, w: 500, h: 660, rot: -3, frame: "tape" }],
    words: [{ role: "title", text: "Add a title", hint: true, x: 50, y: 12.5, scale: 1.4, font: "marker" }],
  },
  {
    id: "polaroids", name: "Polaroids", group: "Collage", back: ["#0F2A43", "#2E86AB"],
    slots: [{ x: 90, y: 330, w: 560, h: 560, rot: -7, frame: "polaroid" }, { x: 450, y: 720, w: 540, h: 540, rot: 6, frame: "polaroid" }, { x: 130, y: 1150, w: 540, h: 540, rot: -4, frame: "polaroid" }],
    words: [{ role: "title", text: "Add a title", hint: true, x: 50, y: 12.5, scale: 1.3, font: "marker" }],
  },
  {
    id: "thennow", name: "Then and now", group: "Progress", back: ["#164A3A", "#0d2f25"], inOrder: true,
    slots: [{ x: 44, y: 470, w: 486, h: 980, round: 32 }, { x: 550, y: 470, w: 486, h: 980, round: 32 }],
    words: [
      { role: "title", text: "Progress update", x: 50, y: 14.5, scale: 1.5, font: "serif" }, { role: "goal", text: "What you're working on", hint: true, x: 50, y: 20, scale: 0.75 },
      { role: "a", text: "Then", x: 26.5, y: 72, scale: 0.8, color: "#ffffff", box: true }, { role: "b", text: "Now", x: 73.5, y: 72, scale: 0.8, color: "#C5DC58", box: true },
      { role: "sub", text: "How long it took", hint: true, x: 50, y: 82, scale: 0.9 },
    ],
  },
  {
    id: "goal", name: "How far along", group: "Progress", back: ["#F6F1E7", "#E4D8C3"], pct: 60,
    slots: [{ x: 90, y: 480, w: 900, h: 860, round: 44 }],
    decor: ({ ink, pct }) => `<rect x="90" y="1500" width="900" height="56" rx="28" fill="${ink}" opacity=".16"/><rect x="90" y="1500" width="${Math.max(56, Math.round(9 * Math.min(100, pct)))}" height="56" rx="28" fill="#E4572E"/>`,
    words: [{ role: "title", text: "Progress update", x: 50, y: 13.5, scale: 1.5, font: "serif" }, { role: "goal", text: "What you're working on", hint: true, x: 50, y: 20, scale: 0.8 }, { role: "pct", text: "", x: 50, y: 74.5, scale: 1.1 }, { role: "sub", text: "What's next", hint: true, x: 50, y: 86, scale: 0.8 }],
  },
  {
    id: "steps", name: "Start to finish", group: "Progress", back: ["#1B1B1F", "#33333b"], inOrder: true,
    slots: [{ x: 330, y: 400, w: 690, h: 410, round: 30 }, { x: 330, y: 850, w: 690, h: 410, round: 30 }, { x: 330, y: 1300, w: 690, h: 410, round: 30 }],
    decor: ({ ink }) => `<path d="M165 540V1440" stroke="${ink}" stroke-width="6" opacity=".35"/>${[540, 990, 1440].map((y, i) => `<circle cx="165" cy="${y}" r="26" fill="${["#F2B134", "#E4572E", "#C5DC58"][i]}"/>`).join("")}`,
    words: [{ role: "title", text: "Progress update", x: 50, y: 14, scale: 1.15, font: "poster" }, { role: "a", text: "Start", x: 15.3, y: 32, scale: 0.7 }, { role: "mid", text: "Middle", x: 15.3, y: 55.4, scale: 0.7 }, { role: "b", text: "Now", x: 15.3, y: 78.8, scale: 0.7 }],
  },
  {
    id: "birthday", name: "Happy birthday", group: "Birthday", back: ["#F4A6B8", "#F6F1E7"],
    slots: [{ x: 210, y: 620, w: 660, h: 700, rot: -3, frame: "polaroid" }],
    decor: () => confetti(90, 77, 0, 1920, [[240, 570], [1540, 1700]]),
    words: [{ role: "title", text: "Happy birthday", x: 50, y: 17, scale: 1.75, font: "marker", rot: -3 }, { role: "name", text: "Their name", hint: true, x: 50, y: 25.5, scale: 1.2, font: "marker" }, { role: "sub", text: "A few words for them", hint: true, x: 50, y: 84, scale: 0.85 }],
  },
  {
    id: "balloons", name: "Balloons", group: "Birthday", back: ["#0F2A43", "#1d4a6b"],
    slots: [{ x: 210, y: 660, w: 660, h: 660, frame: "circle" }],
    decor: ({ ink }) => balloon(150, 480, 95, "#E4572E", ink, 1500) + balloon(310, 330, 80, "#F2B134", ink, 1500) + balloon(770, 320, 85, "#C5DC58", ink, 1500) + balloon(935, 490, 95, "#F4A6B8", ink, 1500) + `<circle cx="540" cy="990" r="352" fill="#fff"/>`,
    words: [{ role: "title", text: "Happy birthday", x: 50, y: 75, scale: 1.55, font: "serif" }, { role: "name", text: "Their name", hint: true, x: 50, y: 81.5, scale: 1.1, font: "serif" }, { role: "sub", text: "A few words for them", hint: true, x: 50, y: 88, scale: 0.75 }],
  },
  {
    id: "party", name: "Party", group: "Birthday", back: ["#F6F1E7", "#ffffff"],
    slots: [{ x: 90, y: 660, w: 430, h: 430, rot: -3, frame: "polaroid" }, { x: 565, y: 645, w: 430, h: 430, rot: 3, frame: "polaroid" }, { x: 85, y: 1230, w: 430, h: 430, rot: 2, frame: "polaroid" }, { x: 560, y: 1240, w: 430, h: 430, rot: -3, frame: "polaroid" }],
    decor: ({ ink }) => bunting(170, ink) + confetti(40, 1234, 380, 1900, [[380, 640]]),
    words: [{ role: "title", text: "What a party", x: 50, y: 24, scale: 1.6, font: "marker" }, { role: "sub", text: "Whose birthday?", hint: true, x: 50, y: 29.5, scale: 0.8 }],
  },
  {
    id: "postcard", name: "Postcard", group: "Trip", back: ["#A7D8E8", "#2E86AB"],
    slots: [{ x: 110, y: 380, w: 860, h: 640, round: 10 }, { x: 110, y: 1050, w: 420, h: 380, round: 10 }, { x: 550, y: 1050, w: 420, h: 380, round: 10 }],
    decor: () => `<rect x="70" y="340" width="940" height="1330" rx="18" fill="#fff"/><g fill="none" stroke="#2E86AB" stroke-width="6"><circle cx="880" cy="1545" r="66"/><circle cx="880" cy="1545" r="50" stroke-width="3"/><path d="M740 1515q18 -16 36 0t36 0M740 1545q18 -16 36 0t36 0M740 1575q18 -16 36 0t36 0"/></g><path d="M858 1560l44 -30m0 0l-22 0m22 0l0 22" stroke="#2E86AB" stroke-width="6" fill="none"/>`,
    words: [{ role: "title", text: "Where you went", hint: true, x: 37, y: 79, scale: 1.1, font: "marker", color: "#164A3A" }, { role: "sub", text: "When, or with who", hint: true, x: 37, y: 83.5, scale: 0.65, color: "#164A3A" }, { role: "top", text: "Greetings from", x: 50, y: 13.5, scale: 1.3, font: "serif" }],
  },
  {
    id: "route", name: "Stop by stop", group: "Trip", back: ["#F6F1E7", "#dfe8c4"], inOrder: true,
    slots: [{ x: 70, y: 390, w: 560, h: 400, round: 36 }, { x: 450, y: 850, w: 560, h: 400, round: 36 }, { x: 70, y: 1310, w: 560, h: 400, round: 36 }],
    decor: ({ ink }) => `<path d="M790 590C1010 640 960 800 730 850C420 900 180 960 225 1050C330 1080 400 1190 420 1310C700 1400 800 1420 800 1510" fill="none" stroke="${ink}" stroke-width="8" stroke-dasharray="4 26" stroke-linecap="round"/>${pin(790, 590)}${pin(225, 1050)}${pin(800, 1510)}`,
    words: [{ role: "title", text: "Where you went", hint: true, x: 50, y: 13.5, scale: 1.5, font: "marker" }, { role: "a", text: "First stop", hint: true, x: 73, y: 20.8, scale: 0.65 }, { role: "mid", text: "Next stop", hint: true, x: 20, y: 57.3, scale: 0.65 }, { role: "b", text: "Last stop", hint: true, x: 78, y: 81.5, scale: 0.65 }],
  },
  {
    id: "tripwall", name: "Trip collage", group: "Trip", back: ["#ffffff", "#ffffff"],
    slots: [{ x: 0, y: 0, w: 1080, h: 890 }, { x: 0, y: 902, w: 534, h: 503 }, { x: 546, y: 902, w: 534, h: 503 }, { x: 0, y: 1417, w: 534, h: 503 }, { x: 546, y: 1417, w: 534, h: 503 }],
    words: [{ role: "title", text: "Where you went", hint: true, x: 50, y: 46.7, scale: 1.2, font: "serif", color: "#ffffff", box: true }],
  },
  {
    id: "night", name: "Night out", group: "Everyday", back: ["#1a1030", "#4a1f5e"],
    slots: [{ x: 90, y: 420, w: 600, h: 600, rot: -4, frame: "tape" }, { x: 540, y: 860, w: 460, h: 460, rot: 5, frame: "tape" }, { x: 100, y: 1130, w: 500, h: 500, rot: 3, frame: "tape" }],
    decor: () => confetti(34, 4242, 200, 1850, [[180, 370], [1680, 1800]]),
    words: [{ role: "title", text: "Last night", x: 50, y: 14.5, scale: 2, font: "poster", color: "#F2B134" }, { role: "sub", text: "Where, and who with", hint: true, x: 50, y: 90.5, scale: 0.8 }],
  },
  {
    id: "week", name: "This week", group: "Everyday", back: ["#F6F1E7", "#F6F1E7"],
    slots: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 70 + (i % 2) * 480, y: 420 + Math.floor(i / 2) * 450, w: 460, h: 430, round: 26 })),
    words: [{ role: "title", text: "This week", x: 50, y: 14, scale: 1.8, font: "serif" }, { role: "sub", text: "The best part", hint: true, x: 50, y: 95, scale: 0.7 }],
  },
];
export const templateById = (id: unknown): Template | undefined => TEMPLATES.find((t) => t.id === id);

/** A plain collage with room for this many photos. */
export const gridFor = (n: number): Template => GRIDS[Math.min(GRIDS.length - 1, Math.max(0, n - 2))];
export const isGrid = (t: Template) => t.id.startsWith("grid");
