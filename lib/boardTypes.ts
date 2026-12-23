// Kinds of boards you can start from: each comes with sections, a look and a few pieces already on
// it, so a new board isn't empty. Everything can be renamed, moved or deleted afterwards.
// Pure code, shared by the server and the browser.
import type { BoardFontId, BoardLayoutId, BoardSection, BoardStyle, BoardThemeId } from "./boardTheme";
import { cleanPiece, newPieceRow, PACKING, TRIP_BUDGET, type PieceKind } from "./boardPieces";
import { FLOW_TEMPLATES } from "./flow";
import { SECTION_PHOTOS, unsplash } from "./photos";
import { BLANK_RECORDS, readRecord } from "./records";

const pic = (id: string) => unsplash(id, 900, 1);
const PICS = {
  heart: pic("1516589178581-6cd7833ae3b2"), friends: pic("1529156069898-49953e39b3ac"), hike: pic("1539635278303-d4002c07eae3"),
  lift: pic("1517836357463-d25dfeac3438"), gym: pic("1534438327276-14e5300c3a48"), core: pic("1571019613454-1cb2f99b2d8b"), dumbbell: pic("1583454110551-21f2fa2afe61"),
  bowl: pic("1490645935967-10de6ba17061"), room: pic("1502672260266-1c1ef2d93688"), beach: pic("1507525428034-b723cf961d3e"),
  packing: pic("1488646953014-85cb44e25828"), prints: pic("1452587925148-ce544e77e70d"), list: pic("1484480974693-6ca0a78fb36b"),
};

interface TypeSection { key: string; name: string; cover: string; layout?: BoardLayoutId; photos?: boolean }
interface TypePiece { kind: PieceKind; section?: string; data: Record<string, unknown> }
export interface BoardType {
  label: string; hint: string; photo: string;
  /** What the board is called until you type your own. */
  name: (year: number) => string;
  /** Made to be edited with other people: opens on inviting them, and its pieces are shared with them. */
  together: boolean;
  look: { theme: BoardThemeId; layout: BoardLayoutId; font: BoardFontId; tagline: string };
  sections: TypeSection[];
  pieces: TypePiece[];
  /** What we ask before making it. */
  ask?: "date" | "lifts";
}
const list = (title: string, items: string[]): TypePiece => ({ kind: "list", data: { title, items: items.map((text) => ({ text })) } });
const costs = (title: string, items: string[]): TypePiece => ({ kind: "budget", data: { title, target: null, items: items.map((text) => ({ text, amount: 0 })) } });

export const BOARD_TYPES = {
  couple: {
    label: "Couple", hint: "Date nights, trips and photos, planned by the two of you", photo: PICS.heart, name: () => "Us", together: true,
    look: { theme: "linen", layout: "layered", font: "serif", tagline: "Our plans, in one place" }, ask: "date",
    sections: [
      { key: "nightlife", name: "Date nights", cover: SECTION_PHOTOS.nightlife },
      { key: "travel", name: "Trips together", cover: PICS.beach },
      { key: "food", name: "Places to eat", cover: SECTION_PHOTOS.food },
      { key: "our place", name: "Our place", cover: PICS.room },
      { key: "memories", name: "Our photos", cover: PICS.prints, layout: "layered", photos: true },
    ],
    pieces: [list("Dates we want to go on", ["Cook something new", "A day trip nearby", "Phones-off night"])],
  },
  friends: {
    label: "Friends", hint: "One board for the whole group to add to", photo: PICS.friends, name: () => "The group", together: true,
    look: { theme: "lively", layout: "shapes", font: "clean", tagline: "What we're doing next" },
    sections: [
      { key: "nightlife", name: "Nights out", cover: SECTION_PHOTOS.nightlife },
      { key: "travel", name: "Group trips", cover: PICS.hike },
      { key: "food", name: "Food spots", cover: SECTION_PHOTOS.food },
      { key: "memories", name: "Our photos", cover: PICS.friends, layout: "layered", photos: true },
    ],
    pieces: [list("Things we keep saying we'll do", ["Pick a weekend that works for everyone", "Book one thing this month"]), costs("Shared costs", ["Food", "Tickets", "Gas"])],
  },
  album: {
    label: "Shared album", hint: "Everyone adds their photos from a trip or a night out", photo: PICS.prints, name: () => "", together: true,
    look: { theme: "linen", layout: "layered", font: "clean", tagline: "Everyone's photos, in one place" },
    sections: [], pieces: [],
  },
  gym: {
    label: "Gym", hint: "Personal bests, your week, videos and progress photos", photo: PICS.lift, name: () => "Gym", together: false,
    look: { theme: "studio", layout: "torn", font: "clean", tagline: "Stronger than last month" }, ask: "lifts",
    sections: [
      { key: "movement", name: "Workouts", cover: PICS.gym },
      { key: "videos", name: "Videos", cover: PICS.dumbbell },
      { key: "progress", name: "Progress photos", cover: PICS.core, layout: "grid", photos: true },
      { key: "food", name: "Meals", cover: PICS.bowl },
    ],
    pieces: [list("This week", ["Push day", "Pull day", "Leg day", "Cardio", "Stretch"])],
  },
  trip: {
    label: "Trip", hint: "Bookings, budget, packing list and places to go", photo: PICS.packing, name: (y) => `Trip ${y + 1}`, together: false,
    look: { theme: "linen", layout: "layered", font: "serif", tagline: "Booked, packed, gone" },
    sections: [
      { key: "travel", name: "Things to do", cover: PICS.beach },
      { key: "food", name: "Places to eat", cover: SECTION_PHOTOS.food },
      { key: "memories", name: "Trip photos", cover: PICS.prints, layout: "layered", photos: true },
    ],
    pieces: [list("Packing list", PACKING), costs("Trip budget", TRIP_BUDGET)],
  },
  home: {
    label: "Home", hint: "Groceries, chores and bills with roommates or family", photo: PICS.room, name: () => "Our place", together: true,
    look: { theme: "sage", layout: "layered", font: "clean", tagline: "Who's doing what" },
    sections: [
      { key: "home ideas", name: "Ideas for the place", cover: PICS.room },
      { key: "food", name: "Meals", cover: PICS.bowl },
    ],
    pieces: [list("Groceries", ["Milk", "Eggs", "Coffee"]), list("Chores", ["Dishes", "Garbage and recycling", "Bathroom"]), costs("Monthly bills", ["Rent", "Hydro", "Internet"])],
  },
  goal: {
    label: "Big goal", hint: "Your goal at the top and every step under it", photo: PICS.list, name: () => "", together: false,
    look: { theme: "studio", layout: "layered", font: "serif", tagline: "One step at a time" },
    sections: [{ key: "learning", name: "Things to learn", cover: SECTION_PHOTOS.learning }],
    pieces: [{ kind: "flow", data: FLOW_TEMPLATES.goal.flow as unknown as Record<string, unknown> }],
  },
} as const satisfies Record<string, BoardType>;
export type BoardTypeId = keyof typeof BOARD_TYPES;
export const isBoardType = (v: unknown): v is BoardTypeId => typeof v === "string" && Object.prototype.hasOwnProperty.call(BOARD_TYPES, v);

/** The next time a day of the year comes round, for an anniversary. */
export function nextOn(date: unknown, today: string): string | null {
  const m = typeof date === "string" ? /^\d{4}-(\d\d)-(\d\d)$/.exec(date) : null;
  if (!m || Number.isNaN(Date.parse(date as string))) return null;
  const y = Number(today.slice(0, 4));
  for (let n = y; n < y + 9; n++) {
    const d = `${n}-${m[1]}-${m[2]}`;
    // Feb 29 only exists some years.
    if (d >= today && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d) return d;
  }
  return null;
}

/** The look and the pieces a new board starts with. photosOn: whether photo albums are switched on. */
export function boardSetup(id: BoardTypeId, o: { name: string; answers?: unknown; today: string; photosOn: boolean }): { style: Partial<BoardStyle>; pieces: { kind: PieceKind; section: string; data: unknown; shared: boolean }[] } {
  const t: BoardType = BOARD_TYPES[id];
  const a = (o.answers && typeof o.answers === "object" ? o.answers : {}) as Record<string, unknown>;
  const pieces: TypePiece[] = [];
  if (t.ask === "lifts") {
    const unit = a.unit === "kg" ? "kg" : "lb";
    const items = (Array.isArray(a.lifts) ? a.lifts : []).slice(0, 6).flatMap((raw) => {
      const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const best = readRecord("weight", String(x.now ?? ""));
      return x.name ? [{ name: x.name, type: "weight", unit, log: best === null ? [] : [{ at: o.today, value: best }] }] : [];
    });
    pieces.push({ kind: "records", data: { ...BLANK_RECORDS, items } });
  }
  const day = t.ask === "date" ? nextOn(a.date, o.today) : null;
  if (day) pieces.push({ kind: "booking", data: { type: "other", title: "Our anniversary", start: day } });
  pieces.push(...t.pieces);
  const sections: BoardSection[] = t.sections.filter((s) => o.photosOn || !s.photos).map((s) => ({ key: s.key, name: s.name, theme: null, layout: s.layout ?? null, cover: s.cover, parent: null }));
  return {
    style: { ...t.look, title: o.name, sections, ...(id === "album" ? { album: true as const } : {}) },
    pieces: pieces.flatMap((p) => {
      const items = Array.isArray(p.data.items) ? { items: p.data.items.map((x: object) => ({ ...x, id: newPieceRow() })) } : {};
      const data = cleanPiece(p.kind, { ...p.data, ...items, ...(p.kind === "flow" ? { goal: o.name } : {}) });
      return "error" in data ? [] : [{ kind: p.kind, section: p.section ?? "", data, shared: t.together }];
    }),
  };
}
