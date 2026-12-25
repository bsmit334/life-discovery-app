"use client";
// The food diary. One look for every day: no red, no green, no streaks, no "you have 300 left".
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { addDays } from "@/lib/dates";
import { averageDay, kcalFrom, MACROS, MEALS, MIN_GOAL, NO_TARGETS, SUPPORT, totals, withKcal, type Entry, type FoodSettings, type Meal, type WeekDay } from "@/lib/foodKinds";
import Icon from "../Icon";
import FoodPicker from "./FoodPicker";
import { mealNow } from "./LogRecipe";

type Quick = Omit<Entry, "id" | "day">;
export interface MyRecipe { id: string; title: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
const BLANK = { name: "", amount: "", kcal: "", protein: "", carbs: "", fat: "" };
const nice = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", ...o });
const num = (n: number) => n.toLocaleString("en-CA");
const grams = (m: { protein: number | null; carbs: number | null; fat: number | null }) => MACROS.filter((x) => m[x.id] !== null).map((x) => `${num(m[x.id]!)} g ${x.id}`).join(" · ");
const WAYS = [
  { id: "macros", title: "Calories and macros", about: "Protein, carbs and fat for everything you eat, added up for the day." },
  { id: "calories", title: "Just calories", about: "Write down what you eat and see the day's calories." },
  { id: "food", title: "Just the food", about: "No numbers anywhere. Good for noticing habits or trying more things." },
] as const;
type Way = (typeof WAYS)[number]["id"];

function Support() {
  return <p className="muted small food-support">If tracking food starts to feel stressful or takes over your day, stop any time. {SUPPORT.name} offers free, confidential support with food and body image in Canada: <a className="linkish" href={`tel:${SUPPORT.tel}`}>{SUPPORT.phone}</a> or <a className="linkish" href={SUPPORT.url} target="_blank" rel="noopener noreferrer">nedic.ca ↗︎</a></p>;
}

function Settings({ start, first, canTarget, onSave, onClear }: { start: FoodSettings; first: boolean; canTarget: boolean; onSave: (s: Record<string, unknown>) => Promise<void>; onClear: () => void }) {
  const [way, setWay] = useState<Way>(!start.numbers ? "food" : start.macros ? "macros" : "calories");
  const [targets, setTargets] = useState(() => Object.fromEntries(MACROS.map((m) => [m.id, String(start.targets[m.id] ?? "")])) as Record<(typeof MACROS)[number]["id"], string>);
  const [goal, setGoal] = useState(String(start.goal ?? ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const numbers = way !== "food", macros = way === "macros";
  const adds = MACROS.every((m) => targets[m.id].trim()) ? kcalFrom(targets) : null;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await onSave({ numbers, macros, goal: numbers ? goal : start.goal, targets: macros && canTarget ? targets : start.targets }); } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  return (
    <form className="panel own-form food-settings" onSubmit={save}>
      <h2>{first ? "How do you want to use it?" : "Diary settings"}</h2>
      <fieldset className="own-who">
        <legend className="sr-only">What to keep track of</legend>
        {WAYS.map((w) => <label key={w.id} className={way === w.id ? "on" : ""}><input type="radio" name="way" checked={way === w.id} onChange={() => setWay(w.id)} /><span><b>{w.title}</b><small>{w.about}</small></span></label>)}
      </fieldset>
      {numbers && <>
        {macros && canTarget && <fieldset className="food-targets">
          <legend>My daily targets in grams (optional)</legend>
          {MACROS.map((m) => <label key={m.id}><span>{m.label}</span><input inputMode="numeric" value={targets[m.id]} onChange={(e) => setTargets({ ...targets, [m.id]: e.target.value })} /></label>)}
          {adds !== null && <p className="muted small" role="status">Together that&apos;s about {num(adds)} calories.</p>}
        </fieldset>}
        <div className="field"><label htmlFor="fd-goal">My daily calories (optional)</label><input id="fd-goal" inputMode="numeric" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Leave blank if you don't have a number" /></div>
        <p className="muted small">We don&apos;t suggest numbers, because the right ones depend on your body and your day. A dietitian can work them out with you. {num(MIN_GOAL)} calories is the lowest we&apos;ll track toward.</p>
      </>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row"><button className="btn primary" disabled={busy}>{first ? "Start my diary" : "Save"}</button>{!first && <button type="button" className="btn" onClick={onClear}>Delete my whole diary</button>}</div>
    </form>
  );
}

export default function Diary({ day, today, entries: start, week, recent, settings: saved, canTarget, recipes }: { day: string; today: string; entries: Entry[]; week: WeekDay[]; recent: Quick[]; settings: FoodSettings | null; canTarget: boolean; recipes: MyRecipe[] }) {
  const router = useRouter();
  const [entries, setEntries] = useState(start);
  const [settings, setSettings] = useState(saved);
  const [tuning, setTuning] = useState(false);
  const [adding, setAdding] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(BLANK);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveSettings(s: Record<string, unknown>) {
    setSettings(await call<FoodSettings>("/api/food/settings", s, "PUT"));
    setTuning(false);
  }
  async function clear() {
    if (!confirm("Delete everything in your food diary? You can't get it back.")) return;
    try { await call("/api/food", undefined, "DELETE"); setEntries([]); setSettings(null); setTuning(false); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  if (!settings) {
    return (
      <div className="food-diary">
        <h1>Food diary</h1>
        <p>Write down what you eat, from your own recipes or a list of 7,000 foods. Only you can see it. It never shows on your profile or your boards, and we don&apos;t use it to suggest things to you.</p>
        <Settings start={{ numbers: true, macros: true, goal: null, targets: NO_TARGETS }} first canTarget={canTarget} onSave={saveSettings} onClear={clear} />
        <Support />
      </div>
    );
  }
  const show = settings.numbers;
  const macros = show && settings.macros;
  const sum = totals(entries);
  const unknown = macros ? entries.filter((e) => MACROS.every((m) => e[m.id] === null)).length : 0;
  const usual = macros ? averageDay(week, today) : null;
  const line = (e: Quick) => [e.amount, show && e.kcal !== null ? `${num(e.kcal)} cal` : "", macros ? grams(e) : ""].filter(Boolean).join(" · ");

  function open(m: Meal) { setAdding(adding === m ? null : m); setEditing(null); setForm(BLANK); setErr(""); }
  async function add(e: Partial<Quick> | Record<string, unknown>, meal: Meal) {
    setBusy(true); setErr("");
    try {
      const x = await call<Entry>("/api/food", { ...e, meal, day });
      setEntries((xs) => [...xs, x]);
      setForm(BLANK);
      router.refresh();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  async function saveEdit(e: Entry) {
    setBusy(true); setErr("");
    try {
      const x = await call<Entry>(`/api/food/${e.id}`, { ...withKcal(form), meal: e.meal }, "PUT");
      setEntries((xs) => xs.map((y) => (y.id === x.id ? x : y)));
      setEditing(null);
      router.refresh();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  async function remove(e: Entry) {
    setErr("");
    try { await call(`/api/food/${e.id}`, undefined, "DELETE"); setEntries((xs) => xs.filter((y) => y.id !== e.id)); setEditing(null); router.refresh(); } catch (x) { setErr((x as Error).message); }
  }
  const byHand = (id: string) => (
    <>
      <div className={show && !macros ? "food-hand" : "food-hand plain"}>
        <input aria-label="Food" id={id} maxLength={120} value={form.name} placeholder="Or type it in" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input aria-label="How much" maxLength={60} value={form.amount} placeholder="How much" onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        {show && !macros && <input aria-label="Calories" inputMode="numeric" value={form.kcal} placeholder="Calories" onChange={(e) => setForm({ ...form, kcal: e.target.value })} />}
      </div>
      {macros && <div className="food-nums">
        {MACROS.map((m) => <label key={m.id}><span>{m.label} (g)</span><input inputMode="decimal" value={form[m.id]} onChange={(e) => setForm({ ...form, [m.id]: e.target.value })} /></label>)}
        <label><span>Calories</span><input inputMode="numeric" value={form.kcal} placeholder={kcalFrom(form) === null ? "" : `About ${kcalFrom(form)}`} onChange={(e) => setForm({ ...form, kcal: e.target.value })} /></label>
      </div>}
    </>
  );

  return (
    <div className="food-diary">
      <div className="row between"><h1>Food diary</h1><button type="button" className="btn sm" aria-expanded={tuning} onClick={() => setTuning(!tuning)}>Settings</button></div>
      {tuning && <Settings start={settings} first={false} canTarget={canTarget} onSave={saveSettings} onClear={clear} />}
      <nav className="food-week" aria-label="Days">
        <Link className="icon-btn" href={`/food/diary?day=${addDays(day, -1)}`} aria-label="Day before"><Icon name="left" size={18} /></Link>
        <div>{week.map((w) => <Link key={w.day} prefetch={false} href={`/food/diary?day=${w.day}`} aria-current={w.day === day ? "date" : undefined} className={w.day === day ? "on" : ""}><span>{nice(w.day, { weekday: "short" })}</span><b>{nice(w.day, { day: "numeric" })}</b><i className={w.n ? "has" : ""} /></Link>)}</div>
        {day < today ? <Link className="icon-btn" href={`/food/diary?day=${addDays(day, 1)}`} aria-label="Day after"><Icon name="right" size={18} /></Link> : <span className="icon-btn" aria-hidden />}
      </nav>
      <section className="food-day" aria-label="The day so far">
        <b>{day === today ? "Today" : nice(day, { weekday: "long", month: "long", day: "numeric" })}</b>
        {show ? (
          <>
            <p className="food-total">{num(sum.kcal)} <small>calories{settings.goal ? `, with ${num(settings.goal)} as your daily number` : ""}</small></p>
            {settings.goal && <div className="cprog big" aria-hidden><span style={{ width: `${Math.min(100, Math.round((sum.kcal / settings.goal) * 100))}%` }} /></div>}
            {macros ? (
              <>
                <div className="food-macros">{MACROS.map((m) => {
                  const t = settings.targets[m.id];
                  return <div key={m.id}><span className="small">{m.label}</span><b>{num(sum[m.id])} g</b>{t !== null && <><small>of {num(t)} g</small><div className="cprog" aria-hidden><span style={{ width: `${Math.min(100, Math.round((sum[m.id] / t) * 100))}%` }} /></div></>}</div>;
                })}</div>
                {unknown > 0 && <p className="small muted">{unknown} {unknown === 1 ? "thing has" : "things have"} no macros written down, so these totals are missing {unknown === 1 ? "it" : "them"}.</p>}
                {canTarget && !tuning && MACROS.every((m) => settings.targets[m.id] === null) && <button type="button" className="linkish small" onClick={() => setTuning(true)}>Set daily targets</button>}
              </>
            ) : <button type="button" className="linkish small" onClick={() => saveSettings({ ...settings, macros: true }).catch((e) => setErr((e as Error).message))}>Track protein, carbs and fat too</button>}
          </>
        ) : <p className="small muted">{entries.length ? `${entries.length} ${entries.length === 1 ? "thing" : "things"} written down` : "Nothing written down yet"}</p>}
      </section>
      {err && <p className="error" role="alert">{err}</p>}
      {MEALS.map((m) => {
        const list = entries.filter((e) => e.meal === m.id);
        return (
          <section key={m.id} className="food-meal" aria-label={m.label}>
            <div className="row between"><h2>{m.label}</h2><button type="button" className="btn sm" aria-expanded={adding === m.id} onClick={() => open(m.id)}>{adding === m.id ? "Done" : "Add"}</button></div>
            {macros && list.length > 1 && <p className="muted small food-sub">{num(totals(list).kcal)} cal · {grams(totals(list))}</p>}
            <ul>
              {list.map((e) => (
                <li key={e.id}>
                  {editing === e.id ? (
                    <form className="food-edit" onSubmit={(x) => { x.preventDefault(); saveEdit(e); }}>
                      {byHand(`e-${e.id}`)}
                      <div className="row"><button className="btn sm primary" disabled={busy}>Save</button><button type="button" className="btn sm" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn sm" onClick={() => remove(e)}>Remove</button></div>
                    </form>
                  ) : (
                    <button type="button" className="food-line" aria-label={`Edit ${e.name}`} onClick={() => { setAdding(null); setEditing(e.id); setErr(""); setForm({ name: e.name, amount: e.amount, kcal: String(e.kcal ?? ""), protein: String(e.protein ?? ""), carbs: String(e.carbs ?? ""), fat: String(e.fat ?? "") }); }}><b>{e.name}</b><span className="muted small">{line(e)}</span></button>
                  )}
                </li>
              ))}
            </ul>
            {adding === m.id && (
              <div className="food-add">
                <FoodPicker action="Add" numbers={show} macros={macros} onPick={(p) => add({ ...p }, m.id)} />
                {recipes.length > 0 && <><b className="small">My recipes, one serving</b><div className="food-chips">{recipes.slice(0, 12).map((r) => <button key={r.id} type="button" className="chip" disabled={busy} onClick={() => add({ name: r.title, amount: "1 serving", kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat }, m.id)}>{r.title}</button>)}</div></>}
                {recent.length > 0 && <><b className="small">Had lately</b><div className="food-chips">{recent.map((r) => <button key={`${r.name}|${r.amount}`} type="button" className="chip" disabled={busy} onClick={() => add(r, m.id)}>{r.name}{r.amount ? `, ${r.amount}` : ""}</button>)}</div></>}
                <form onSubmit={(x) => { x.preventDefault(); add(withKcal(form), m.id); }}>
                  {byHand(`a-${m.id}`)}
                  <button className="btn sm primary" disabled={busy || !form.name.trim()}>Add what I typed</button>
                </form>
              </div>
            )}
          </section>
        );
      })}
      {!entries.length && !adding && <p className="center"><button type="button" className="btn primary" onClick={() => open(mealNow())}>Add what you&apos;ve had</button></p>}
      {macros && week.some((w) => w.n) && (
        <section className="food-days" aria-labelledby="food-days">
          <h2 id="food-days">{day === today ? "Last 7 days" : `7 days to ${nice(day, { month: "long", day: "numeric" })}`}</h2>
          <table>
            <thead><tr><th scope="col"><span className="sr-only">Day</span></th><th scope="col">Calories</th>{MACROS.map((m) => <th key={m.id} scope="col">{m.label}</th>)}</tr></thead>
            <tbody>
              {week.map((w) => <tr key={w.day}><th scope="row">{w.day === today ? "Today" : nice(w.day, { weekday: "short", day: "numeric" })}</th>{w.n ? <><td>{num(w.kcal)}</td>{MACROS.map((m) => <td key={m.id}>{w.counted ? `${num(w[m.id])} g` : "–"}</td>)}</> : <td colSpan={4} className="muted">Nothing written down</td>}</tr>)}
            </tbody>
            {usual && <tfoot><tr><th scope="row">Average</th><td>{num(usual.kcal)}</td>{MACROS.map((m) => <td key={m.id}>{num(usual[m.id])} g</td>)}</tr></tfoot>}
          </table>
          {usual && <p className="muted small">The average leaves out today and days with no macros.</p>}
        </section>
      )}
      <Support />
      {show && <p className="muted small">Food numbers come from the US Department of Agriculture&apos;s Standard Reference. They&apos;re averages, so treat every total as a rough idea.{macros ? " If you leave calories blank, we work them out from the grams." : ""}</p>}
    </div>
  );
}
