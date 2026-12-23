// Where an event's dates came from, in a sentence. The research label ("Verified Dec 20 2026 (source: Songkick)")
// is kept with the event for curators; members see this.
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const stop = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
const sentences = (s: string) => s.split("; ").map((x) => stop(cap(x))).join(" ");

export function sourceLine(label: string): string {
  const m = /^(.*?)(?: \(source: (.+)\))?$/.exec(label.trim());
  const text = (m?.[1] ?? "").replace(/\b([A-Z][a-z]{2} \d{1,2}) (\d{4})\b/g, "$1, $2");
  const from = m?.[2];
  if (!text) return "";
  if (/^listed by secondary source$/i.test(text)) return `We found this on ${from ?? "a listings site"}, not on the organizer's own page.`;
  const v = /^Verified ([A-Z][a-z]{2} \d{1,2}, \d{4})(?:: (.+)| \((.+)\))?$/.exec(text);
  if (v) {
    const note = v[2] ?? v[3];
    return `We checked this on ${v[1]}${from ? `. Source: ${from}` : ""}.${note ? ` ${sentences(note.replace(/^site also/, "the site also"))}` : ""}`;
  }
  return sentences(text);
}
