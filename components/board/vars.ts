// The colours and font of a board look, as CSS variables. Kept apart from Board so small pages can use it.
import type { CSSProperties } from "react";
import { BOARD_FONTS, BOARD_THEMES, contrast, isDark, popsOf, type BoardStyle, type BoardThemeId } from "@/lib/boardTheme";

export function themeVars(id: BoardThemeId): CSSProperties {
  const t = BOARD_THEMES[id], [p1, p2, p3] = popsOf(id);
  return { "--b-bg": t.bg, "--b-ink": t.ink, "--b-sub": t.sub, "--b-accent": t.accent, "--b-card": t.card, "--b-pop1": p1, "--b-pop2": p2, "--b-pop3": p3, "--b-on": isDark(t.accent) ? "#ffffff" : "#14211b" } as CSSProperties;
}

/** The theme, then your own colour, photo and font on top. */
export function boardVars(s: BoardStyle): { vars: CSSProperties; dark: boolean } {
  const vars = { ...themeVars(s.theme), "--b-font": BOARD_FONTS[s.font].family } as Record<string, string>;
  let dark: boolean = BOARD_THEMES[s.theme].dark;
  if (s.bgColor) {
    // Whichever words show best. Mid-tones like leaf green need full black, and full-strength small words.
    const bg = s.bgColor, ink = ["#14211b", "#ffffff", "#000000"].find((c) => contrast(c, bg) >= 4.5) ?? "#000000";
    dark = ink === "#ffffff";
    vars["--b-bg"] = s.bgColor;
    vars["--b-ink"] = ink;
    vars["--b-sub"] = contrast(ink, bg) < 9 ? ink : dark ? "rgba(255,255,255,.72)" : "rgba(20,33,27,.7)";
    vars["--b-card"] = dark ? "rgba(255,255,255,.1)" : "#ffffff";
    vars["--b-accent"] = dark ? "#c5dc58" : "#164a3a";
  }
  if (s.inkColor) { vars["--b-ink"] = s.inkColor; vars["--b-sub"] = `color-mix(in srgb, ${s.inkColor} 74%, var(--b-bg))`; }
  if (s.accentColor) vars["--b-accent"] = s.accentColor;
  vars["--b-on"] = isDark(vars["--b-accent"]) ? "#ffffff" : "#14211b";
  if (s.accentColor) { vars["--band"] = s.accentColor; vars["--band-on"] = vars["--b-on"]; }
  if (s.paperColor) { vars["--paper"] = s.paperColor; vars["--paper-ink"] = isDark(s.paperColor) ? "#fbfaf6" : "#1f1b17"; }
  if (s.bgPhoto) {
    vars.backgroundImage = `linear-gradient(color-mix(in srgb, var(--b-bg) 72%, transparent), color-mix(in srgb, var(--b-bg) 82%, transparent)), url("${s.bgPhoto.replace(/["\\\n]/g, "")}")`;
    vars.backgroundSize = "cover";
    vars.backgroundPosition = "center";
    vars.backgroundAttachment = "fixed";
  }
  return { vars: vars as CSSProperties, dark };
}
