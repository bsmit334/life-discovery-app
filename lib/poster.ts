// How a plan's invite looks: five drawn posters, or the idea's own photo. The same drawing is used on the
// invite page, in the host's picker and in the preview a group chat shows. No server code here.

export type PosterLook = "photo" | "forest" | "lime" | "night" | "coral" | "sky";
export type DrawnLook = Exclude<PosterLook, "photo">;
export type Motif = "sun" | "moon" | "plate" | "sound" | "ball" | "holds" | "snow" | "hills" | "screen" | "film";

interface Palette { label: string; bg: string; ink: string; sticker: string; stickerInk: string; a: string; b: string; c: string }
export const LOOKS: Record<DrawnLook, Palette> = {
  forest: { label: "Forest", bg: "#164a3a", ink: "#ffffff", sticker: "#fbf5e5", stickerInk: "#10251d", a: "#c5dc58", b: "#2b6b55", c: "#f4d35e" },
  lime: { label: "Lime", bg: "#c5dc58", ink: "#10251d", sticker: "#fbf5e5", stickerInk: "#10251d", a: "#164a3a", b: "#adc53f", c: "#ffffff" },
  night: { label: "Night", bg: "#141c3a", ink: "#ffffff", sticker: "#f4d35e", stickerInk: "#141c3a", a: "#ff8a5c", b: "#2c3a74", c: "#f4d35e" },
  coral: { label: "Coral", bg: "#ff8a5c", ink: "#2a0f05", sticker: "#2a0f05", stickerInk: "#ffffff", a: "#fbf5e5", b: "#f0703e", c: "#2a0f05" },
  sky: { label: "Sky", bg: "#9fd4e8", ink: "#0d2a3a", sticker: "#0d2a3a", stickerInk: "#ffffff", a: "#fbf5e5", b: "#7dbfd8", c: "#ff8a5c" },
};
export const LOOK_ORDER: PosterLook[] = ["photo", "forest", "lime", "night", "coral", "sky"];
export const isLook = (v: unknown): v is PosterLook => typeof v === "string" && (LOOK_ORDER as string[]).includes(v);

/** The look to draw. "Photo" needs a photo we may use, so plans without one get the forest poster. */
export const drawnLook = (look: PosterLook, hasPhoto: boolean): PosterLook => (look === "photo" && !hasPhoto ? "forest" : look);
export const paletteOf = (look: PosterLook): Palette => LOOKS[look === "photo" ? "forest" : look];

const MOTIFS: [Motif, RegExp][] = [
  ["plate", /\b(dinner|brunch|lunch|breakfast|eat|eats|food|restaurant|cafe|coffee|tea|bakery|pizza|taco|tacos|sushi|ramen|dumplings?|cook|cooking|bake|baking|patio)\b/i],
  ["sound", /\b(music|concert|gig|open mic|karaoke|band|dj|jazz|choir|guitar|sing|singing|dance|dancing|salsa)\b/i],
  ["moon", /\b(night out|bars?|pubs?|drinks?|cocktails?|clubs?|nightlife|brewery|trivia|movie|film|comedy|stars?|stargazing)\b/i],
  ["holds", /\b(climb|climbing|bouldering|ropes)\b/i],
  ["snow", /\b(skate|skating|hockey|ski|skiing|snowshoe|snowshoeing|tubing|curling|ice|sledding|tobogganing)\b/i],
  ["ball", /\b(soccer|basketball|volleyball|tennis|pickleball|bowling|golf|baseball|game|games|gym|sports?|arena)\b/i],
  ["hills", /\b(hike|hiking|trail|trails|walk|park|camp|camping|beach|kayak|paddle|canoe|garden|outdoors?|nature|bike|cycling|market)\b/i],
];
/** These say what the plan is, whatever the game or the movie is called ("Ice Age: Boiling Point movie night"). */
const FIRST: [Motif, RegExp][] = [["screen", /\bwatch part(y|ies)\b/i], ["film", /\bmovie night\b/i]];
/** The drawing that suits a plan: whatever its name mentions first, or failing that its tags. */
export function motifFor(title: string, tags: string[] = []): Motif {
  const sure = FIRST.find(([, re]) => re.test(title));
  if (sure) return sure[0];
  for (const text of [title, tags.join(" ")]) {
    const found = MOTIFS.map(([m, re]) => ({ m, at: text.search(re) })).filter((f) => f.at >= 0).sort((a, b) => a.at - b.at)[0];
    if (found) return found.m;
  }
  return "sun";
}

const ring = (cx: number, cy: number, r: number, w: number, color: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const dot = (cx: number, cy: number, r: number, color: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;

function drawing(m: Motif, p: Palette): string {
  if (m === "moon") {
    const stars = [[120, 150, 9], [230, 330, 6], [95, 470, 7], [350, 110, 6], [420, 300, 9], [890, 560, 7], [300, 560, 5]].map(([x, y, r]) => dot(x, y, r, p.c)).join("");
    const towers = [[0, 640, 130], [130, 560, 110], [240, 690, 150], [390, 600, 90], [480, 720, 170], [650, 620, 120], [770, 700, 110], [880, 590, 120]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${1000 - y}" fill="${p.b}"/>`).join("");
    return `${stars}${dot(500, 300, 170, p.a)}${dot(430, 255, 148, p.bg)}${towers}`;
  }
  if (m === "plate") {
    return `<g transform="translate(60 20) scale(.8)">${dot(560, 360, 330, p.b)}${dot(560, 360, 255, p.a)}${ring(560, 360, 185, 10, p.bg)}${dot(500, 330, 74, p.c)}${dot(628, 300, 52, p.bg)}${dot(610, 430, 66, p.c)}`
      + `<rect x="96" y="60" width="26" height="640" rx="13" fill="${p.a}" transform="rotate(-6 109 380)"/><rect x="156" y="60" width="26" height="640" rx="13" fill="${p.a}" transform="rotate(-2 169 380)"/></g>`;
  }
  if (m === "sound") {
    const bars = [180, 330, 520, 690, 430, 600, 280, 470, 210].map((h, i) => `<rect x="${60 + i * 100}" y="${390 - h / 2}" width="62" height="${h}" rx="31" fill="${i % 3 === 1 ? p.c : i % 3 === 2 ? p.b : p.a}"/>`).join("");
    return bars;
  }
  if (m === "ball") {
    return `<g transform="translate(-60 40) scale(.8)">${ring(640, 330, 420, 60, p.b)}${dot(640, 330, 290, p.a)}<g fill="none" stroke="${p.bg}" stroke-width="16"><path d="M350 330h580M640 40v580"/><path d="M430 130c120 110 120 290 0 400M850 130c-120 110-120 290 0 400"/></g>`
      + `<path d="M-20 900C160 640 220 560 330 520" fill="none" stroke="${p.c}" stroke-width="20" stroke-dasharray="2 52" stroke-linecap="round"/></g>`;
  }
  if (m === "holds") {
    const holds: [number, number, number, number, string][] = [[250, 160, 1.5, -20, p.a], [480, 330, 2.1, 25, p.c], [205, 430, 1.2, 60, p.b], [700, 450, 1.5, -50, p.a], [400, 90, .8, 10, p.b], [365, 560, 1, -10, p.a], [850, 300, 1.2, 80, p.b], [600, 120, .9, 40, p.b], [560, 590, .8, 0, p.b]];
    return `<path d="M210 700 250 160 480 330 700 450" fill="none" stroke="${p.b}" stroke-width="10" stroke-dasharray="4 26" stroke-linecap="round"/>`
      + holds.map(([x, y, s, r, color]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-62 8C-66-34-28-52 4-46c38 6 66 20 62 50-4 34-44 40-74 38-30 0-52-8-54-34z" fill="${color}"/><circle cx="4" cy="-4" r="11" fill="${p.bg}"/></g>`).join("");
  }
  if (m === "snow") {
    const arm = `<path d="M0 0V-250M0-95l-62-62M0-95l62-62M0-170l-46-46M0-170l46-46"/>`;
    const flake = (x: number, y: number, s: number, w: number, color: string) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">${arm}</g>`).join("")}</g>`;
    return `${flake(480, 330, 1.05, 30, p.a)}${flake(190, 130, .32, 34, p.b)}${flake(800, 520, .42, 34, p.b)}${flake(190, 560, .26, 38, p.c)}`;
  }
  if (m === "screen") {
    // A big TV with a game on, and a bucket of popcorn in front.
    const corn = [[-70, -8, 34], [-20, -34, 40], [40, -28, 38], [84, -4, 30], [8, -70, 30]].map(([x, y, r]) => dot(x, y, r, p.c)).join("");
    return `<g transform="translate(20 60)"><rect x="40" y="0" width="760" height="450" rx="36" fill="${p.a}"/><rect x="76" y="36" width="688" height="378" rx="16" fill="${p.b}"/>`
      // A scoreboard, so it suits any sport.
      + `<rect x="130" y="120" width="220" height="210" rx="28" fill="${p.a}"/><rect x="490" y="120" width="220" height="210" rx="28" fill="${p.a}"/>${dot(420, 185, 20, p.c)}${dot(420, 265, 20, p.c)}<g fill="none" stroke="${p.bg}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><path d="M205 175h70v50h-70v50h70"/><path d="M600 170v110M575 188l25-18"/></g>`
      + `<path d="M300 450h240l30 60H270z" fill="${p.a}"/><g transform="translate(800 470)">${corn}<path d="M-120 0h260l-34 150h-192z" fill="${p.a}" stroke="${p.bg}" stroke-width="12"/></g></g>`;
  }
  if (m === "film") {
    // The projector's beam and rows of seats.
    const seats = (y: number, n: number, w: number, color: string) => Array.from({ length: n }, (_, i) => `<rect x="${(1000 - n * (w + 24) + 24) / 2 + i * (w + 24)}" y="${y}" width="${w}" height="190" rx="34" fill="${color}"/>`).join("");
    return `<path d="M500 -40 L90 330 H910 Z" fill="${p.b}"/><rect x="120" y="60" width="760" height="320" rx="14" fill="${p.a}"/>${dot(500, 220, 92, p.bg)}<path d="M470 165l92 55-92 55z" fill="${p.c}"/>${seats(450, 7, 112, p.b)}${seats(560, 6, 142, p.c)}`;
  }
  if (m === "hills") {
    return `${dot(480, 230, 130, p.c)}<path d="M0 560 250 250l190 230 150-160 410 420v260H0z" fill="${p.b}"/><path d="M0 700c220-150 420-90 560-20s290 60 440-50v370H0z" fill="${p.a}"/>`
      + `<path d="M520 1000c-60-120 90-150 40-240-30-60-10-80 20-100" fill="none" stroke="${p.bg}" stroke-width="26" stroke-linecap="round"/>`;
  }
  const rays = Array.from({ length: 18 }, (_, i) => `<path d="M620 340 L560 -520 L680 -520 Z" fill="${i % 2 ? p.b : p.a}" transform="rotate(${i * 20} 620 340)"/>`).join("");
  return `<g transform="translate(-60 30) scale(.9)">${rays}${dot(620, 340, 250, p.bg)}${dot(620, 340, 200, p.c)}</g>`;
}

/** The poster's artwork as an image address, 1000 by 1000 with the picture in the top two thirds. */
export function posterArt(look: PosterLook, motif: Motif): string {
  const p = paletteOf(look);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="${p.bg}"/>${drawing(motif, p)}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** What the round sticker says: "SAT" over "JAN 5", then the time when it's short enough to fit. */
export function stickerLines(planDate?: string, timeText = ""): { top: string; mid: string; small?: string } {
  const t = timeText.trim();
  const small = t && t.length <= 9 ? t : undefined;
  if (!planDate) return { top: "DAY", mid: "TBD", small };
  const f = (o: Intl.DateTimeFormatOptions) => new Date(`${planDate}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" }).toUpperCase();
  return { top: f({ weekday: "short" }), mid: f({ month: "short", day: "numeric" }), small };
}

/** A start time from what the host typed ("7 pm", "7:30pm", "around 19:00"), as HH:MM. Unclear times give nothing. */
export function startTime(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2})(?::([0-5]\d))?\s*(a\.?m|p\.?m)\b/i);
  if (m) {
    const h = Number(m[1]);
    if (h < 1 || h > 12) return undefined;
    return `${String((h % 12) + (/^p/i.test(m[3]) ? 12 : 0)).padStart(2, "0")}:${m[2] ?? "00"}`;
  }
  const h24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  // "7:30" alone could be morning or evening, so only times that can't be misread count.
  return h24 && (Number(h24[1]) >= 13 || h24[1].startsWith("0")) ? `${h24[1].padStart(2, "0")}:${h24[2]}` : undefined;
}

export interface CalendarPlan { id: string; title: string; planDate: string; timeText: string; place?: string; url: string; note?: string }

/** A calendar file for the plan: two hours from the start time when we can read it, otherwise all day. */
export function planIcs(p: CalendarPlan, stamp = new Date()): string {
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n|\r/g, "\\n");
  const day = p.planDate.replace(/-/g, "");
  const next = (n: number) => new Date(Date.parse(`${p.planDate}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const t = startTime(p.timeText);
  let when = [`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next(1)}`];
  if (t) {
    const h = Number(t.slice(0, 2)), m = t.slice(3);
    // No time zone, which calendars read as local time: right for a plan in the same city.
    when = [`DTSTART:${day}T${t.replace(":", "")}00`, `DTEND:${h + 2 >= 24 ? next(1) : day}T${String((h + 2) % 24).padStart(2, "0")}${m}00`];
  }
  const desc = [p.timeText && `Time: ${p.timeText}`, p.note, `Invite: ${p.url}`].filter(Boolean).join("\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//Plans//EN", "BEGIN:VEVENT", `UID:${p.id}@lively`, `DTSTAMP:${stamp.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    ...when, `SUMMARY:${esc(p.title)}`, p.place ? `LOCATION:${esc(p.place)}` : "", `DESCRIPTION:${esc(desc)}`, `URL:${p.url}`, "END:VEVENT", "END:VCALENDAR"].filter(Boolean);
  // Calendar files wrap long lines, counted in bytes.
  return lines.map((l) => { let out = "", n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += c; n += b; } return out; }).join("\r\n") + "\r\n";
}
