"use client";
import { useEffect, useRef, useState } from "react";
import { portionOf, type Food } from "@/lib/foodKinds";

export interface Picked { name: string; amount: string; kcal: number; protein: number; carbs: number; fat: number }

/** Search the food list, choose how much, and hand back the numbers. */
export default function FoodPicker({ onPick, action, numbers = true, macros = false }: { onPick: (p: Picked) => void; action: string; numbers?: boolean; macros?: boolean }) {
  const [q, setQ] = useState("");
  const [foods, setFoods] = useState<Food[] | null>(null);
  const [food, setFood] = useState<Food | null>(null);
  const [unit, setUnit] = useState(0);
  const [n, setN] = useState("1");
  const last = useRef(0);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setFoods(null);
    const mine = ++last.current;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/food/search?q=${encodeURIComponent(term)}`).then((x) => (x.ok ? x.json() : { foods: [] })).catch(() => ({ foods: [] }));
      if (mine === last.current) setFoods(r.foods);
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  const units = food ? [...food.portions, { label: "grams", grams: 1 }] : [];
  const count = Number(n.replace(",", "."));
  const ok = Number.isFinite(count) && count > 0 && count <= 5000;
  const got = food && ok ? portionOf(food, count * units[unit].grams) : null;
  function about(f: Food) {
    const p = f.portions[0] ?? { label: "100 g", grams: 100 }, x = portionOf(f, p.grams);
    return `${x.kcal} cal${macros ? ` · ${x.protein} g protein · ${x.carbs} g carbs · ${x.fat} g fat` : ""} in ${p.label}`;
  }
  function choose(f: Food) {
    setFood(f);
    setUnit(0);
    setN(f.portions.length ? "1" : "100");
  }
  function done() {
    if (!food || !got) return;
    const label = units[unit].label;
    onPick({ name: food.name, amount: label === "grams" ? `${count} g` : count === 1 ? label : `${count} × ${label}`, ...got });
    setFood(null); setQ(""); setFoods(null);
  }
  return (
    <div className="food-pick">
      {!food ? (
        <>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Search a food, like banana" aria-label="Search foods" autoComplete="off" />
          {foods && (
            <ul className="food-hits">
              {foods.map((f) => <li key={f.name}><button type="button" onClick={() => choose(f)}><b>{f.name}</b>{numbers && <span className="muted small">{about(f)}</span>}</button></li>)}
              {!foods.length && <li className="muted small" style={{ padding: 10 }}>Nothing by that name. Try a plainer word, or type it in yourself.</li>}
            </ul>
          )}
        </>
      ) : (
        <div className="food-how">
          <div className="row between" style={{ flexWrap: "nowrap" }}><b>{food.name}</b><button type="button" className="linkish small" onClick={() => setFood(null)}>Change</button></div>
          <div className="food-amt">
            <input inputMode="decimal" aria-label="How many" value={n} onFocus={(e) => e.target.select()} onChange={(e) => setN(e.target.value)} />
            <select aria-label="Portion" value={unit} onChange={(e) => { const u = Number(e.target.value); setUnit(u); setN(units[u].label === "grams" ? "100" : "1"); }}>
              {units.map((u, i) => <option key={u.label} value={i}>{u.label}{u.label === "grams" ? "" : ` (${Math.round(u.grams)} g)`}</option>)}
            </select>
          </div>
          <div className="row between">
            <span className="small">{numbers && got ? `${got.kcal} cal · ${got.protein} g protein · ${got.carbs} g carbs · ${got.fat} g fat` : ""}</span>
            <button type="button" className="btn sm primary" disabled={!got} onClick={done}>{action}</button>
          </div>
        </div>
      )}
    </div>
  );
}
