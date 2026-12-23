// Nights everyone goes out for: the big games on our watch list, and holidays with a fixed date.
// You can say where you're going on one of these months ahead, not only in the next two weeks.
import raw from "./data/watch.json";

export interface BigNight { date: string; name: string; /** Set for a game on TV: when and where to watch. */ game?: string }
const DAYS_AHEAD = 120;
const HOLIDAYS: [day: string, name: string][] = [["12-31", "New Year's Eve"], ["03-17", "St. Patrick's Day"], ["07-01", "Canada Day"], ["10-31", "Halloween"]];
/** Finals only: a big regular game doesn't change where a whole city goes. */
const FINAL = /super bowl|gold medal|championship$|world cup final|champions league final|stanley cup|grey cup/i;
const FINALS = (raw.games as { date: string; time?: string; title: string; on?: string; big?: boolean }[]).filter((g) => g.big && FINAL.test(g.title));

const clock = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a.m." : "p.m."}`; };

/** Big nights from today on, soonest first, one per date. */
export function bigNights(today: string): BigNight[] {
  const last = new Date(Date.parse(today) + DAYS_AHEAD * 864e5).toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const byDate = new Map<string, BigNight>();
  for (const g of FINALS) {
    const had = byDate.get(g.date);
    const game = [g.time && clock(g.time), g.on && `on ${g.on}`].filter(Boolean).join(" ");
    byDate.set(g.date, had ? { date: g.date, name: /AFC|NFC/.test(g.title) ? "NFL championship games" : `${had.name} and ${g.title}`, game: "See Watch for times and channels" } : { date: g.date, name: g.title, game });
  }
  for (const y of [year, year + 1]) for (const [day, name] of HOLIDAYS) if (!byDate.has(`${y}-${day}`)) byDate.set(`${y}-${day}`, { date: `${y}-${day}`, name });
  return [...byDate.values()].filter((n) => n.date >= today && n.date <= last).sort((a, b) => a.date.localeCompare(b.date));
}
