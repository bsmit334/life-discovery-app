"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import { MEALS, type Meal } from "@/lib/foodKinds";
import type { Nutrition } from "@/lib/ownKinds";

export const mealNow = (h = new Date().getHours()): Meal => (h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 21 ? "dinner" : "snack");

/** "I ate this": puts one or more servings of a recipe in today's food diary. */
export default function LogRecipe({ title, nutrition }: { title: string; nutrition: Nutrition }) {
  const [open, setOpen] = useState(false);
  const [meal, setMeal] = useState<Meal>("dinner");
  const [n, setN] = useState("1");
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    const k = Number(n.replace(",", "."));
    if (!(k > 0 && k <= 50)) return setSaid("How many servings? Use a number, like 1 or 0.5.");
    setBusy(true);
    const x = (v: number | null) => (v === null ? null : Math.round(v * k * 10) / 10);
    try {
      await call("/api/food", { day: cityToday(), meal, name: title, amount: `${k} ${k === 1 ? "serving" : "servings"}`, kcal: x(nutrition.kcal), protein: x(nutrition.protein), carbs: x(nutrition.carbs), fat: x(nutrition.fat) });
      setSaid("ok");
      setOpen(false);
    } catch (e) { setSaid((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="own-log">
      {said === "ok" ? <p className="small" role="status">In your diary. <Link className="linkish" href="/food/diary">See today</Link></p> : !open ? <button type="button" className="btn sm" onClick={() => { setMeal(mealNow()); setOpen(true); }}>Add to my food diary</button> : (
        <div className="own-log-row">
          <input inputMode="decimal" aria-label="Servings" value={n} onFocus={(e) => e.target.select()} onChange={(e) => setN(e.target.value)} />
          <span className="small">{n === "1" ? "serving" : "servings"} for</span>
          <select aria-label="Meal" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>{MEALS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
          <button type="button" className="btn sm primary" disabled={busy} onClick={add}>Add</button>
        </div>
      )}
      {said && said !== "ok" && <p className="error small" role="alert">{said}</p>}
    </div>
  );
}
