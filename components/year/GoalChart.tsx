import { YEAR, dayWords, mondayOf, nice, withUnit, type YearGoal, type YearLog } from "@/lib/yearBoardKinds";
import { addDays } from "@/lib/dates";

const MONTHS = Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, "0")}`);

/** How a goal has gone: by month for a total, by week for a weekly one, and a line for a number to reach. */
export default function GoalChart({ g, logs, today }: { g: YearGoal; logs: YearLog[]; today: string }) {
  if (g.kind === "reach") {
    const pts = [g.start ?? 0, ...[...logs].reverse().map((l) => l.amount)];
    if (pts.length < 3) return null;
    const all = [...pts, g.target!], lo = Math.min(...all), hi = Math.max(...all), W = 300, H = 110;
    const x = (i: number) => 6 + (i / (pts.length - 1)) * (W - 12), y = (n: number) => 8 + (1 - (n - lo) / (hi - lo || 1)) * (H - 16);
    return (
      <figure className="yb-chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`From ${withUnit(pts[0], g.unit)} to ${withUnit(pts[pts.length - 1], g.unit)}, going for ${withUnit(g.target!, g.unit)}`}>
          <line x1="0" x2={W} y1={y(g.target!)} y2={y(g.target!)} className="aim" />
          <polyline points={pts.map((n, i) => `${x(i)},${y(n)}`).join(" ")} />
          <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="5" />
        </svg>
        <figcaption>The dashed line is {withUnit(g.target!, g.unit)}.</figcaption>
      </figure>
    );
  }
  const weekly = g.kind === "week", sums = new Map<string, number>();
  for (const l of logs) { const k = weekly ? mondayOf(l.day) : l.day.slice(0, 7); sums.set(k, (sums.get(k) ?? 0) + l.amount); }
  const bars = weekly
    ? Array.from({ length: 10 }, (_, i) => addDays(mondayOf(today), (i - 9) * 7)).map((k) => ({ k, n: sums.get(k) ?? 0, name: dayWords(k, { month: "short", day: "numeric" }), short: "" }))
    : MONTHS.map((k) => ({ k, n: sums.get(k) ?? 0, name: dayWords(`${k}-01`, { month: "long" }), short: dayWords(`${k}-01`, { month: "narrow" }) }));
  if (!bars.some((b) => b.n)) return null;
  const top = Math.max(...bars.map((b) => b.n), weekly ? g.target! : 0);
  const met = bars.filter((b) => b.n >= g.target!).length;
  return (
    <figure className="yb-chart">
      <div className="yb-bars" role="img" aria-label={bars.filter((b) => b.n).map((b) => `${weekly ? "Week of " : ""}${b.name}: ${withUnit(b.n, g.unit)}`).join(", ")}>
        {bars.map((b) => <span key={b.k} className={weekly && b.n >= g.target! ? "met" : ""}><em>{b.n ? nice(b.n) : ""}</em><i style={{ height: `${(b.n / top) * 72}px` }} /><small>{b.short}</small></span>)}
      </div>
      <figcaption>{weekly ? met ? `The last 10 weeks. You got to ${g.target} in ${met} of them.` : "The last 10 weeks." : `Month by month in ${YEAR}.`}</figcaption>
    </figure>
  );
}
