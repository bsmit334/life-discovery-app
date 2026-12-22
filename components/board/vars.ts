// The colours and font of a board look, as CSS variables. Kept apart from Board so small pages can use it.
import type { CSSProperties } from "react";
import { BOARD_FONTS, BOARD_THEMES, isDark, type BoardStyle, type BoardThemeId } from "@/lib/boardTheme";

export function themeVars(id: BoardThemeId): CSSProperties {
  const t = BOARD_THEMES[id];
  return { "--b-bg": t.bg, "--b-ink": t.ink, "--b-sub": t.sub, "--b-accent": t.accent, "--b-card": t.card } as CSSProperties;
}

/** The theme, then your own colour, photo and font on top. */
export function boardVars(s: BoardStyle): { vars: CSSProperties; dark: boolean } {
  const vars = { ...themeVars(s.theme), "--b-font": BOARD_FONTS[s.font].family } as Record<string, string>;
  let dark: boolean = BOARD_THEMES[s.theme].dark;
  if (s.bgColor) {
    dark = isDark(s.bgColor);
    vars["--b-bg"] = s.bgColor;
    vars["--b-ink"] = dark ? "#ffffff" : "#14211b";
    vars["--b-sub"] = dark ? "rgba(255,255,255,.72)" : "rgba(20,33,27,.66)";
    vars["--b-card"] = dark ? "rgba(255,255,255,.1)" : "#ffffff";
    vars["--b-accent"] = dark ? "#c5dc58" : "#164a3a";
  }
  if (s.bgPhoto) {
    vars.backgroundImage = `linear-gradient(color-mix(in srgb, var(--b-bg) 72%, transparent), color-mix(in srgb, var(--b-bg) 82%, transparent)), url("${s.bgPhoto.replace(/["\\\n]/g, "")}")`;
    vars.backgroundSize = "cover";
    vars.backgroundPosition = "center";
    vars.backgroundAttachment = "fixed";
  }
  return { vars: vars as CSSProperties, dark };
}
