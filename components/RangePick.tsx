"use client";
import { useId, useRef, useState } from "react";
import { rangeOf, rangeText, readRange, sayRange, type Range, type Unit } from "@/lib/ownRange";

const WORDS: Record<Unit, string> = { $: "dollars", km: "kilometres", min: "minutes", h: "hours", days: "days" };

/**
 * Quick answers, plus "My own" with a From and a To box. Either box can stay empty.
 * `upTo` leaves out the From box, for things like distance.
 */
export default function RangePick<P extends string>({ label, unit, presets, value, onChange, own = "My own range", upTo = false, hideLabel = false, small = false }: {
  label: string;
  unit: Unit;
  /** The quick answers: a value to hand back, and what the button says. */
  presets: readonly { v: P; l: string }[];
  /** A preset's value, or a range as "20-60" or "20+". */
  value: string;
  /** `range` is null when a preset was picked. An empty "my own" hands back the last preset (the "any" one). */
  onChange: (value: string, range: Range | null) => void;
  own?: string;
  upTo?: boolean;
  hideLabel?: boolean;
  small?: boolean;
}) {
  const id = useId();
  const mine = presets.some((p) => p.v === value) ? null : readRange(value);
  const [open, setOpen] = useState(!!mine);
  const [from, setFrom] = useState(mine?.min ? String(mine.min) : "");
  const [to, setTo] = useState(mine?.max != null ? String(mine.max) : "");
  const any = presets.find((p) => p.v === "any" || p.v === "") ?? presets[0];
  const type = (a: string, b: string) => {
    setFrom(a);
    setTo(b);
    const typed = rangeOf(a, b);
    const r = typed && !(upTo && !typed.max) ? typed : null; // "up to 0" is someone on their way to "0.5"
    if (r) onChange(rangeText(r), r);
    else onChange(any.v, null);
  };
  // Cleared from outside ("Clear filters"): the boxes empty too.
  const [last, setLast] = useState(value);
  if (last !== value) {
    setLast(value);
    const typed = rangeOf(from, to);
    if (open && !mine && typed && !(upTo && !typed.max)) { setOpen(false); setFrom(""); setTo(""); }
  }
  const boxes = useRef<HTMLDivElement>(null);
  const show = () => {
    setOpen(true);
    type(from, to);
    // Bring the boxes above the bar at the bottom of the screen, ready to type in.
    requestAnimationFrame(() => {
      boxes.current?.scrollIntoView({ block: "nearest" });
      boxes.current?.querySelector("input")?.focus({ preventScroll: true });
    });
  };
  const btn = small ? "chip" : "pill";
  const box = (which: "from" | "to", text: string, v: string, set: (v: string) => void) => (
    <label htmlFor={`${id}${which}`}>
      <span>{text}</span>
      <span className="range-box">
        {unit === "$" && <i aria-hidden="true">$</i>}
        <input id={`${id}${which}`} value={v} inputMode={unit === "days" || unit === "min" ? "numeric" : "decimal"} maxLength={8} autoComplete="off"
          placeholder={which === "from" ? "0" : upTo ? "" : "Any"} aria-label={`${label}: ${text.toLowerCase()}, in ${WORDS[unit]}`}
          onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))} />
        {unit !== "$" && <i aria-hidden="true">{unit}</i>}
      </span>
    </label>
  );
  return (
    <div className="range" role="group" aria-label={label}>
      {!hideLabel && <b className="range-label">{label}</b>}
      <div className="range-row">
        {presets.map((p) => (
          <button type="button" key={p.v} className={`${btn} ${!open && value === p.v ? "on" : ""}`} aria-pressed={!open && value === p.v} onClick={() => { setOpen(false); onChange(p.v, null); }}>{p.l}</button>
        ))}
        <button type="button" className={`${btn} ${open ? "on" : ""}`} aria-expanded={open} onClick={() => { if (!open) show(); }}>
          {mine ? sayRange(mine, unit) : own}
        </button>
      </div>
      {open && (
        <div className="range-own" ref={boxes}>
          {!upTo && box("from", "From", from, (v) => type(v, to))}
          {box("to", upTo ? "Up to" : "To", to, (v) => type(from, v))}
          {!upTo && !(from && to) && <span className="muted small">Leave one empty for no limit.</span>}
        </div>
      )}
    </div>
  );
}
