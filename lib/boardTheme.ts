// How a Life Board looks. Shared by the server (to clean what's saved) and the browser (to draw it).
import { LABEL_MAX } from "./shortName";
// Everything here is private to the board's owner.

export const BOARD_THEMES = {
  lively: { label: "Lively", bg: "#fbf5e5", ink: "#164a3a", sub: "#5b6b60", accent: "#c5dc58", card: "#ffffff", dark: false },
  paper: { label: "Paper", bg: "#ffffff", ink: "#111111", sub: "#717171", accent: "#164a3a", card: "#ffffff", dark: false },
  sage: { label: "Sage", bg: "#e7eedf", ink: "#1f3b2f", sub: "#5a6c5f", accent: "#164a3a", card: "#ffffff", dark: false },
  cork: { label: "Cork", bg: "#c89f74", ink: "#2b1d10", sub: "#3a2817", accent: "#164a3a", card: "#fffdf7", dark: false },
  forest: { label: "Forest", bg: "#164a3a", ink: "#ffffff", sub: "#b9cbbf", accent: "#c5dc58", card: "#1e5a48", dark: true },
  night: { label: "Night", bg: "#121212", ink: "#ffffff", sub: "#a3a3a3", accent: "#c5dc58", card: "#1e1e1e", dark: true },
  studio: { label: "Studio", bg: "#2b2724", ink: "#efe9e1", sub: "#bdb3a6", accent: "#c5dc58", card: "#3a3430", dark: true },
  linen: { label: "Linen", bg: "#f3ede2", ink: "#3a332b", sub: "#6f6457", accent: "#164a3a", card: "#ffffff", dark: false },
  noir: { label: "Noir", bg: "#0f0f0f", ink: "#ffffff", sub: "#b5b5b5", accent: "#c5dc58", card: "#1b1b1b", dark: true },
  afterdark: { label: "After dark", bg: "#0d1412", ink: "#ffffff", sub: "#9fb0a8", accent: "#c5dc58", card: "#16211d", dark: true },
  blush: { label: "Blush", bg: "#f7dfdc", ink: "#5a1f2b", sub: "#8a545d", accent: "#c2334d", card: "#fffaf8", dark: false },
  lilac: { label: "Lilac", bg: "#e6dff5", ink: "#33235c", sub: "#66598a", accent: "#6a45c4", card: "#fdfcff", dark: false },
  sky: { label: "Sky", bg: "#d8e9f7", ink: "#12355b", sub: "#476787", accent: "#e2532f", card: "#ffffff", dark: false },
  butter: { label: "Butter", bg: "#fbeeb4", ink: "#3b2a12", sub: "#75602f", accent: "#d1442b", card: "#fffdf4", dark: false },
  peach: { label: "Peach", bg: "#fbd3b5", ink: "#4a1d2c", sub: "#825058", accent: "#1f6f78", card: "#fffaf5", dark: false },
  mint: { label: "Mint", bg: "#cdeedd", ink: "#103d3a", sub: "#426c66", accent: "#e4573d", card: "#ffffff", dark: false },
  bubblegum: { label: "Bubblegum", bg: "#ff9ec4", ink: "#4c0b2b", sub: "#7a2b50", accent: "#ffe14d", card: "#fff6fa", dark: false },
  citrus: { label: "Citrus", bg: "#ff8a3d", ink: "#2a1206", sub: "#642c0f", accent: "#fff0b8", card: "#fffaf0", dark: false },
  ocean: { label: "Ocean", bg: "#0f3d66", ink: "#eef6ff", sub: "#a9c4de", accent: "#ffb454", card: "#1b4f7e", dark: true },
  cobalt: { label: "Cobalt", bg: "#1f3bd1", ink: "#ffffff", sub: "#d8ddff", accent: "#ffd84a", card: "#3450e0", dark: true },
  berry: { label: "Berry", bg: "#5b1240", ink: "#ffe9f3", sub: "#dca5c2", accent: "#ff8fb8", card: "#741d54", dark: true },
  cherry: { label: "Cherry", bg: "#a3172a", ink: "#fff1e6", sub: "#fadbd2", accent: "#ffd9a0", card: "#b92a3c", dark: true },
  plum: { label: "Plum", bg: "#2c1b47", ink: "#f3ecff", sub: "#b9a8d8", accent: "#f6a7c1", card: "#3b2760", dark: true },
  sunset: { label: "Sunset", bg: "#4a1f3d", ink: "#ffe8d2", sub: "#d9a9a4", accent: "#ff8552", card: "#5f2b4e", dark: true },
  rosewater: { label: "Rosewater", bg: "#f6e1dd", ink: "#34452f", sub: "#5a6852", accent: "#4f6b45", card: "#fffaf8", dark: false },
  lavender: { label: "Lavender", bg: "#ddd3f3", ink: "#2f2352", sub: "#5b4d80", accent: "#b03a7a", card: "#fdfbff", dark: false },
  powder: { label: "Powder", bg: "#dfe9f3", ink: "#3d2b23", sub: "#6b564b", accent: "#7a4a32", card: "#ffffff", dark: false },
  pistachio: { label: "Pistachio", bg: "#e3edc8", ink: "#4a1f33", sub: "#74485a", accent: "#b8416f", card: "#fffef8", dark: false },
  seashell: { label: "Seashell", bg: "#fdeae0", ink: "#17404a", sub: "#47686f", accent: "#e2725b", card: "#ffffff", dark: false },
  cloud: { label: "Cloud", bg: "#e8ecf1", ink: "#1f2a37", sub: "#556070", accent: "#3657d6", card: "#ffffff", dark: false },
  matcha: { label: "Matcha", bg: "#eef0dc", ink: "#2e3b1c", sub: "#5a6645", accent: "#5f7730", card: "#ffffff", dark: false },
  apricot: { label: "Apricot", bg: "#fde0b8", ink: "#3b2353", sub: "#6a5170", accent: "#6a3fa0", card: "#fffaf2", dark: false },
  lemonade: { label: "Lemonade", bg: "#fff3b0", ink: "#7d1843", sub: "#8a3f5d", accent: "#c4276a", card: "#fffdf2", dark: false },
  seafoam: { label: "Seafoam", bg: "#d0efea", ink: "#1d2f5e", sub: "#48597f", accent: "#ff7f6b", card: "#ffffff", dark: false },
  flamingo: { label: "Flamingo", bg: "#ff8fa0", ink: "#3d0a1c", sub: "#651c32", accent: "#1e6b5c", card: "#fff5f6", dark: false },
  limeade: { label: "Limeade", bg: "#c9f04d", ink: "#1b1f4a", sub: "#3f4560", accent: "#4b2fe0", card: "#fbffe9", dark: false },
  sunflower: { label: "Sunflower", bg: "#ffc928", ink: "#2a1a5e", sub: "#55406a", accent: "#2a2fbf", card: "#fffaea", dark: false },
  mango: { label: "Mango", bg: "#ffab3d", ink: "#4a0a2e", sub: "#6b2440", accent: "#c2185b", card: "#fff8ec", dark: false },
  tangerine: { label: "Tangerine", bg: "#ff7033", ink: "#1d0d3d", sub: "#3d1c33", accent: "#ffd9ec", card: "#fff6f0", dark: false },
  popsicle: { label: "Popsicle", bg: "#8fd8ff", ink: "#5a0f3a", sub: "#6e2d50", accent: "#e01f58", card: "#f7fcff", dark: false },
  grape: { label: "Grape", bg: "#6b2fd6", ink: "#ffffff", sub: "#e6d9ff", accent: "#c8f550", card: "#5a22bd", dark: true },
  emerald: { label: "Emerald", bg: "#00704f", ink: "#fff3ee", sub: "#d6ebe0", accent: "#ff9fb8", card: "#005f43", dark: true },
  hotpink: { label: "Hot pink", bg: "#cf1257", ink: "#ffffff", sub: "#ffe3ed", accent: "#ffd23f", card: "#b30d49", dark: true },
  lagoon: { label: "Lagoon", bg: "#007380", ink: "#ffffff", sub: "#d9f2f2", accent: "#ffcf5c", card: "#006270", dark: true },
  varsity: { label: "Varsity", bg: "#173b8f", ink: "#fff8e7", sub: "#c9d6f5", accent: "#ff6a4d", card: "#2349a3", dark: true },
  terracotta: { label: "Terracotta", bg: "#a64831", ink: "#fff6ec", sub: "#fbe6d8", accent: "#f3d08b", card: "#933d28", dark: true },
  olive: { label: "Olive", bg: "#5c6433", ink: "#fdf7e3", sub: "#e8e6cb", accent: "#f0b94a", card: "#4f572b", dark: true },
  desert: { label: "Desert", bg: "#efd9bd", ink: "#4b2415", sub: "#734533", accent: "#b4472a", card: "#fffaf3", dark: false },
  clay: { label: "Clay", bg: "#e3bfa8", ink: "#2c2a4a", sub: "#4b4059", accent: "#2f4a7a", card: "#fff9f5", dark: false },
  moss: { label: "Moss", bg: "#a9b388", ink: "#232a12", sub: "#353d20", accent: "#7a2e1d", card: "#fdfcf3", dark: false },
  wheat: { label: "Wheat", bg: "#ecdfa8", ink: "#2c3a2a", sub: "#505b3b", accent: "#2f5d50", card: "#fffdf3", dark: false },
  stone: { label: "Stone", bg: "#d9d5cc", ink: "#2b2a28", sub: "#56524b", accent: "#a8492e", card: "#fdfcfa", dark: false },
  coffee: { label: "Coffee", bg: "#4a3226", ink: "#f8ebdc", sub: "#d9c0aa", accent: "#e7a66b", card: "#5b4032", dark: true },
  midnight: { label: "Midnight", bg: "#0e1630", ink: "#eaf0ff", sub: "#a5b3d9", accent: "#7fd6ff", card: "#18234a", dark: true },
  neon: { label: "Neon", bg: "#0a0a14", ink: "#f5f5ff", sub: "#aaaac8", accent: "#39ff9c", card: "#181828", dark: true },
  ember: { label: "Ember", bg: "#1c1210", ink: "#ffece0", sub: "#cfae9f", accent: "#ff7a3c", card: "#2b1c18", dark: true },
  aurora: { label: "Aurora", bg: "#0b2a33", ink: "#e8fff8", sub: "#a3cbc6", accent: "#7dffb8", card: "#133b46", dark: true },
  wine: { label: "Wine", bg: "#3a0d1a", ink: "#ffeee3", sub: "#d8aeae", accent: "#e9b872", card: "#4d1625", dark: true },
  jungle: { label: "Jungle", bg: "#0f2e1e", ink: "#f3ffe9", sub: "#a9c7ae", accent: "#ff9b6a", card: "#1a3f2b", dark: true },
  graphite: { label: "Graphite", bg: "#23272e", ink: "#f2f5f9", sub: "#aeb6c2", accent: "#ffd02f", card: "#2f343d", dark: true },
} as const;
export type BoardThemeId = keyof typeof BOARD_THEMES;

/** Every combination, sorted by feel. Each one sits in exactly one group. */
export const THEME_MOODS = {
  soft: { label: "Soft", themes: ["lively", "paper", "linen", "sage", "blush", "lilac", "sky", "butter", "peach", "mint", "rosewater", "lavender", "powder", "pistachio", "seashell", "cloud", "matcha", "apricot", "lemonade", "seafoam"] },
  bright: { label: "Bright", themes: ["bubblegum", "citrus", "cobalt", "cherry", "flamingo", "limeade", "sunflower", "mango", "tangerine", "popsicle", "grape", "emerald", "hotpink", "lagoon", "varsity"] },
  earthy: { label: "Earthy", themes: ["cork", "studio", "forest", "terracotta", "olive", "desert", "clay", "moss", "wheat", "stone", "coffee"] },
  dark: { label: "Dark", themes: ["night", "noir", "afterdark", "ocean", "berry", "plum", "sunset", "midnight", "neon", "ember", "aurora", "wine", "jungle", "graphite"] },
} as const satisfies Record<string, { label: string; themes: readonly BoardThemeId[] }>;
export type ThemeMood = keyof typeof THEME_MOODS;
export const THEMES_BY_MOOD: BoardThemeId[] = Object.values(THEME_MOODS).flatMap((m) => [...m.themes]);

/** Three more colours that belong with a combination, for the shapes behind photos. The first 24 share a set, so boards made with them stay as they were. */
const POPS: Partial<Record<BoardThemeId, readonly [string, string, string]>> = {
  rosewater: ["#e3a79c", "#b9c9a4", "#f3cf9b"],
  lavender: ["#f7d98a", "#b49be6", "#8a6fd1"],
  powder: ["#a9c3dc", "#d9b79c", "#f3e3d0"],
  pistachio: ["#f3b3c8", "#a9c47f", "#fbe9a9"],
  seashell: ["#9fd0cf", "#f7b79b", "#f4dfa8"],
  cloud: ["#b9c8f5", "#c3ccd8", "#ffcf8a"],
  matcha: ["#c5d29a", "#e8c7b0", "#8fae6a"],
  apricot: ["#f79e6b", "#c3a5e6", "#ffd166"],
  lemonade: ["#ffd23f", "#ff9db8", "#bfe3a8"],
  seafoam: ["#8fd3ca", "#f9c5b4", "#9db4ea"],
  flamingo: ["#ffe08a", "#8fd6c0", "#ffc9d0"],
  limeade: ["#ff8ad0", "#fff3a6", "#8fa8ff"],
  sunflower: ["#ff7a45", "#7ec8f2", "#fff0c2"],
  mango: ["#ffe17a", "#ff7f8e", "#7ccfae"],
  tangerine: ["#ffb3dd", "#5b2bd6", "#ffd95a"],
  popsicle: ["#ff9ecb", "#ffe45c", "#4ab0f5"],
  grape: ["#ff8fd0", "#ffb84d", "#a98af5"],
  emerald: ["#ffd98a", "#5fc79f", "#f26b7d"],
  hotpink: ["#ff9a5c", "#ffb8d6", "#7a1fd0"],
  lagoon: ["#ff8a70", "#7fdcd4", "#ffe9c2"],
  varsity: ["#ffd166", "#8fb3ff", "#fff8e7"],
  terracotta: ["#e8a27f", "#8fa88a", "#f7e2c4"],
  olive: ["#d98b5f", "#c9cf95", "#f4e6c0"],
  desert: ["#e09a6a", "#8fb0a5", "#f5c77a"],
  clay: ["#b9735a", "#f3e0cf", "#7f95b8"],
  moss: ["#d9a066", "#e9e4c4", "#6d7d4a"],
  wheat: ["#d99a3d", "#b6c48c", "#c96a45"],
  stone: ["#b8b09f", "#8fa3a6", "#e3b58f"],
  coffee: ["#c98d63", "#a9b89a", "#f3dcc0"],
  midnight: ["#8a7bff", "#ff9ec7", "#ffd98a"],
  neon: ["#ff3fa4", "#3fc8ff", "#fff04d"],
  ember: ["#ffc15c", "#c93b3b", "#f3b79c"],
  aurora: ["#b48cff", "#4fd0d8", "#ffb3d9"],
  wine: ["#d65a6e", "#f2cdb8", "#8f9e7a"],
  jungle: ["#f5d35e", "#6fc088", "#ff8fb1"],
  graphite: ["#7fa8ff", "#ff8f6b", "#dfe5ee"],
};
/** The newer combinations also colour the saves that have no photo. On the first 24 those stay green, as they were. */
export const isNewTheme = (id: BoardThemeId) => !!POPS[id];
export const popsOf = (id: BoardThemeId) => POPS[id] ?? (["#f1b5a0", "#9ec5e8", "#f4d35e"] as const);

export const BOARD_LAYOUTS = {
  collage: { label: "Mood board", hint: "Big and small photos, edge to edge" },
  pinned: { label: "Pinned", hint: "Printed photos pinned to a wall" },
  grid: { label: "Grid", hint: "Even squares, tidy and calm" },
  columns: { label: "Columns", hint: "Photos at their own heights, side by side" },
  checker: { label: "Checkerboard", hint: "Photos and blocks of colour, taking turns" },
  bubbles: { label: "Bubbles", hint: "Round photos, big and small" },
  arches: { label: "Arches", hint: "A wall of arched windows" },
  banners: { label: "Banners", hint: "Wide photos stacked up, with big names" },
  film: { label: "Film strip", hint: "Frames on rolls of film" },
  free: { label: "Your own", hint: "Move, size, turn and layer anything, anywhere" },
  reels: { label: "Reels", hint: "Just your saved reels and posts, tall and full screen" },
  vision: { label: "Vision board", hint: "Packed photos with your words cut in, like a real vision board" },
  scrapbook: { label: "Scrapbook", hint: "Taped photos, captions and notes" },
  cover: { label: "Magazine", hint: "A cover story, with your sections inside" },
  layered: { label: "Layered collage", hint: "Photos piled on top of each other, taped, tilted and cut into shapes" },
  shapes: { label: "Shapes", hint: "Circles, arches, bursts and pills with bold colour behind" },
  torn: { label: "Torn paper", hint: "Ripped edges, tape and cut-out letters" },
} as const;

/** Layouts made of tiles in rows and columns: these can be fine-tuned. */
export const TILE_LAYOUTS = ["collage", "pinned", "grid", "columns", "checker", "bubbles", "arches", "banners", "film"] as const;
export type TileLayoutId = (typeof TILE_LAYOUTS)[number];
export const isTileLayout = (l: string): l is TileLayoutId => (TILE_LAYOUTS as readonly string[]).includes(l);
/** What a tile looks like in each: its name on the photo (or under it), and whether you can make it bigger. */
export const nameOnPhoto = (l: string) => l === "collage" || l === "bubbles" || l === "banners" || l === "film";
export const sizesCount = (l: string) => l === "collage" || l === "pinned" || l === "columns" || l === "bubbles";
/** How many squares of room a tile takes, for working out how wide a board is. Its owner's board and its visitors' must count the same. */
export const tileSquares = (layout: string, size: TileSize) => (layout === "checker" ? 2 : layout === "arches" || layout === "film" ? 1.2 : { s: 1, t: 2, w: 2, l: 4 }[size]);

/** Fine-tuning a tile layout. Whatever isn't set stays the way the layout comes. */
export const FINE = {
  gap: { label: "Space between", options: { none: "Touching", close: "Close", roomy: "Roomy", airy: "Airy" } },
  corner: { label: "Corners", options: { square: "Square", soft: "Soft", round: "Round" } },
  frame: { label: "Frame", options: { line: "Thin line", white: "White border", colour: "Colour border", double: "Double line", shadow: "Shadow" } },
  names: { label: "Names", options: { off: "Hide names" } },
} as const;
export type FinePart = keyof typeof FINE;
export type Fine = { [K in FinePart]?: keyof (typeof FINE)[K]["options"] };
const FINE_PARTS = Object.keys(FINE) as FinePart[];
/** Bubbles, arches and film have their own shape, so corners don't apply. Pinned prints have their own frame. */
export const finePartsFor = (l: string): FinePart[] => (!isTileLayout(l) ? [] : FINE_PARTS.filter((p) => !(p === "corner" && ["bubbles", "arches", "film", "pinned"].includes(l)) && !(p === "frame" && ["film", "pinned"].includes(l))));
export function cleanFine(v: unknown): Fine | null {
  const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = Object.fromEntries(FINE_PARTS.filter((p) => typeof x[p] === "string" && Object.prototype.hasOwnProperty.call(FINE[p].options, x[p] as string)).map((p) => [p, x[p]]));
  return Object.keys(out).length ? (out as Fine) : null;
}

/** The collage layouts that place photos in shapes and let them overlap. */
export const COLLAGE_LAYOUTS = ["layered", "shapes", "torn"] as const;
export const isCollageLayout = (l: string): l is (typeof COLLAGE_LAYOUTS)[number] => (COLLAGE_LAYOUTS as readonly string[]).includes(l);

/** The shape a photo is cut into on a collage layout. */
export const BOARD_SHAPES = {
  rect: "Square edge",
  round: "Rounded",
  circle: "Circle",
  arch: "Arch",
  pill: "Pill",
  blob: "Pebble",
  burst: "Burst",
  torn: "Torn",
  polaroid: "Polaroid",
  stamp: "Stamp",
  star: "Star",
  heart: "Heart",
} as const;
export type ShapeId = keyof typeof BOARD_SHAPES;

/** How much the collage pieces pile up. */
export const OVERLAP_LEVELS = { 0: "Tidy", 1: "Layered", 2: "Wild" } as const;
export type OverlapLevel = 0 | 1 | 2;
export type BoardLayoutId = keyof typeof BOARD_LAYOUTS;

/** One-tap looks: a theme, layout and font that belong together. You can still change any part. */
export const BOARD_LOOKS = {
  vision: { label: "Vision collage", hint: "Dense, muted photos and your words", theme: "studio", layout: "vision", font: "serif" },
  scrapbook: { label: "Scrapbook", hint: "Polaroids, tape and handwriting", theme: "linen", layout: "scrapbook", font: "serif" },
  cover: { label: "Magazine cover", hint: "Your year as a cover story", theme: "noir", layout: "cover", font: "serif" },
  afterdark: { label: "After dark", hint: "Dark, bold and glowing", theme: "afterdark", layout: "collage", font: "clean" },
  cutpaste: { label: "Cut and paste", hint: "Piled-up photos, tape and tilts", theme: "linen", layout: "layered", font: "serif" },
  bold: { label: "Bold shapes", hint: "Circles and arches on colour", theme: "lively", layout: "shapes", font: "clean" },
  ripped: { label: "Torn paper", hint: "Ripped photos and cut-out letters", theme: "studio", layout: "torn", font: "serif" },
} as const satisfies Record<string, { label: string; hint: string; theme: BoardThemeId; layout: BoardLayoutId; font: string }>;
export type BoardLookId = keyof typeof BOARD_LOOKS;

/** Your own words or photo, placed on the board like a cut-out (a quote, a label, an "I am" statement...). */
export const CARD_KINDS = {
  quote: { label: "Quote card" },
  label: { label: "Label" },
  big: { label: "Big word" },
  hand: { label: "Handwritten" },
  statement: { label: "I am statement" },
  sticky: { label: "Sticky note" },
  photo: { label: "Your photo" },
  shape: { label: "Shape" },
  heading: { label: "Heading" },
  divider: { label: "Divider" },
} as const;
export type CardKind = keyof typeof CARD_KINDS;
/** A heading or a divider takes a whole row on a tile layout. The first colour in the list means the board's own text colour. */
export const isRowCard = (k: CardKind) => k === "heading" || k === "divider";
export const DIVIDER_LINES = { line: "Line", dots: "Dots", dash: "Dashes", double: "Double", wave: "Wave", stars: "Stars" } as const;
export type DividerLine = keyof typeof DIVIDER_LINES;
export const CARD_COLORS = ["#efe9e1", "#2b2724", "#164a3a", "#c5dc58", "#ffffff", "#d9c7b8", "#fff7c2", "#f1b5a0", "#9ec5e8", "#f4d35e", "#e86a4a", "#b9a6e0"] as const;
export interface BoardCard {
  id: string;
  kind: CardKind;
  text: string;
  color: string;
  photo: string | null;
  /** The section it sits in, or null for the whole board. */
  section: string | null;
  /** For a shape you add yourself: which shape. */
  shape?: ShapeId;
  /** For a divider: how the line is drawn. */
  line?: DividerLine;
}
/** A board has no size limit to run into. These only stop a broken or hostile page from filling the database. */
export const MAX_CARDS = 2000;
const MAX_KEYS = 20_000;
const MAX_SECTIONS = 300;
/** How far a piece can be from where the board starts, in percent of its width: 2,000,000 pixels each way. */
export const FAR = 200_000;

/** s = small square, t = tall, w = wide, l = large. */
export const TILE_SIZES = ["s", "t", "w", "l"] as const;
export type TileSize = (typeof TILE_SIZES)[number];
export const TILE_SIZE_LABELS: Record<TileSize, string> = { s: "Small", t: "Tall", w: "Wide", l: "Large" };

export const BOARD_FONTS = {
  clean: { label: "Clean", family: "inherit" },
  serif: { label: "Editorial", family: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif' },
  rounded: { label: "Rounded", family: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Varela Round", system-ui, sans-serif' },
  mono: { label: "Typewriter", family: 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace' },
  poster: { label: "Poster", family: '"Anybody Poster", Impact, sans-serif' },
  elegant: { label: "Elegant", family: '"Playfair Display", Didot, "Bodoni MT", Georgia, serif' },
  tall: { label: "Tall", family: '"Bebas Neue", "Avenir Next Condensed", Impact, sans-serif' },
  hand: { label: "Handwritten", family: '"Caveat", "Bradley Hand", "Segoe Print", cursive' },
} as const;
export type BoardFontId = keyof typeof BOARD_FONTS;

/** Where a tile sits on the freeform board. x, y and w are percentages of the board's width; r is degrees. */
export interface FreePos {
  x: number; y: number; w: number; r: number; z: number;
  /** Height, in percent of the board's width. Missing on boards arranged before pieces had their own shape. */
  h?: number;
  /** Its shape, a strip of tape (1), and a colour showing behind it. */
  s?: ShapeId; t?: 1; b?: string;
}

/** A section of your board (Career, Food, Travel, Gym...). Items belong to it by their theme key. */
export interface BoardSection {
  key: string;
  name: string;
  /** Its own look. Null follows the whole board. */
  theme: BoardThemeId | null;
  layout: BoardLayoutId | null;
  cover: string | null;
  /** The section this one sits inside (a subsection), or null at the top. */
  parent?: string | null;
  /** More of its own look. Null follows the section above it, then the board. */
  font?: BoardFontId | null;
  bgColor?: string | null;
  inkColor?: string | null;
  accentColor?: string | null;
  paperColor?: string | null;
  overlap?: OverlapLevel | null;
  fine?: Fine | null;
}
/** Sections can sit inside sections, up to this many levels deep. */
export const MAX_SECTION_DEPTH = 3;

/** Ready-made sections. The key matches what Lively already files saves under, so they fill themselves. */
export const SECTION_PRESETS: { key: string; name: string; hub: string }[] = [
  { key: "career", name: "Career", hub: "/careers" },
  { key: "food", name: "Food", hub: "/food" },
  { key: "travel", name: "Travel", hub: "/travel" },
  { key: "movement", name: "Gym and fitness", hub: "/gym" },
  { key: "side hustles", name: "Side hustles", hub: "/hustles" },
  { key: "style", name: "Style", hub: "/style" },
  { key: "nightlife", name: "Nights out", hub: "/events" },
  { key: "watch parties", name: "Watch parties", hub: "/watch" },
  { key: "music", name: "Music", hub: "/music" },
  { key: "creative", name: "Creative", hub: "/discover" },
  { key: "learning", name: "Learning", hub: "/discover" },
];
/** The built-in section of everything you saved from Reels and posts. */
export const REELS_KEY = "__reels";

/** A section key from a name: lower case, letters, numbers and spaces, up to 40 characters (what a board item's theme holds). */
export function sectionKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9 &-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
}

export interface BoardStyle {
  title: string;
  tagline: string;
  theme: BoardThemeId;
  layout: BoardLayoutId;
  coverId: string | null;
  order: string[];
  sizes: Record<string, TileSize>;
  photos: Record<string, string>;
  font: BoardFontId;
  /** Your own background: a colour (#rrggbb) and/or a photo. Null uses the theme. */
  bgColor: string | null;
  bgPhoto: string | null;
  /** Your own colours for text, accents and paper. Null uses the theme. */
  inkColor: string | null;
  accentColor: string | null;
  paperColor: string | null;
  free: Record<string, FreePos>;
  sections: BoardSection[];
  /** Your own words and photos on the board. */
  cards: BoardCard[];
  /** The shape you picked for an item on the collage layouts. Missing follows the layout. */
  shapes: Record<string, ShapeId>;
  /** The name you gave a tile on this board. Missing shortens its title (lib/shortName). The save keeps its own title. */
  labels: Record<string, string>;
  /** How much the collage layouts pile up. */
  overlap: OverlapLevel;
  /** Space, corners, frames and names on a tile layout. */
  fine?: Fine | null;
  /** true: the main board also shows every save that's inside a section, not just the section's photo. */
  showAll: boolean;
  /** Kinds of saves whose section was deleted on this board: they sit loose on it instead of making a section again. */
  flat: string[];
  /** What you took off the board without deleting it: plan pieces, photos, saves, sections. Only ids (or "section.id"). */
  off: string[];
  /** A shared album: a board only for photos, seen only by the people invited to it. Set when it's made, never changed. */
  album?: true;
  /** Your Life Board only: others see it the way you designed it, with your words. Without this they get a simple grid. */
  look?: true;
  /** Others also see the goals, flow charts and checklists on it. Both are only set from "Who can see it". */
  plans?: true;
  /** Others also see the owner's own photos on it (lib/boardPhotos.ts), which are private otherwise. Set the same way. */
  pics?: true;
}

/** The line under a board's name until you write your own. */
export const USUAL_TAGLINE = "Everything I want to try, plan and remember.";

/** Taken off the board, or off the section it sits in ("section.id"). Others never see these. */
export const isOff = (off: string[], id: string) => off.some((x) => x === id || x.endsWith(`.${id}`));

export const DEFAULT_STYLE: BoardStyle = { title: "", tagline: "", theme: "lively", layout: "collage", coverId: null, order: [], sizes: {}, photos: {}, font: "clean", bgColor: null, bgPhoto: null, inkColor: null, accentColor: null, paperColor: null, free: {}, sections: [], cards: [], shapes: {}, labels: {}, overlap: 1, showAll: false, flat: [], off: [] };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Freeform positions are per view: an item id, or "section.itemId" for a section's own arrangement. */
const FREE_KEY = /^([A-Za-z0-9_-]{1,64}\.)?[A-Za-z0-9_-]{1,64}$/;
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A cover photo can be a web photo (https) or your own upload served by this app. */
export function cleanPhotoUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 600) return null;
  const s = v.trim();
  if (/^\/api\/media\/u\/[A-Za-z0-9_]+\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Turns anything a browser sends into a safe, bounded style. Unknown keys and bad values are dropped. */
export function cleanStyle(input: unknown, base: BoardStyle = DEFAULT_STYLE): BoardStyle {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(i, k);
  const out: BoardStyle = { ...DEFAULT_STYLE, ...base, order: [...base.order], sizes: { ...base.sizes }, photos: { ...base.photos }, free: { ...(base.free ?? {}) }, sections: [...(base.sections ?? [])], cards: [...(base.cards ?? [])], shapes: { ...(base.shapes ?? {}) }, labels: { ...(base.labels ?? {}) }, overlap: base.overlap ?? 1, flat: [...(base.flat ?? [])], off: [...(base.off ?? [])] };
  if (has("shapes") && i.shapes && typeof i.shapes === "object") {
    out.shapes = {};
    for (const [k, v] of Object.entries(i.shapes as Record<string, unknown>).slice(0, MAX_KEYS)) if (ID.test(k) && typeof v === "string" && v in BOARD_SHAPES) out.shapes[k] = v as ShapeId;
  }
  if (has("labels") && i.labels && typeof i.labels === "object") {
    out.labels = {};
    for (const [k, v] of Object.entries(i.labels as Record<string, unknown>).slice(0, MAX_KEYS)) if (ID.test(k) && str(v, LABEL_MAX)) out.labels[k] = str(v, LABEL_MAX);
  }
  if (has("overlap") && (i.overlap === 0 || i.overlap === 1 || i.overlap === 2)) out.overlap = i.overlap;
  if (has("fine")) { const f = cleanFine(i.fine); if (f) out.fine = f; else delete out.fine; }
  if (has("flat") && Array.isArray(i.flat)) out.flat = [...new Set(i.flat.filter((x): x is string => typeof x === "string").map(sectionKey).filter(Boolean))].slice(0, 100);
  if (has("off") && Array.isArray(i.off)) out.off = [...new Set(i.off.filter((x): x is string => typeof x === "string" && FREE_KEY.test(x)))].slice(0, MAX_KEYS);
  if (i.album === true) out.album = true;
  if (i.look === true) out.look = true;
  if (i.plans === true) out.plans = true;
  if (i.pics === true) out.pics = true;
  if (has("showAll")) out.showAll = i.showAll === true;
  if (has("title")) out.title = str(i.title, 60);
  if (has("tagline")) out.tagline = str(i.tagline, 140);
  if (has("theme") && typeof i.theme === "string" && i.theme in BOARD_THEMES) out.theme = i.theme as BoardThemeId;
  if (has("layout") && typeof i.layout === "string" && i.layout in BOARD_LAYOUTS) out.layout = i.layout as BoardLayoutId;
  if (has("coverId")) out.coverId = typeof i.coverId === "string" && ID.test(i.coverId) ? i.coverId : null;
  if (has("order") && Array.isArray(i.order)) out.order = [...new Set(i.order.filter((x): x is string => typeof x === "string" && ID.test(x)))].slice(0, MAX_KEYS);
  if (has("sizes") && i.sizes && typeof i.sizes === "object") {
    out.sizes = {};
    for (const [k, v] of Object.entries(i.sizes as Record<string, unknown>).slice(0, MAX_KEYS)) if (ID.test(k) && TILE_SIZES.includes(v as TileSize)) out.sizes[k] = v as TileSize;
  }
  if (has("photos") && i.photos && typeof i.photos === "object") {
    out.photos = {};
    for (const [k, v] of Object.entries(i.photos as Record<string, unknown>).slice(0, MAX_KEYS)) {
      const url = cleanPhotoUrl(v);
      if (ID.test(k) && url) out.photos[k] = url;
    }
  }
  if (has("font") && typeof i.font === "string" && i.font in BOARD_FONTS) out.font = i.font as BoardFontId;
  if (has("bgColor")) out.bgColor = typeof i.bgColor === "string" && /^#[0-9a-f]{6}$/i.test(i.bgColor) ? i.bgColor.toLowerCase() : null;
  for (const k of ["inkColor", "accentColor", "paperColor"] as const) if (has(k)) out[k] = hex(i[k]);
  if (has("bgPhoto")) out.bgPhoto = cleanPhotoUrl(i.bgPhoto);
  if (has("free") && i.free && typeof i.free === "object") {
    out.free = {};
    const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10 : null);
    for (const [k, v] of Object.entries(i.free as Record<string, unknown>).slice(0, MAX_KEYS)) {
      const p = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
      const x = num(p.x, -FAR, FAR), y = num(p.y, -FAR, FAR), w = num(p.w, 4, 100), r = num(p.r, -180, 180), h = num(p.h, 3, 300), z = num(p.z, 0, 100000);
      if (FREE_KEY.test(k) && x !== null && y !== null && w !== null) {
        const shape = typeof p.s === "string" && Object.prototype.hasOwnProperty.call(BOARD_SHAPES, p.s) ? (p.s as ShapeId) : null, back = hex(p.b);
        out.free[k] = { x, y, w, r: r ?? 0, z: z ?? 0, ...(h !== null ? { h } : {}), ...(shape ? { s: shape } : {}), ...(p.t === 1 ? { t: 1 as const } : {}), ...(back ? { b: back } : {}) };
      }
    }
  }
  if (has("sections") && Array.isArray(i.sections)) {
    const seen = new Set<string>();
    out.sections = [];
    for (const raw of i.sections.slice(0, MAX_SECTIONS)) {
      const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const key = typeof x.key === "string" ? sectionKey(x.key) : "";
      if (!key || seen.has(key) || key === REELS_KEY) continue;
      seen.add(key);
      out.sections.push({
        key,
        name: str(x.name, 40) || key,
        theme: typeof x.theme === "string" && x.theme in BOARD_THEMES ? (x.theme as BoardThemeId) : null,
        layout: typeof x.layout === "string" && x.layout in BOARD_LAYOUTS ? (x.layout as BoardLayoutId) : null,
        cover: cleanPhotoUrl(x.cover),
        parent: typeof x.parent === "string" && x.parent ? sectionKey(x.parent) || null : null,
        font: typeof x.font === "string" && x.font in BOARD_FONTS ? (x.font as BoardFontId) : null,
        bgColor: typeof x.bgColor === "string" && /^#[0-9a-f]{6}$/i.test(x.bgColor) ? x.bgColor.toLowerCase() : null,
        ...Object.fromEntries((["inkColor", "accentColor", "paperColor"] as const).filter((k) => hex(x[k])).map((k) => [k, hex(x[k])])),
        overlap: x.overlap === 0 || x.overlap === 1 || x.overlap === 2 ? x.overlap : null,
        ...(cleanFine(x.fine) ? { fine: cleanFine(x.fine) } : {}),
      });
    }
    // A parent must be another section; no loops, and not too deep.
    const keys = new Set(out.sections.map((x) => x.key));
    const byKey = new Map(out.sections.map((x) => [x.key, x]));
    for (const x of out.sections) {
      if (x.parent && (!keys.has(x.parent) || x.parent === x.key)) x.parent = null;
    }
    for (const x of out.sections) {
      const chain = new Set([x.key]);
      let p = x.parent;
      while (p) {
        if (chain.has(p) || chain.size >= MAX_SECTION_DEPTH) { x.parent = null; break; }
        chain.add(p);
        p = byKey.get(p)?.parent ?? null;
      }
    }
  }
  if (has("cards") && Array.isArray(i.cards)) {
    const seen = new Set<string>();
    out.cards = [];
    for (const raw of i.cards.slice(0, MAX_CARDS * 2)) {
      const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const id = typeof x.id === "string" && /^c_[A-Za-z0-9_-]{4,40}$/.test(x.id) ? x.id : "";
      const kind = typeof x.kind === "string" && x.kind in CARD_KINDS ? (x.kind as CardKind) : null;
      if (!id || !kind || seen.has(id)) continue;
      const text = typeof x.text === "string" ? x.text.replace(/[\r\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 160) : "";
      const photo = kind === "photo" ? cleanPhotoUrl(x.photo) : null;
      if (kind === "photo" ? !photo : kind === "shape" || kind === "divider" ? false : !text) continue;
      const shape = kind === "shape" ? (typeof x.shape === "string" && x.shape in BOARD_SHAPES ? (x.shape as ShapeId) : "circle") : undefined;
      seen.add(id);
      const color = typeof x.color === "string" && hex(x.color) ? hex(x.color)! : CARD_COLORS[0];
      const section = typeof x.section === "string" && x.section ? sectionKey(x.section) || null : null;
      out.cards.push({ id, kind, text: kind === "shape" ? text.slice(0, 24) : text, color, photo, section, ...(shape ? { shape } : {}), ...(kind === "divider" ? { line: typeof x.line === "string" && Object.prototype.hasOwnProperty.call(DIVIDER_LINES, x.line) ? (x.line as DividerLine) : ("line" as const) } : {}) });
      if (out.cards.length >= MAX_CARDS) break;
    }
  }
  return out;
}

/** A new card id. */
export function newCardId(): string {
  return `c_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

/** Is a #rrggbb colour dark enough to need light text? */
/** How easy one colour is to read on another, from 1 (invisible) to 21. */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    const [r, g, bl] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
export function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** Board items in the owner's chosen order; anything new goes first, newest first. */
export function arrange<T extends { id: string }>(items: T[], order: string[]): T[] {
  const pos = new Map(order.map((id, n) => [id, n]));
  const known = items.filter((i) => pos.has(i.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  return [...items.filter((i) => !pos.has(i.id)), ...known];
}

/** Saves and your own cards together. Cards you haven't placed yet are spread through the board
 * (not all piled at the top), so words land between photos like a real vision board. */
export function weave<T extends { id: string }>(items: T[], cards: T[], order: string[]): T[] {
  const placed = new Set(order);
  const loose = cards.filter((c) => !placed.has(c.id));
  const out = arrange([...cards.filter((c) => placed.has(c.id)), ...items], order);
  loose.forEach((c, k) => {
    const at = Math.min(out.length, Math.round(((k + 1) * (out.length + loose.length)) / (loose.length + 1)) - 1);
    out.splice(Math.max(0, at), 0, c);
  });
  return out;
}

/** Default rhythm so an untouched board already reads like a mood board. */
const RHYTHM: TileSize[] = ["l", "s", "t", "s", "s", "w", "s", "t", "s", "s", "l", "s", "s", "w"];
export function autoSize(n: number): TileSize {
  return RHYTHM[n % RHYTHM.length];
}

/** The id a section's photo has on the board, so it can be moved, resized and shaped like any other piece. */
export function sectionTileId(key: string): string {
  let h = 5381;
  for (const c of key) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return `s_${key.replace(/[^a-z0-9]+/g, "-").slice(0, 40)}_${h.toString(36)}`;
}
