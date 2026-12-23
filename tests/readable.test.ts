import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boardVars } from "@/components/board/vars";
import { BOARD_THEMES, DEFAULT_STYLE, contrast, type BoardThemeId } from "@/lib/boardTheme";
import { coloursOf } from "@/lib/profileDesign";

/** What's easy to read: 4.5 is the usual standard for small words. */
const READABLE = 4.5;
const themes = Object.entries(BOARD_THEMES);

// Every rule in every stylesheet, as { selector, body }. Comments and @media wrappers are dropped.
const sheets = ["app", "components"].flatMap((dir) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".css")).map((f) => `${dir}/${f}`));
const rules = sheets.flatMap((file) => {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ file, selector: m[1].trim(), body: m[2] }));
});
const last = (body: string, name: string) => [...body.matchAll(new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+)`, "g"))].pop()?.[1].trim();
const hex = (v?: string) => {
  const m = v?.replace("!important", "").trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  return m ? `#${m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1]}` : null;
};

describe("words stay readable", () => {
  it.each(themes)("%s: words on the background and on cards", (_id, t) => {
    for (const on of [t.bg, t.card]) for (const words of [t.ink, t.sub]) expect(contrast(words, on), `${words} on ${on}`).toBeGreaterThanOrEqual(READABLE);
  });

  it.each(themes)("%s on a profile: words and buttons", (id) => {
    const c = coloursOf({ theme: id as BoardThemeId })!;
    expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(READABLE);
    expect(contrast(c.sub, c.bg)).toBeGreaterThanOrEqual(READABLE);
    expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(READABLE);
    for (const words of [c.ink, c.sub]) expect(contrast(words, c.soft)).toBeGreaterThanOrEqual(READABLE);
  });

  it("any background colour someone picks for a profile gets words and buttons that show", () => {
    for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) {
      const bg = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      const c = coloursOf({ bg })!;
      for (const words of [c.ink, c.sub]) for (const on of [c.bg, c.soft]) expect(contrast(words, on), `${words} on ${on}`).toBeGreaterThanOrEqual(READABLE);
    }
  });

  it("any background colour someone picks for a board gets words that show", () => {
    for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) {
      const bgColor = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      const vars = boardVars({ ...DEFAULT_STYLE, bgColor }).vars as Record<string, string>;
      expect(contrast(vars["--b-ink"], bgColor), bgColor).toBeGreaterThanOrEqual(READABLE);
    }
  });

  it("no style rule puts words on a background too close to their own colour", () => {
    const HIDDEN_ON_PURPOSE = [".cstep-check"]; // the tick that appears once the step is done
    const bad = rules.filter((r) => !HIDDEN_ON_PURPOSE.includes(r.selector)).flatMap(({ file, selector, body }) => {
      const words = hex(last(body, "color")), on = hex(last(body, "background-color") ?? last(body, "background"));
      return words && on && contrast(words, on) < 3 ? [`${file}: ${selector} ${words} on ${on}`] : [];
    });
    expect(bad).toEqual([]);
  });

  it("white surfaces on a dark board don't borrow the board's white words", () => {
    const reset = rules.find((r) => r.selector.startsWith(".lboard :is(.modal") && r.body.includes("--b-ink"));
    for (const name of [".modal", ".jcard", ".celebrate", ".bdesign"]) expect(reset?.selector).toContain(name);
  });
});

describe("rows slide on iPhones", () => {
  it("nothing that scrolls ignores touches", () => {
    // Safari won't scroll a box with pointer-events: none, even when what's inside it takes touches. Chrome will, so clicking around in Chrome doesn't show it.
    const names = (test: (body: string) => boolean) => rules.filter((r) => test(r.body)).flatMap((r) => r.selector.split(",").map((s) => ({ file: r.file, selector: s.trim(), key: s.trim().split(/[\s>+~]+/).pop()!.replace(/:.*$/, "") })));
    const scrolls = new Set(names((b) => /overflow(-x|-y)?:\s*(auto|scroll)/.test(b)).map((s) => s.key));
    expect(names((b) => /pointer-events:\s*none/.test(b)).filter((s) => scrolls.has(s.key)).map((s) => `${s.file}: ${s.selector}`)).toEqual([]);
  });
});
