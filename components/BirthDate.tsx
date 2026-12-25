"use client";
import { useState } from "react";
import { daysIn, FIRST_BIRTH_YEAR } from "@/lib/birthDate";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const tight = { paddingLeft: 10, paddingRight: 4 };
const two = (n: number) => String(n).padStart(2, "0");

/** Month, day and year lists. A phone's own date wheel can ignore the earliest date, so the years are listed here. */
export default function BirthDate({ lastYear, onChange }: { lastYear: number; /** YYYY-MM-DD, or "" until all three are picked. */ onChange: (date: string) => void }) {
  const [v, setV] = useState({ month: 0, day: 0, year: 0 });
  function pick(part: Partial<typeof v>) {
    const n = { ...v, ...part };
    // February 30 can't stay picked after the month or year changes.
    if (n.day > daysIn(n.month, n.year || undefined)) n.day = 0;
    setV(n);
    onChange(n.month && n.day && n.year ? `${n.year}-${two(n.month)}-${two(n.day)}` : "");
  }
  const days = daysIn(v.month, v.year || undefined);
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, marginLeft: 0, marginRight: 0, minWidth: 0 }}>
      <legend style={{ padding: 0, fontWeight: 600, fontSize: 13, margin: "0 0 6px 4px" }}>Date of birth</legend>
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr 1.1fr", gap: 8 }}>
        <select style={tight} aria-label="Birth month" autoComplete="bday-month" value={v.month || ""} onChange={(e) => pick({ month: Number(e.target.value) })}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select style={tight} aria-label="Birth day" autoComplete="bday-day" value={v.day || ""} onChange={(e) => pick({ day: Number(e.target.value) })}>
          <option value="">Day</option>
          {Array.from({ length: days }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select style={tight} aria-label="Birth year" autoComplete="bday-year" value={v.year || ""} onChange={(e) => pick({ year: Number(e.target.value) })}>
          <option value="">Year</option>
          {Array.from({ length: lastYear - FIRST_BIRTH_YEAR + 1 }, (_, i) => <option key={i} value={lastYear - i}>{lastYear - i}</option>)}
        </select>
      </div>
      <p className="muted small" style={{ marginTop: 6 }}>Lively is for adults 18 and over. We only use this to check your age and don't store it.</p>
    </fieldset>
  );
}
