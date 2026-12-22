// Personal records: the best you've done at each lift, run or hold, and how you got there.
// Pure code, shared by the server and the browser. Kept as a Life Board piece (lib/boardPieces.ts).
import { day, line } from "./flow";

/** lower: a smaller number is better. time: kept in seconds, written like 24:30. */
export const RECORD_TYPES = {
  weight: { label: "Heaviest weight", units: ["lb", "kg"], lower: false, time: false },
  reps: { label: "Most reps", units: ["reps"], lower: false, time: false },
  fast: { label: "Fastest time", units: ["time"], lower: true, time: true },
  long: { label: "Longest time", units: ["time"], lower: false, time: true },
  far: { label: "Longest distance", units: ["km", "mi"], lower: false, time: false },
} as const;
export type RecordType = keyof typeof RECORD_TYPES;
export interface RecordEntry { at: string; value: number; /** With a weight: how many reps it was for. */ reps: number | null }
export interface RecordItem { id: string; name: string; type: RecordType; unit: string; log: RecordEntry[] }
export interface Records { title: string; items: RecordItem[] }

export const BLANK_RECORDS: Records = { title: "Personal records", items: [] };
/** Quick picks when you add your first ones. */
export const RECORD_IDEAS: { name: string; type: RecordType }[] = [
  { name: "Back squat", type: "weight" }, { name: "Bench press", type: "weight" }, { name: "Deadlift", type: "weight" }, { name: "Overhead press", type: "weight" },
  { name: "Pull-ups", type: "reps" }, { name: "Push-ups", type: "reps" }, { name: "Plank", type: "long" }, { name: "5K run", type: "fast" }, { name: "Longest run", type: "far" },
];

/** "24:30" or "1:02:03" or "45" (seconds) for times, a plain number for the rest. Null when it makes no sense. */
export function readRecord(type: RecordType, s: string): number | null {
  const v = s.trim().replace(",", ".");
  if (!v) return null;
  let n: number;
  if (RECORD_TYPES[type].time && v.includes(":")) {
    if (!/^(\d{1,3}:)?\d{1,3}:[0-5]\d(\.\d)?$/.test(v)) return null;
    n = v.split(":").reduce((a, x) => a * 60 + Number(x), 0);
  } else n = /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
  if (type === "reps" && !Number.isInteger(n)) return null;
  return Number.isFinite(n) && n > 0 && n <= 1e6 ? Math.round(n * 100) / 100 : null;
}

function clock(s: number): string {
  const tenths = Math.round(s * 10), whole = Math.floor(tenths / 10), t = tenths % 10;
  const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), sec = String(whole % 60).padStart(2, "0");
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${sec}${t ? `.${t}` : ""}`;
}
export function sayRecord(i: Pick<RecordItem, "type" | "unit">, e: { value: number; reps?: number | null }): string {
  if (RECORD_TYPES[i.type].time) return clock(e.value);
  return `${e.value.toLocaleString("en-CA")} ${i.type === "reps" && e.value === 1 ? "rep" : i.unit}${i.type === "weight" && e.reps ? ` × ${e.reps}` : ""}`;
}

const beats = (i: Pick<RecordItem, "type">, a: RecordEntry, b: RecordEntry) => (a.value !== b.value ? (RECORD_TYPES[i.type].lower ? a.value < b.value : a.value > b.value) : (a.reps ?? 0) > (b.reps ?? 0));
/** Your best, and the first day you did it. */
export function bestOf(i: RecordItem): RecordEntry | null {
  return i.log.reduce<RecordEntry | null>((b, e) => (!b || beats(i, e, b) ? e : b), null);
}
/** Adds a result in date order. record: whether it beat everything before it was added. */
export function addResult(i: RecordItem, e: RecordEntry): { item: RecordItem; record: boolean } {
  const best = bestOf(i);
  return { item: { ...i, log: [...i.log, e].sort((a, b) => a.at.localeCompare(b.at)).slice(-300) }, record: !best || beats(i, e, best) };
}

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
export function cleanRecords(input: unknown): Records {
  const i = obj(input), seen = new Set<string>();
  const items = (Array.isArray(i.items) ? i.items : []).map(obj).flatMap((x): RecordItem[] => {
    const name = line(x.name, 80), id = typeof x.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(x.id) ? x.id : "";
    if (!name || !id || seen.has(id)) return [];
    seen.add(id);
    const type = typeof x.type === "string" && Object.prototype.hasOwnProperty.call(RECORD_TYPES, x.type) ? (x.type as RecordType) : "weight";
    const units: readonly string[] = RECORD_TYPES[type].units;
    const log = (Array.isArray(x.log) ? x.log : []).map(obj).flatMap((e): RecordEntry[] => {
      const at = day(e.at), value = typeof e.value === "number" ? readRecord(type, String(e.value)) : null;
      const reps = type === "weight" && typeof e.reps === "number" && Number.isInteger(e.reps) && e.reps > 0 && e.reps <= 1000 ? e.reps : null;
      return at && value !== null ? [{ at, value, reps }] : [];
    });
    return [{ id, name, type, unit: units.includes(String(x.unit)) ? String(x.unit) : units[0], log: log.sort((a, b) => a.at.localeCompare(b.at)).slice(-300) }];
  }).slice(0, 60);
  return { title: line(i.title, 80) || BLANK_RECORDS.title, items };
}
