// The wide photo at the top of a section page. It's a background, which a browser only finds after reading the styles, so
// the page asks for it by name first. Phones get one that fits them, not the one for a big monitor.
import { preload } from "react-dom";
import { unsplash } from "./photos";

const PHONE = "(max-width: 799px)", WIDE = "(min-width: 800px)";

/** Styles for a `.guide-hero`. `top` and `bottom` are how dark the shade over the photo is. */
export function heroPhoto(id: string, top = 0.15, bottom = 0.65): React.CSSProperties {
  const phone = unsplash(id, 900, 0.62), wide = unsplash(id, 1400, 0.4);
  preload(phone, { as: "image", media: PHONE, fetchPriority: "high" });
  preload(wide, { as: "image", media: WIDE, fetchPriority: "high" });
  return { "--shade": `linear-gradient(180deg,rgba(0,0,0,${top}),rgba(0,0,0,${bottom}))`, "--photo": `url(${phone})`, "--photo-wide": `url(${wide})` } as React.CSSProperties;
}
