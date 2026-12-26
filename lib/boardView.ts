// How a board is put together: which saves gather into a section's photo, and the look each section
// ends up with. Pure code, shared by the board itself and by what visitors get to see, so the two match.
import { freeScope } from "./freeBoard";
import { REELS_KEY, isOff, sectionTileId, type BoardSection, type BoardStyle } from "./boardTheme";
import { trackerNow, type Piece } from "./boardPieces";

type Sections = BoardSection[];
/** A section and every section inside it. */
export function familyOf(sections: Sections, key: string): Set<string> {
  const out = new Set([key]);
  const walk = (k: string) => { for (const s of sections) if (s.parent === k && !out.has(s.key)) { out.add(s.key); walk(s.key); } };
  walk(key);
  return out;
}
/** The sections it sits in, from the top, ending with itself. */
export function pathOf(sections: Sections, key: string): string[] {
  const out: string[] = [];
  let p: string | null | undefined = key;
  while (p && out.length < 4) { const k: string = p; out.unshift(k); p = sections.find((x) => x.key === k)?.parent; }
  return out;
}

/** The look inside a section (null: the board itself). Whatever a section doesn't set follows the one above it. */
export function lookIn(style: BoardStyle, key: string | null): BoardStyle {
  if (!key) return style;
  if (key === REELS_KEY) return { ...style, layout: "reels" };
  const scope = freeScope(key);
  // A board you arranged by hand doesn't make its sections hand-arranged too: they start from a collage.
  const calm = style.layout !== "free" ? style.layout : Object.keys(style.free).some((k) => k.startsWith(`${scope}.`)) ? "free" : "layered";
  const own = style.sections.find((x) => x.key === key);
  if (!own) return { ...style, layout: calm };
  // The nearest section (this one, then the ones it sits in) that set each part of the look.
  const chain = pathOf(style.sections, key).reverse().map((k) => style.sections.find((x) => x.key === k)).filter((x): x is BoardSection => !!x);
  const pick = <K extends keyof BoardSection>(k: K) => chain.find((x) => x[k] != null)?.[k];
  const theme = pick("theme"), bg = pick("bgColor");
  return {
    ...style,
    theme: theme ?? style.theme,
    layout: own.layout ?? chain.slice(1).find((x) => x.layout && x.layout !== "free")?.layout ?? calm,
    font: pick("font") ?? style.font,
    overlap: pick("overlap") ?? style.overlap,
    fine: { ...style.fine, ...Object.assign({}, ...chain.map((x) => x.fine ?? {}).reverse()) },
    ...(theme || bg ? { bgColor: bg ?? null, bgPhoto: null, inkColor: null, accentColor: null, paperColor: null } : {}),
    ...Object.fromEntries((["inkColor", "accentColor", "paperColor"] as const).map((k) => [k, pick(k)] as const).filter(([, v]) => v)),
  };
}

/** Where things sit on one board or section, without the section's own prefix. */
export function placesIn(style: BoardStyle, key: string | null): BoardStyle["free"] {
  const scope = key ? `${freeScope(key)}.` : null;
  return Object.fromEntries(Object.entries(style.free).filter(([k]) => (scope ? k.startsWith(scope) : !k.includes("."))).map(([k, v]) => [scope ? k.slice(scope.length) : k, v]));
}

/** Sections taken off the board, with everything inside them. */
export function hiddenSections(style: BoardStyle): Set<string> {
  const out = new Set<string>();
  if (!style.off.length) return out;
  const names = new Set([...style.sections.map((s) => s.key)]);
  for (const k of names) {
    const id = sectionTileId(k);
    if (style.off.some((x) => x === id || x.endsWith(`.${id}`))) for (const x of familyOf(style.sections, k)) out.add(x);
  }
  return out;
}
/** Whether a save filed under this section sits in one that was taken off the board (a section you made, or one that made itself). */
export const inHidden = (style: BoardStyle, theme: string, hidden = hiddenSections(style)) => hidden.has(theme) || style.off.includes(sectionTileId(theme));

/** Whether one of the owner's own photos is still on the board: not taken off it, and not in a section that was. */
export const photoShown = (style: BoardStyle, p: { id: string; section: string }, hidden = hiddenSections(style)) => !isOff(style.off, p.id) && !(p.section && inHidden(style, p.section, hidden));

/** The sections that show as a photo on a board. A part of your life becomes one once you make it one; on a fuller board, kinds of saves gather by themselves. */
export function isFolder(style: BoardStyle, key: string, saves: { theme: string }[], planned = false): boolean {
  if (style.sections.some((x) => x.key === key)) return true;
  if (!key || key === "my ideas" || style.flat.includes(key)) return false;
  return planned || (saves.length > 8 && saves.filter((i) => i.theme === key).length > 1);
}

/** The plan pieces a person can choose to show visitors. Never bookings, links, budgets, records or notes. */
export const SHOWN_PIECES = ["flow", "list", "tracker"] as const;
/** A plan piece with everything taken out that isn't on the front of its tile: no notes, dates, places, people, costs or links. */
export function pieceForVisitors(p: Piece, saves: Set<string>): Piece | null {
  const plain = { id: p.id, boardId: null, section: p.section, position: p.position, shared: false, mine: false, updatedAt: "" };
  if (p.kind === "flow") {
    return { ...plain, kind: "flow", data: {
      goal: p.data.goal, why: "", targetDate: null, href: null, saves: p.data.saves.filter((x) => saves.has(x)),
      nodes: p.data.nodes.map((n) => ({
        id: n.id, parent: n.parent, title: n.title, note: "", done: n.done, due: null, link: null, tasks: [],
        ...(n.kind ? { kind: n.kind } : {}), ...(n.state === "skipped" ? { state: n.state } : {}), ...(n.branch ? { branch: n.branch } : {}), ...(n.color ? { color: n.color } : {}), ...(n.needs ? { needs: n.needs } : {}),
      })),
    } };
  }
  if (p.kind === "list") return { ...plain, kind: "list", data: { title: p.data.title, items: p.data.items.map((x) => ({ id: x.id, text: x.text, done: x.done })) } };
  if (p.kind === "tracker") {
    const t = p.data;
    return { ...plain, kind: "tracker", data: { title: t.title, unit: t.unit, start: t.start, goal: t.goal, ...(t.goalTo !== undefined ? { goalTo: t.goalTo } : {}), log: t.log.length ? [{ at: "", value: trackerNow(t).now }] : [] } };
  }
  return null;
}
