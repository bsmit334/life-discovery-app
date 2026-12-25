"use client";
// Every colour combination as a swatch, with a row of groups (Soft, Bright, Earthy, Dark) to narrow them down.
import { useState, type ReactNode } from "react";
import { BOARD_THEMES, THEMES_BY_MOOD, THEME_MOODS, type BoardThemeId, type ThemeMood } from "@/lib/boardTheme";
import { themeVars } from "./vars";

const MOODS = Object.keys(THEME_MOODS) as ThemeMood[];
export const themesIn = (mood: ThemeMood | null): readonly BoardThemeId[] => (mood ? THEME_MOODS[mood].themes : THEMES_BY_MOOD);

/** The row of groups. `after` goes at the end, so a short panel keeps it all on one line. */
export function MoodRow({ mood, onMood, after }: { mood: ThemeMood | null; onMood: (m: ThemeMood | null) => void; after?: ReactNode }) {
  return (
    <div className="mood-row" role="group" aria-label="Kinds of colours">
      {[null, ...MOODS].map((m) => <button key={m ?? "all"} type="button" className={`chip ${mood === m ? "on" : ""}`} aria-pressed={mood === m} onClick={() => onMood(m)}>{m ? THEME_MOODS[m].label : "All"}</button>)}
      {after}
    </div>
  );
}

export function Swatch({ theme, label, on, onPick }: { theme: BoardThemeId; label?: string; on: boolean; onPick: () => void }) {
  return <button type="button" className={`swatch ${on ? "on" : ""}`} style={themeVars(theme)} aria-pressed={on} onClick={onPick}><span className="swatch-chip"><i /><i /><i /><i /></span>{label ?? BOARD_THEMES[theme].label}</button>;
}

/** Groups and swatches together, for sheets that pick a combination. */
export default function Swatches({ value, onPick, first, all }: { value: BoardThemeId | null; onPick: (t: BoardThemeId) => void; first?: ReactNode; all?: boolean }) {
  const [mood, setMood] = useState<ThemeMood | null>(null);
  return (
    <>
      <MoodRow mood={mood} onMood={setMood} />
      <div className={`theme-swatches ${all ? "all" : ""}`}>
        {first}
        {themesIn(mood).map((k) => <Swatch key={k} theme={k} on={value === k} onPick={() => onPick(k)} />)}
      </div>
    </>
  );
}
