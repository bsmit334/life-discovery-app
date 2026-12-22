"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ownHref, type OwnGuide, type Recipe } from "@/lib/ownKinds";
import FoodPicker, { type Picked } from "../food/FoodPicker";
import Icon from "../Icon";
import PhotoField from "./PhotoField";
import WhoSees from "./WhoSees";

// People paste recipes in, so lists are plain boxes with one thing per line. Bullets and "1." are dropped.
const rows = (s: string, steps = false) => s.split("\n").map((x) => x.replace(/^\s*[-•*–]\s+/, "").replace(steps ? /^\s*(?:step\s*)?\d{1,2}[.):]\s*/i : /^$/, "").trim()).filter(Boolean);
const NUMS = [["kcal", "Calories"], ["protein", "Protein (g)"], ["carbs", "Carbs (g)"], ["fat", "Fat (g)"]] as const;

export default function RecipeEditor({ id, start, uploads }: { id?: string; start?: { title: string; data: Recipe; shared?: boolean }; uploads: boolean }) {
  const router = useRouter();
  const d = start?.data;
  const [f, setF] = useState({ title: start?.title ?? "", about: d?.about ?? "", serves: String(d?.serves ?? ""), time: d?.time ?? "", link: d?.link ?? "", ingredients: d?.ingredients.join("\n") ?? "", method: d?.method.join("\n") ?? "", tips: d?.tips ?? "" });
  const [nut, setNut] = useState(() => Object.fromEntries(NUMS.map(([k]) => [k, String(d?.nutrition[k] ?? "")])) as Record<(typeof NUMS)[number][0], string>);
  const [photo, setPhoto] = useState<string | null>(d?.photo ?? null);
  const [shared, setShared] = useState(start?.shared ?? false);
  const [adding, setAdding] = useState<Picked[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  // Adds up the whole pot and shares it between the servings.
  function addUp(list: Picked[], serves = f.serves) {
    const n = Number(serves) || 1;
    const per = (k: (typeof NUMS)[number][0], places: number) => { const v = list.reduce((a, x) => a + x[k], 0) / n; return String(Math.round(v * places) / places); };
    setNut({ kcal: per("kcal", 1), protein: per("protein", 10), carbs: per("carbs", 10), fat: per("fat", 10) });
  }
  function change(list: Picked[]) { setAdding(list); if (list.length) addUp(list); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const body = { kind: "recipe", title: f.title, shared, data: { ...f, ingredients: rows(f.ingredients), method: rows(f.method, true), photo, nutrition: nut, basedOn: d?.basedOn ?? "" } };
      const g = await call<OwnGuide>(id ? `/api/own-guides/${id}` : "/api/own-guides", body, id ? "PUT" : "POST");
      router.push(ownHref(g));
      router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="panel own-form">
      <h1>{id ? "Edit recipe" : "Add your recipe"}</h1>
      {d?.basedOn && !id && <p className="muted small">Starting from {d.basedOn}. Change anything you like, and this copy is yours.</p>}
      <div className="field"><label htmlFor="r-t">Name</label><input id="r-t" required maxLength={100} value={f.title} onChange={set("title")} placeholder="e.g. Mom's lentil soup" /></div>
      <div className="field"><label htmlFor="r-a">About it (optional)</label><textarea id="r-a" rows={2} maxLength={600} style={{ minHeight: 60 }} value={f.about} onChange={set("about")} placeholder="Where it's from, when you make it" /></div>
      <div className="own-two">
        <div className="field"><label htmlFor="r-s">Servings</label><input id="r-s" inputMode="numeric" value={f.serves} onChange={(e) => { set("serves")(e); if (adding?.length) addUp(adding, e.target.value); }} placeholder="4" /></div>
        <div className="field"><label htmlFor="r-m">Time</label><input id="r-m" maxLength={60} value={f.time} onChange={set("time")} placeholder="35 min" /></div>
      </div>
      <div className="field"><label htmlFor="r-i">Ingredients, one per line</label><textarea id="r-i" required rows={7} value={f.ingredients} onChange={set("ingredients")} placeholder={"2 cups red lentils\n1 onion, diced\n4 garlic cloves"} /></div>
      <div className="field"><label htmlFor="r-h">Steps, one per line</label><textarea id="r-h" required rows={7} value={f.method} onChange={set("method")} placeholder={"Fry the onion until soft, about 6 minutes.\nAdd the garlic and lentils."} /></div>
      <div className="field"><label htmlFor="r-n">Notes (optional)</label><textarea id="r-n" rows={2} maxLength={1000} style={{ minHeight: 60 }} value={f.tips} onChange={set("tips")} placeholder="Swaps, what to serve it with, what went wrong last time" /></div>
      <div className="field"><label htmlFor="r-l">Link (optional)</label><input id="r-l" inputMode="url" value={f.link} onChange={set("link")} placeholder="https:// the video or page it came from" /></div>
      {uploads && <PhotoField value={photo} onChange={setPhoto} onError={setErr} onBusy={setUp} />}
      <details className="own-more" open={!!d?.nutrition.kcal || undefined}>
        <summary>Nutrition per serving (optional)</summary>
        <div className="own-four">{NUMS.map(([k, label]) => <div key={k} className="field"><label htmlFor={`r-${k}`}>{label}</label><input id={`r-${k}`} inputMode="decimal" value={nut[k]} onChange={(e) => setNut({ ...nut, [k]: e.target.value })} /></div>)}</div>
        {!adding ? <button type="button" className="btn sm" onClick={() => setAdding([])}>Work it out from ingredients</button> : (
          <div className="own-addup">
            <p className="small">Add what goes in the whole recipe. We divide it by {Number(f.serves) || 1} {Number(f.serves) > 1 ? "servings" : "serving"}{f.serves ? "" : " (fill in Servings above)"}.</p>
            <FoodPicker action="Add" onPick={(p) => change([...adding, p])} />
            <ul>{adding.map((x, i) => <li key={i}><span><b>{x.name}</b> <span className="muted small">{x.amount} · {x.kcal} cal</span></span><button type="button" className="icon-btn" aria-label={`Remove ${x.name}`} onClick={() => change(adding.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button></li>)}</ul>
          </div>
        )}
      </details>
      <WhoSees shared={shared} onChange={setShared} what="recipes" />
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary block" disabled={busy || up}>{busy ? "Saving…" : "Save recipe"}</button>
    </form>
  );
}
