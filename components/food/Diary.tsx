"use client";
// The food diary. One look for every day: no red, no green, no streaks, no "you have 300 left".
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { addDays } from "@/lib/dates";
import { MEALS, MIN_GOAL, SUPPORT, totals, type Entry, type FoodSettings, type Meal } from "@/lib/foodKinds";
import Icon from "../Icon";
import FoodPicker from "./FoodPicker";
import { mealNow } from "./LogRecipe";

type Quick = Omit<Entry, "id" | "day">;
export interface MyRecipe { id: string; title: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
const BLANK = { name: "", amount: "", kcal: "", protein: "", carbs: "", fat: "" };
const nice = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", ...o });
const num = (n: number) => n.toLocaleString("en-CA");

function Support() {
  return <p className="muted small food-support">If tracking food starts to feel stressful or takes over your day, stop any time. {SUPPORT.name} offers free, confidential support with food and body image in Canada: <a className="linkish" href={`tel:${SUPPORT.tel}`}>{SUPPORT.phone}</a> or <a className="linkish" href={SUPPORT.url} target="_blank" rel="noopener noreferrer">nedic.ca ↗︎</a></p>;
}

function Settings({ start, first, onSave, onClear }: { start: FoodSettings; first: boolean; onSave: (s: Record<string, unknown>) => Promise<void>; onClear: () => void }) {
  const [numbers, setNumbers] = useState(start.numbers);
  const [macros, setMacros] = useState(start.macros);
  const [goal, setGoal] = useState(String(start.goal ?? ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await onSave({ numbers, macros: numbers && macros, goal: numbers ? goal : start.goal }); } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  return (
    <form className="panel own-form food-settings" onSubmit={save}>
      <h2>{first ? "How do you want to use it?" : "Diary settings"}</h2>
      <fieldset className="own-who">
        <legend className="sr-only">What to keep track of</legend>
        <label className={numbers ? "on" : ""}><input type="radio" name="numbers" checked={numbers} onChange={() => setNumbers(true)} /><span><b>Food and calories</b><small>Write down what you eat and see the day&apos;s calories.</small></span></label>
        <label className={!numbers ? "on" : ""}><input type="radio" name="numbers" checked={!numbers} onChange={() => setNumbers(false)} /><span><b>Just the food</b><small>No calories anywhere. Good for noticing habits or trying more things.</small></span></label>
      </fieldset>
      {numbers && <>
        <label className="food-check"><input type="checkbox" checked={macros} onChange={(e) => setMacros(e.target.checked)} /> Show protein, carbs and fat too</label>
        <div className="field"><label htmlFor="fd-goal">My daily calories (optional)</label><input id="fd-goal" inputMode="numeric" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Leave blank if you don't have a number" /></div>
        <p className="muted small">We don&apos;t suggest a number, because the right one depends on your body and your day. A dietitian can work one out with you. {num(MIN_GOAL)} is the lowest we&apos;ll track toward.</p>
      </>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row"><button className="btn primary" disabled={busy}>{first ? "Start my diary" : "Save"}</button>{!first && <button type="button" className="btn" onClick={onClear}>Delete my whole diary</button>}</div>
    </form>
  );
}

export default function Diary({ day, today, entries: start, week, recent, settings: saved, recipes }: { day: string; today: string; entries: Entry[]; week: { day: string; kcal: number; n: number }[]; recent: Quick[]; settings: FoodSettings | null; recipes: MyRecipe[] }) {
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
        <Settings start={{ numbers: true, macros: false, goal: null }} first onSave={saveSettings} onClear={clear} />
        <Support />
      </div>
    );
  }
  const show = settings.numbers;
  const sum = totals(entries);
  const line = (e: Quick) => [e.amount, show && e.kcal !== null ? `${num(e.kcal)} cal` : "", show && settings.macros && e.protein !== null ? `${e.protein} g protein` : ""].filter(Boolean).join(" · ");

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
      const x = await call<Entry>(`/api/food/${e.id}`, { ...form, meal: e.meal }, "PUT");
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
      <div className={show ? "food-hand" : "food-hand plain"}>
        <input aria-label="Food" id={id} maxLength={120} value={form.name} placeholder="Or type it in" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input aria-label="How much" maxLength={60} value={form.amount} placeholder="How much" onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        {show && <input aria-label="Calories" inputMode="numeric" value={form.kcal} placeholder="Calories" onChange={(e) => setForm({ ...form, kcal: e.target.value })} />}
      </div>
      {show && settings.macros && <div className="food-hand">{(["protein", "carbs", "fat"] as const).map((k) => <input key={k} aria-label={`${k} in grams`} inputMode="decimal" value={form[k]} placeholder={`${k[0].toUpperCase()}${k.slice(1)} (g)`} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}</div>}
    </>
  );

  return (
    <div className="food-diary">
      <div className="row between"><h1>Food diary</h1><button type="button" className="btn sm" aria-expanded={tuning} onClick={() => setTuning(!tuning)}>Settings</button></div>
      {tuning && <Settings start={settings} first={false} onSave={saveSettings} onClear={clear} />}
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
            {settings.macros && <p className="small">{sum.protein} g protein · {sum.carbs} g carbs · {sum.fat} g fat</p>}
          </>
        ) : <p className="small muted">{entries.length ? `${entries.length} ${entries.length === 1 ? "thing" : "things"} written down` : "Nothing written down yet"}</p>}
      </section>
      {err && <p className="error" role="alert">{err}</p>}
      {MEALS.map((m) => {
        const list = entries.filter((e) => e.meal === m.id);
        return (
          <section key={m.id} className="food-meal" aria-label={m.label}>
            <div className="row between"><h2>{m.label}</h2><button type="button" className="btn sm" aria-expanded={adding === m.id} onClick={() => open(m.id)}>{adding === m.id ? "Done" : "Add"}</button></div>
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
                <FoodPicker action="Add" numbers={show} onPick={(p) => add({ ...p }, m.id)} />
                {recipes.length > 0 && <><b className="small">My recipes, one serving</b><div className="food-chips">{recipes.slice(0, 12).map((r) => <button key={r.id} type="button" className="chip" disabled={busy} onClick={() => add({ name: r.title, amount: "1 serving", kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat }, m.id)}>{r.title}</button>)}</div></>}
                {recent.length > 0 && <><b className="small">Had lately</b><div className="food-chips">{recent.map((r) => <button key={`${r.name}|${r.amount}`} type="button" className="chip" disabled={busy} onClick={() => add(r, m.id)}>{r.name}{r.amount ? `, ${r.amount}` : ""}</button>)}</div></>}
                <form onSubmit={(x) => { x.preventDefault(); add(form, m.id); }}>
                  {byHand(`a-${m.id}`)}
                  <button className="btn sm primary" disabled={busy || !form.name.trim()}>Add what I typed</button>
                </form>
              </div>
            )}
          </section>
        );
      })}
      {!entries.length && !adding && <p className="center"><button type="button" className="btn primary" onClick={() => open(mealNow())}>Add what you&apos;ve had</button></p>}
      <Support />
      {show && <p className="muted small">Food numbers come from the US Department of Agriculture&apos;s Standard Reference. They&apos;re averages, so treat every total as a rough idea.</p>}
    </div>
  );
}
