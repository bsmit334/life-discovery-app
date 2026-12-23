"use client";
// Colour combinations, a shuffle, and your own colours on top.
import Icon from "../Icon";
import { BOARD_THEMES, contrast, isDark, type BoardStyle, type BoardThemeId } from "@/lib/boardTheme";
import { themeVars } from "./vars";

type Picked = Pick<BoardStyle, "theme" | "bgColor" | "bgPhoto" | "inkColor" | "accentColor" | "paperColor">;
export type ColourPatch = Partial<Pick<BoardStyle, "theme" | "bgColor" | "inkColor" | "accentColor" | "paperColor">>;
const PLAIN = { bgColor: null, inkColor: null, accentColor: null, paperColor: null };

export default function Colours({ look, onChange, same }: {
  look: Picked;
  onChange: (p: ColourPatch) => void;
  /** In a section: go back to the colours of the board it sits on. */
  same?: { on: boolean; theme: BoardThemeId; back: () => void };
}) {
  const t = BOARD_THEMES[look.theme], bg = look.bgColor ?? t.bg;
  const mine = !!(look.bgColor || look.inkColor || look.accentColor || look.paperColor);
  const auto = look.bgColor && isDark(look.bgColor) !== isDark(t.bg) ? (isDark(look.bgColor) ? "#fbf5e5" : "#1f1b17") : t.ink;
  const ink = look.inkColor ?? auto;
  const hard = !!look.inkColor && !look.bgPhoto && contrast(ink, bg) < 3;
  const all = Object.keys(BOARD_THEMES) as BoardThemeId[];
  const shuffle = () => { const rest = all.filter((k) => k !== look.theme); onChange({ ...PLAIN, theme: rest[Math.floor(Math.random() * rest.length)] }); };
  const OWN = [
    ["bgColor", "Background", bg], ["inkColor", "Text", ink], ["accentColor", "Accent", look.accentColor ?? t.accent], ["paperColor", "Paper", look.paperColor ?? "#fbfaf6"],
  ] as const;
  return (
    <>
      <div className="field">
        <div className="row between" style={{ flexWrap: "nowrap" }}><label>Colours</label><button className="chip" onClick={shuffle}><Icon name="spark" size={12} /> Surprise me</button></div>
        <div className="theme-swatches">
          {same && <button className={`swatch ${same.on ? "on" : ""}`} style={themeVars(same.theme)} aria-pressed={same.on} onClick={same.back}><span className="swatch-chip"><i /><i /></span>Same as board</button>}
          {all.map((k) => {
            const on = look.theme === k && !mine && !same?.on;
            return <button key={k} className={`swatch ${on ? "on" : ""}`} style={themeVars(k)} aria-pressed={on} onClick={() => onChange({ ...PLAIN, theme: k })}><span className="swatch-chip"><i /><i /></span>{BOARD_THEMES[k].label}</button>;
          })}
        </div>
      </div>
      <div className="field">
        <label>Or mix your own</label>
        <div className="own-colors">
          {OWN.map(([k, label, value]) => <label key={k}><i style={{ background: value }} />{label}<input type="color" value={value} aria-label={`${label} colour`} onChange={(e) => onChange({ [k]: e.target.value })} /></label>)}
        </div>
        {hard && <p className="small" style={{ margin: "8px 0 0" }}>That text is hard to read on this background. <button className="chip" onClick={() => onChange({ inkColor: isDark(bg) ? "#ffffff" : "#1f1b17" })}>Make it readable</button></p>}
        {mine && <button className="chip" style={{ marginTop: 8 }} onClick={() => onChange(PLAIN)}>Back to {t.label}</button>}
      </div>
    </>
  );
}
