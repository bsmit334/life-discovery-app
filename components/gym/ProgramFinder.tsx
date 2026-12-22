import Link from "next/link";
import { GOALS, KITS, LEVELS, SPORTS, matchPrograms, programHref, type Answers, type GoalId, type KitId, type LevelId, type SportId } from "@/lib/programs";
import { unsplash } from "@/lib/photos";

const DAYS = [2, 3, 4, 5, 6];
const pick = <T extends string>(v: string | undefined, list: { id: T }[]) => list.find((x) => x.id === v)?.id;

/** Reads the answers out of the page address, so a result can be shared or opened again. */
export function readAnswers(sp: Record<string, string | undefined>): Answers {
  const days = Number(sp.days);
  const goal = pick<GoalId>(sp.goal, GOALS);
  return { goal, sport: goal === "sport" || goal === "race" ? pick<SportId>(sp.sport, SPORTS) : undefined, level: pick<LevelId>(sp.level, LEVELS), days: DAYS.includes(days) ? days : undefined, kit: pick<KitId>(sp.kit, KITS) };
}
const RACES: SportId[] = ["running", "swimming", "cycling", "hyrox"];

function href(a: Answers, change: Partial<Answers>) {
  const next = { ...a, ...change };
  const q = new URLSearchParams();
  for (const k of ["goal", "sport", "level", "days", "kit"] as const) if (next[k]) q.set(k, String(next[k]));
  return `/gym?${q}#find`;
}

/** Five quick questions, each answer a link, and the three programs that fit best. No account needed. */
export default function ProgramFinder({ a }: { a: Answers }) {
  const matches = matchPrograms(a);
  const chip = (label: string, on: boolean, to: Partial<Answers>, key: string) => (
    <Link key={key} href={href(a, to)} scroll={false} prefetch={false} aria-current={on || undefined} className={`chip ${on ? "on" : ""}`}>{label}</Link>
  );
  const needSport = a.goal === "sport" && !a.sport;
  return (
    <section className="finder" id="find" aria-label="Find my program">
      <h2>Find your program</h2>
      <p className="small muted">Pick a goal and answer what you like. Every answer sharpens the suggestions.</p>
      <div className="finder-goals">
        {GOALS.map((g) => (
          <Link key={g.id} href={href(a, { goal: g.id, sport: undefined })} scroll={false} prefetch={false} aria-current={a.goal === g.id || undefined} className={`finder-goal ${a.goal === g.id ? "on" : ""}`}>
            <b>{g.label}</b><span className="small">{g.blurb}</span>
          </Link>
        ))}
      </div>
      {(a.goal === "sport" || a.goal === "race") && (
        <div className="finder-q">
          <b>{a.goal === "sport" ? "Which sport?" : "What kind of race?"}</b>
          <div className="cchips">{SPORTS.filter((s) => (a.goal === "race" ? RACES.includes(s.id) : true)).map((s) => chip(s.label, a.sport === s.id, { sport: a.sport === s.id ? undefined : s.id }, s.id))}</div>
        </div>
      )}
      {a.goal && !needSport && (
        <div className="finder-rows">
          <div className="finder-q"><b>Where are you at?</b><div className="cchips">{LEVELS.map((l) => chip(l.label, a.level === l.id, { level: a.level === l.id ? undefined : l.id }, l.id))}</div></div>
          <div className="finder-q"><b>Days a week</b><div className="cchips">{DAYS.map((d) => chip(String(d), a.days === d, { days: a.days === d ? undefined : d }, `d${d}`))}</div></div>
          <div className="finder-q"><b>What do you have?</b><div className="cchips">{KITS.map((k) => chip(k.label, a.kit === k.id, { kit: a.kit === k.id ? undefined : k.id }, k.id))}</div></div>
        </div>
      )}
      {matches.length > 0 && (
        <div className="finder-out" aria-live="polite">
          {matches.map((m, i) => (
            <Link key={m.p.id} href={programHref(m.p)} className={`finder-match ${i === 0 ? "best" : ""}`}>
              <span className="finder-photo" style={{ backgroundImage: `url(${unsplash(m.p.photo, 500, 0.6)})` }} />
              <span className="finder-body">
                <span className="small finder-tag">{i === 0 ? "Best match" : "Also good"}</span>
                <b>{m.p.title}</b>
                <span className="small muted">{m.p.days} days a week · {m.p.weeks.length} weeks · {m.p.minutes}</span>
                <span className="small">{m.reasons.join(" · ")}</span>
                {m.note && <span className="small finder-note">{m.note}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
