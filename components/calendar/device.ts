/** Which calendar to offer first. Only call it in the browser. */
export function device(): "ios" | "android" | "computer" {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(ua) ? "android" : "computer";
}
