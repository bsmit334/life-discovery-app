// Opening hours come from map data as "Fri-Sat 10:30-28:00". People read "10:30am to 4am".
const clock = (h: number, m: string) => {
  const x = h % 24;
  if (m === "00" && x === 0) return "midnight";
  if (m === "00" && x === 12) return "noon";
  return `${x % 12 || 12}${m === "00" ? "" : `:${m}`}${x < 12 ? "am" : "pm"}`;
};

export function prettyHours(text: string): string {
  return text
    .replace(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g, (_, a, b, c, d) => (Number(a) === 0 && Number(c) === 24 ? "open 24 hours" : `${clock(Number(a), b)} to ${clock(Number(c), d)}`))
    .replace(/Mon-Sun /g, "Daily ")
    .replace(/,(?=\S)/g, ", ");
}
