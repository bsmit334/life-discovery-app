"use client";
// A cookbook, open: recipes in chapters, a week of meals, a shopping list, and cooking one step at a time.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../Icon";
import { call } from "@/lib/client";
import { addDays, cityToday, fmtDate } from "@/lib/dates";
import { smallPhoto } from "@/lib/photoSize";
import { youtubeId } from "@/lib/boardPieces";
import { move as shift, newId, shown } from "@/lib/bookKinds";
import { mondayOf } from "@/lib/journalKinds";
import { BLANK_NUTRITION, listRows, ownFacts, type OwnGuide, type Recipe } from "@/lib/ownKinds";
import { AISLES, MAX_CHAPTERS, MAX_ENTRIES, addToShop, newEntry, readRecipe, scaleLine, timersIn, usedIn, type Aisle, type Cookbook, type Entry } from "@/lib/cookbookKinds";
import type { OpenRecipe, RecipePick } from "@/lib/bookServer";
import { Cover, LookFields, PickPhoto, Shell, Stars, Sure, TimerBar, useAwake, useDraft, useScreens, useTimers, type BookProps } from "./shared";

type Screen = { v: "home" | "plan" | "shop" | "look" } | { v: "add"; day?: string } | { v: "write"; id?: string } | { v: "recipe" | "edit"; id: string } | { v: "cook"; id: string; k: number; x: number };
type Recipes = Record<string, OpenRecipe | null>;
const TABS = [["home", "Recipes", "pot"], ["plan", "Meals", "calendar"], ["shop", "Shopping", "check"]] as const;
const why = (e: unknown) => (e instanceof TypeError ? "You seem to be offline. Try again in a bit." : (e as Error).message);
const pic = (e: Entry) => { const p = shown(e.photo); if (p) return smallPhoto(p); const yt = e.link ? youtubeId(e.link) : null; return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null; };

export default function CookbookBook({ id, data: b, onChange, mine, together, shared, onShared, follow, uploads, error, onRemove, onClose }: BookProps<Cookbook>) {
  const scr = useScreens<Screen>({ v: "home" }), at = scr.at, now = useRef(b);
  now.current = b;
  const [recipes, setRecipes] = useState<Recipes>({}), [err, setErr] = useState(""), [said, setSaid] = useState(""), [printing, setPrinting] = useState<Entry[] | null>(null);
  const timers = useTimers();
  const put = (x: Partial<Cookbook>) => onChange({ ...now.current, ...x });
  const change = (eid: string, x: Partial<Entry>) => put({ entries: now.current.entries.map((e) => (e.id === eid ? { ...e, ...x } : e)) });
  /** The recipes behind these entries, asking only for the ones not here yet. */
  async function open(es: Entry[]): Promise<Recipes> {
    const need = es.filter((e) => e.ref && !(e.id in recipes)).map((e) => e.id);
    if (!need.length) return recipes;
    const r = await call<{ recipes: Recipes }>(`/api/cookbook/${id}?entries=${need.join(",")}`, undefined, "GET");
    // Renamed or given a new photo somewhere else: the cookbook keeps up.
    const stale = Object.entries(r.recipes).flatMap(([eid, x]) => { const e = now.current.entries.find((y) => y.id === eid); return x?.mine && e && (e.title !== x.title || e.photo !== x.data.photo) ? [{ eid, title: x.title, photo: x.data.photo, facts: ownFacts(x.data).join(" · ") }] : []; });
    if (stale.length) put({ entries: now.current.entries.map((e) => { const s = stale.find((y) => y.eid === e.id); return s ? { ...e, title: s.title, photo: s.photo, facts: s.facts } : e; }) });
    setRecipes((x) => ({ ...x, ...r.recipes }));
    return { ...recipes, ...r.recipes };
  }
  const e = "id" in at && at.id ? b.entries.find((x) => x.id === at.id) : undefined;
  const eid = e?.id;
  // A friend's cookbook, or one just added to, may not be saved yet when it's opened, so it tries twice.
  useEffect(() => {
    if (!e?.ref || e.id in recipes) return;
    let gone = false;
    setErr("");
    const ask = (again: boolean): void => { open([e]).then((r) => { if (!gone && !(e.id in r)) { if (again) setTimeout(() => !gone && ask(false), 1200); else setRecipes((x) => ({ ...x, [e.id]: null })); } }).catch((x) => { if (!gone) setErr(why(x)); }); };
    ask(true);
    return () => { gone = true; };
  }, [eid]);
  function flash(s: string) { setSaid(s); setTimeout(() => setSaid((x) => (x === s ? "" : x)), 3200); }
  async function shopFor(es: Entry[], k = 1) {
    setErr("");
    try {
      const r = await open([...new Set(es)]);
      const lines = es.flatMap((x) => r[x.id]?.data.ingredients.map((l) => scaleLine(l, k)) ?? []);
      if (!lines.length) return flash("There are no ingredients to add.");
      const shop = addToShop(now.current.shop, lines);
      put({ shop });
      flash("On your shopping list.");
    } catch (x) { setErr(why(x)); }
  }
  function added(entry: Entry, day?: string) {
    put({ entries: [...now.current.entries, entry], ...(day ? { meals: [...now.current.meals, { id: newId("m"), day, entry: entry.id, text: "" }] } : {}) });
  }
  async function print(es: Entry[]) {
    setErr("");
    try { await open(es); setPrinting(es); } catch (x) { setErr(why(x)); }
  }
  useEffect(() => {
    if (!printing) return;
    document.documentElement.classList.add("bb-printing");
    const t = setTimeout(() => { window.print(); }, 500), done = () => setPrinting(null);
    window.addEventListener("afterprint", done);
    return () => { clearTimeout(t); window.removeEventListener("afterprint", done); document.documentElement.classList.remove("bb-printing"); };
  }, [printing]);

  const lost = "id" in at && !!at.id && !e, tab = lost ? "home" : at.v, root = tab === "home" || tab === "plan" || tab === "shop";
  const name = root ? "" : tab === "look" ? "Customize" : tab === "add" ? "Add a recipe" : tab === "write" ? (e ? "Edit recipe" : "Write a recipe") : e?.title ?? "";
  const r = e ? recipes[e.id] : undefined;
  return (
    <Shell look={b.look} follow={follow} label={b.title} name={name} onBack={root ? undefined : scr.back} onClose={onClose} error={error || err}
      actions={root ? <button className="jb-ico" aria-label="Customize" onClick={() => scr.go({ v: "look" })}><Icon name="brush" size={20} /></button> : undefined}
      foot={<>{said && <p className="bb-said" role="status">{said}</p>}<TimerBar api={timers} />{root && <nav className="bb-tabs" aria-label="In this cookbook">{TABS.map(([v, l, icon]) => <button key={v} className={tab === v ? "on" : ""} aria-current={tab === v ? "page" : undefined} onClick={() => scr.swap({ v } as Screen)}><Icon name={icon} size={20} /><small>{l}{v === "shop" && b.shop.some((s) => !s.done) ? ` (${b.shop.filter((s) => !s.done).length})` : ""}</small></button>)}</nav>}</>}>
      {tab === "home" && <Home b={b} recipes={recipes} loadAll={() => void open(b.entries).catch(() => {})} open={(x) => scr.go({ v: "recipe", id: x })} add={() => scr.go({ v: "add" })} look={() => scr.go({ v: "look" })} />}
      {tab === "plan" && <Meals b={b} put={put} open={(x) => scr.go({ v: "recipe", id: x })} shop={(es) => void shopFor(es)} addNew={(day) => scr.go({ v: "add", day })} />}
      {tab === "shop" && <Shop b={b} put={put} flash={flash} />}
      {!lost && at.v === "look" && <Customize b={b} put={put} print={() => void print(b.entries)} {...{ uploads, together, mine, shared, onShared, onRemove }} />}
      {!lost && at.v === "add" && <Add b={b} onWrite={() => scr.swap({ v: "write" })} onPick={(p, chapter) => { added(newEntry({ title: p.title, photo: p.photo, facts: p.facts, ref: { type: p.type, id: p.id }, chapter }), at.day); flash(`Added ${p.title}.`); if (at.day) scr.back(); }}
        onQuick={(title, link, chapter) => { const x = newEntry({ title, link, chapter }); added(x, at.day); if (at.day) scr.back(); else scr.swap({ v: "edit", id: x.id }); }} />}
      {!lost && at.v === "write" && (e ? r && <Write key={e.id} start={{ title: r.title, data: r.data }} shared={r.shared} guideId={e.ref!.id} uploads={uploads} onSaved={(g) => { setRecipes((x) => ({ ...x, [e.id]: { ...r, title: g.title, data: g.data } })); change(e.id, { title: g.title, photo: g.data.photo, facts: ownFacts(g.data).join(" · ") }); scr.back(); }} />
        : <Write chapters={b.chapters} uploads={uploads} onSaved={(g, chapter) => { const x = newEntry({ title: g.title, photo: g.data.photo, facts: ownFacts(g.data).join(" · "), ref: { type: "own", id: g.id }, chapter }); setRecipes((y) => ({ ...y, [x.id]: { title: g.title, data: g.data, mine: true, shared: g.shared } })); added(x); scr.swap({ v: "recipe", id: x.id }); }} />)}
      {!lost && at.v === "edit" && e && <EditEntry key={e.id} b={b} e={e} uploads={uploads} save={(x) => change(e.id, x)} onMove={(to) => put({ entries: shift(now.current.entries, now.current.entries.findIndex((y) => y.id === e.id), to) })} onRemove={() => { put({ entries: now.current.entries.filter((y) => y.id !== e.id), meals: now.current.meals.filter((m) => m.entry !== e.id) }); scr.top(); }} />}
      {!lost && at.v === "recipe" && e && <RecipeView key={e.id} e={e} r={e.ref ? r : null} b={b} change={(x) => change(e.id, x)} onEdit={() => scr.go({ v: "edit", id: e.id })} onWrite={r?.mine ? () => scr.go({ v: "write", id: e.id }) : undefined} onCook={(x) => scr.go({ v: "cook", id: e.id, k: 0, x })} onShop={(k) => void shopFor([e], k)} onPrint={() => void print([e])}
        onPlan={(day) => { put({ meals: [...now.current.meals, { id: newId("m"), day, entry: e.id, text: "" }] }); flash(`On ${fmtDate(day, { weekday: "long" })}.`); }}
        onCopy={r && !r.mine ? async () => { try { const g = await call<OwnGuide<"recipe">>("/api/own-guides", { kind: "recipe", title: r.title, shared: false, data: { ...r.data, photo: /^https:\/\/images\.unsplash\.com\//.test(r.data.photo ?? "") ? r.data.photo : null, basedOn: r.data.basedOn || r.title } }); setRecipes((x) => ({ ...x, [e.id]: { title: g.title, data: g.data, mine: true, shared: false } })); change(e.id, { ref: { type: "own", id: g.id }, photo: g.data.photo }); scr.go({ v: "write", id: e.id }); } catch (x) { setErr(why(x)); } } : undefined} />}
      {!lost && at.v === "cook" && e && (r ? <Cook r={r} k={at.k} x={at.x} timers={timers} go={(k) => scr.swap({ v: "cook", id: e.id, k, x: at.x })} onDone={() => { change(e.id, { made: [...new Set([...e.made, cityToday()])] }); flash("Marked as made today."); scr.back(); }} /> : <p role="status">Getting the recipe...</p>)}
      {printing && createPortal(<PrintBook b={b} es={printing} recipes={recipes} />, document.body)}
    </Shell>
  );
}

// ---------- the recipes ----------
function Home({ b, recipes, loadAll, open, add, look }: { b: Cookbook; recipes: Recipes; loadAll: () => void; open: (id: string) => void; add: () => void; look: () => void }) {
  const [only, setOnly] = useState(""), [find, setFind] = useState(""), [sort, setSort] = useState("mine"), [picked, setPicked] = useState<Entry | null>(null);
  const q = find.trim().toLowerCase(), tags = [...new Set(b.entries.flatMap((e) => e.tags))].slice(0, 12);
  const hit = (e: Entry) => !q || q.split(/[\s,]+/).every((w) => `${e.title} ${e.tags.join(" ")} ${e.note} ${recipes[e.id]?.data.ingredients.join(" ") ?? ""}`.toLowerCase().includes(w));
  const xs = b.entries.filter((e) => hit(e) && (!only || (only === "fave" ? e.fave : only === "new" ? !e.made.length : only.startsWith("#") ? e.tags.includes(only.slice(1)) : e.chapter === only)));
  if (sort === "title") xs.sort((a, c) => a.title.localeCompare(c.title));
  if (sort === "made") xs.sort((a, c) => c.made.length - a.made.length);
  if (sort === "stars") xs.sort((a, c) => (c.stars ?? 0) - (a.stars ?? 0));
  if (sort === "new") xs.reverse();
  const chip = (k: string, l: string) => <button key={k} className={only === k ? "on" : ""} aria-pressed={only === k} onClick={() => setOnly(only === k ? "" : k)}>{l}</button>;
  const card = (e: Entry) => { const p = pic(e), sub = [e.facts, e.made.length ? `made ${e.made.length === 1 ? "once" : `${e.made.length} times`}` : ""].filter(Boolean).join(" · ");
    return b.view === "cards" ? <button key={e.id} onClick={() => open(e.id)}>{p ? <img src={p} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="bb-blank">{e.title}</span>}{(p || e.fave) && <b>{e.fave && <Icon name="heart" size={13} />} {p ? e.title : "Favourite"}</b>}<small>{sub}</small><Stars value={e.stars} /></button>
      : <button key={e.id} onClick={() => open(e.id)}>{p && <img src={p} alt="" loading="lazy" referrerPolicy="no-referrer" />}<span><b>{e.fave && <Icon name="heart" size={13} />} {e.title}</b><small>{sub}</small></span><Stars value={e.stars} /><Icon name="right" size={18} /></button>; };
  const box = b.view === "cards" ? "bb-grid" : "bb-list";
  // In the book's own order it reads like a book: chapter by chapter.
  const byChapter = sort === "mine" && !only && !q && b.chapters.length > 0;
  return (
    <>
      <header className="bb-head"><Cover look={b.look} /><h2 className="jb-big">{b.title}</h2><p>{b.entries.length ? `${b.entries.length} ${b.entries.length === 1 ? "recipe" : "recipes"}${b.chapters.length ? ` in ${b.chapters.length} ${b.chapters.length === 1 ? "chapter" : "chapters"}` : ""}` : "No recipes yet"}</p>{b.about && <p className="bb-about">{b.about}</p>}</header>
      <div className="bb-row"><button className="bb-go solid" onClick={add} disabled={b.entries.length >= MAX_ENTRIES}><Icon name="plus" size={18} /> Add a recipe</button>{xs.length > 1 && <button className="jb-chip" onClick={() => setPicked(xs[Math.floor(Math.random() * xs.length)])}><Icon name="spark" size={16} /> What should I make?</button>}</div>
      {picked && <section className="bb-next" role="status"><small>How about</small><b>{picked.title}</b>{picked.facts && <span>{picked.facts}</span>}<div className="bb-row"><button className="bb-go" onClick={() => open(picked.id)}>Open it</button><button className="bb-ghost" onClick={() => setPicked(xs[Math.floor(Math.random() * xs.length)] ?? null)}>Another</button><button className="bb-ghost" onClick={() => setPicked(null)}>Close</button></div></section>}
      {b.entries.length > 3 && <div className="bb-tools"><input value={find} placeholder="Name or ingredient" aria-label="Find a recipe" onFocus={loadAll} onChange={(e) => setFind(e.target.value)} /><label><span className="sr-only">Order</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="mine">By chapter</option><option value="new">Newest</option><option value="title">A to Z</option><option value="made">Most made</option><option value="stars">Best rated</option></select></label></div>}
      {b.entries.length > 3 && <div className="bb-pills slide">{b.chapters.filter((c) => b.entries.some((e) => e.chapter === c.id)).map((c) => chip(c.id, c.name))}{b.entries.some((e) => e.fave) && chip("fave", "Favourites")}{b.entries.some((e) => !e.made.length) && chip("new", "Not made yet")}{tags.map((t) => chip(`#${t}`, t))}</div>}
      {!b.entries.length && <section className="bb-card"><h3>Put your first recipe in</h3><p>Write one, paste one from a message or a page, save a link to a video, or take one of Lively's.</p>{b.chapters.length > 0 && <p>Chapters so far: {b.chapters.map((c) => c.name).join(", ")}.</p>}<button className="jb-chip" onClick={look}><Icon name="brush" size={16} /> Change the chapters</button></section>}
      {b.entries.length > 0 && !xs.length && <p className="bb-hint">Nothing matches. Try another word.</p>}
      {byChapter ? [...b.chapters, { id: "", name: "Everything else" }].map((c) => { const inIt = xs.filter((e) => (e.chapter ?? "") === c.id); return inIt.length ? <section key={c.id}><h3 className="bb-h">{c.name}</h3><div className={box}>{inIt.map(card)}</div></section> : null; }) : xs.length > 0 && <div className={box}>{xs.map(card)}</div>}
    </>
  );
}

const Chapters = ({ of, value, onPick }: { of: Cookbook["chapters"]; value: string | null; onPick: (c: string | null) => void }) => (of.length ? <div className="field"><label>Chapter</label><div className="bb-pills" role="group" aria-label="Chapter">{of.map((c) => <button key={c.id} type="button" className={value === c.id ? "on" : ""} aria-pressed={value === c.id} onClick={() => onPick(value === c.id ? null : c.id)}>{c.name}</button>)}</div></div> : null);

function Add({ b, onWrite, onPick, onQuick }: { b: Cookbook; onWrite: () => void; onPick: (p: RecipePick, chapter: string | null) => void; onQuick: (title: string, link: string | null, chapter: string | null) => void }) {
  const [picks, setPicks] = useState<{ mine: RecipePick[]; lively: RecipePick[]; shared: RecipePick[] } | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [chapter, setChapter] = useState<string | null>(null), [quick, setQuick] = useState({ title: "", link: "" }), [linking, setLinking] = useState(false);
  useEffect(() => { let gone = false; call("/api/cookbook", undefined, "GET").then((r) => { if (!gone) setPicks(r); }).catch((e) => { if (!gone) setErr(why(e)); }); return () => { gone = true; }; }, []);
  const s = q.trim().toLowerCase(), has = new Set(b.entries.map((e) => e.ref?.id));
  const group = (label: string, xs: RecipePick[]) => { const ys = xs.filter((p) => !s || `${p.title} ${p.by ?? ""}`.toLowerCase().includes(s)); return ys.length ? <section><h3 className="bb-h">{label}</h3><div className="bb-list">{ys.map((p) => <button key={p.id} disabled={has.has(p.id)} onClick={() => onPick(p, chapter)}>{shown(p.photo) && <img src={smallPhoto(p.photo!)} alt="" loading="lazy" referrerPolicy="no-referrer" />}<span><b>{p.title}</b><small>{[has.has(p.id) ? "In this cookbook" : "", p.by ? `@${p.by}` : "", p.facts].filter(Boolean).join(" · ")}</small></span>{!has.has(p.id) && <Icon name="plus" size={18} />}</button>)}</div></section> : null; };
  const link = quick.link.trim(), ok = !link || /^https?:\/\/[^\s.]+\.\S+$/.test(link);
  return (
    <div className="bb-form">
      <div className="bb-row"><button className="bb-go solid" onClick={onWrite}><Icon name="edit" size={18} /> Write or paste one</button><button className="jb-chip" aria-expanded={linking} onClick={() => setLinking(!linking)}><Icon name="link" size={16} /> Save a link or an idea</button></div>
      {linking && <section className="bb-card">
        <div className="field"><label htmlFor="ca-t">What it is</label><input id="ca-t" autoFocus maxLength={100} value={quick.title} placeholder="Gochujang noodles" onChange={(e) => setQuick({ ...quick, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="ca-l">Link (optional)</label><input id="ca-l" inputMode="url" value={quick.link} placeholder="A TikTok, a video or a page" onChange={(e) => setQuick({ ...quick, link: e.target.value })} /></div>
        <button className="bb-go solid" disabled={!quick.title.trim() || !ok} onClick={() => onQuick(quick.title.trim(), link || null, chapter)}>Add it</button>{!ok && <p className="bb-hint">A link starts with https://</p>}
      </section>}
      <Chapters of={b.chapters} value={chapter} onPick={setChapter} />
      {picks && <input value={q} placeholder="Find a recipe" aria-label="Find a recipe to add" onChange={(e) => setQ(e.target.value)} />}
      {err ? <p role="alert">{err}</p> : !picks ? <p className="bb-hint" role="status">Finding recipes...</p> : <>{group("Recipes you wrote", picks.mine)}{group("From Lively", picks.lively)}{group("Shared by members", picks.shared)}</>}
    </div>
  );
}

/** Writing a recipe, or pasting a whole one that gets sorted into its parts. */
function Write({ start, shared = false, guideId, chapters = [], uploads, onSaved }: { start?: { title: string; data: Recipe }; shared?: boolean; guideId?: string; chapters?: Cookbook["chapters"]; uploads: boolean; onSaved: (g: OwnGuide<"recipe">, chapter: string | null) => void }) {
  const d = start?.data;
  const [f, setF] = useState({ title: start?.title ?? "", about: d?.about ?? "", serves: String(d?.serves ?? ""), time: d?.time ?? "", link: d?.link ?? "", ingredients: d?.ingredients.join("\n") ?? "", method: d?.method.join("\n") ?? "", tips: d?.tips ?? "" });
  const [photo, setPhoto] = useState<string | null>(d?.photo ?? null), [chapter, setChapter] = useState<string | null>(null), [pasting, setPasting] = useState(false), [pasted, setPasted] = useState(""), [busy, setBusy] = useState(false), [up, setUp] = useState(false), [err, setErr] = useState("");
  const box = (k: keyof typeof f, label: string, props: Record<string, unknown> = {}, rows = 0) => <div className="field"><label htmlFor={`cw-${k}`}>{label}</label>{rows ? <textarea id={`cw-${k}`} rows={rows} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /> : <input id={`cw-${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} />}</div>;
  function sort() {
    const r = readRecipe(pasted);
    setF({ ...f, title: f.title || r.title, time: f.time || r.time, serves: f.serves || String(r.serves ?? ""), ingredients: r.ingredients.join("\n"), method: r.method.join("\n") });
    setPasting(false);
    setErr(r.ingredients.length && r.method.length ? "" : `We couldn't find the ${r.ingredients.length ? "steps" : "ingredients"}. Add them below.`);
  }
  async function save() {
    setBusy(true);
    setErr("");
    try {
      const body = { kind: "recipe", title: f.title, shared, data: { ...f, ingredients: listRows(f.ingredients), method: listRows(f.method, true), photo, nutrition: d?.nutrition ?? BLANK_NUTRITION, basedOn: d?.basedOn ?? "" } };
      onSaved(await call<OwnGuide<"recipe">>(guideId ? `/api/own-guides/${guideId}` : "/api/own-guides", body, guideId ? "PUT" : "POST"), chapter);
    } catch (e) { setErr(why(e)); setBusy(false); }
  }
  return (
    <div className="bb-form">
      {!start && (pasting ? <section className="bb-card"><div className="field"><label htmlFor="cw-p">Paste the whole recipe</label><textarea id="cw-p" autoFocus rows={8} maxLength={20000} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={"Lentil soup\nServes 4\nIngredients\n1 cup red lentils\n...\nMethod\n1. Fry the onion..."} /></div><div className="bb-row"><button className="bb-go solid" disabled={!pasted.trim()} onClick={sort}>Sort it out for me</button><button className="jb-chip" onClick={() => setPasting(false)}>Never mind</button></div></section>
        : <button className="jb-chip" style={{ alignSelf: "flex-start" }} onClick={() => setPasting(true)}><Icon name="note" size={16} /> Paste a whole recipe</button>)}
      {box("title", "Name", { maxLength: 100, placeholder: "Mom's lentil soup" })}
      <div className="bb-two">{box("serves", "Servings", { inputMode: "numeric", placeholder: "4" })}{box("time", "Time", { maxLength: 60, placeholder: "35 min" })}</div>
      {box("ingredients", "Ingredients, one per line", { placeholder: "2 cups red lentils\n1 onion, diced" }, 7)}
      {box("method", "Steps, one per line", { placeholder: "Fry the onion until soft, about 6 minutes." }, 7)}
      {!start && <Chapters of={chapters} value={chapter} onPick={setChapter} />}
      {uploads && <PickPhoto value={shown(photo)} onChange={setPhoto} onError={setErr} onBusy={setUp} />}
      {box("about", "About it (optional)", { maxLength: 600, placeholder: "Who it's from, when you make it" }, 2)}
      {box("tips", "Tips (optional)", { maxLength: 1000, placeholder: "Swaps, what to serve it with" }, 2)}
      {box("link", "Where it's from (optional)", { inputMode: "url", placeholder: "https://" })}
      {err && <p role="alert">{err}</p>}
      <button className="bb-go solid" disabled={busy || up} onClick={save}>{busy ? "Saving..." : "Save recipe"}</button>
      <p className="bb-hint">{shared ? "This one is shared with other members, so they'll see your changes." : "It's kept with your recipes too, so any of your cookbooks can use it."}</p>
    </div>
  );
}

function EditEntry({ b, e: first, uploads, save, onMove, onRemove }: { b: Cookbook; e: Entry; uploads: boolean; save: (e: Partial<Entry>) => void; onMove: (to: number) => void; onRemove: () => void }) {
  const gone = useRef(false), [err, setErr] = useState(""), [link, setLink] = useState(first.link ?? "");
  const [d, set] = useDraft({ title: first.title, photo: first.photo, chapter: first.chapter, link: first.link, note: first.note, tags: first.tags.join(", ") }, (x) => { if (!gone.current) save({ ...x, title: x.title.trim() || first.title, tags: x.tags.split(",").map((t) => t.trim()).filter(Boolean) }); });
  // Order only means something next to the others in its chapter.
  const peers = b.entries.map((x, k) => ({ x, k })).filter((y) => y.x.chapter === first.chapter), at = peers.findIndex((y) => y.x.id === first.id), own = first.ref !== null;
  return (
    <div className="bb-form">
      {!own && <div className="field"><label htmlFor="ce-t">Name</label><input id="ce-t" maxLength={100} value={d.title} onChange={(e) => set({ title: e.target.value })} /></div>}
      <Chapters of={b.chapters} value={d.chapter} onPick={(chapter) => set({ chapter })} />
      <div className="field"><label htmlFor="ce-g">Tags, with commas between (optional)</label><input id="ce-g" maxLength={260} value={d.tags} placeholder="spicy, vegetarian, date night" onChange={(e) => set({ tags: e.target.value })} /></div>
      <div className="field"><label htmlFor="ce-n">Your notes (optional)</label><textarea id="ce-n" rows={3} maxLength={1500} value={d.note} placeholder="Less salt next time" onChange={(e) => set({ note: e.target.value })} /></div>
      {!own && <div className="field"><label htmlFor="ce-l">Link (optional)</label><input id="ce-l" inputMode="url" value={link} placeholder="https://" onChange={(e) => { setLink(e.target.value); const v = e.target.value.trim(); if (!v || /^https?:\/\/[^\s.]+\.\S+$/.test(v)) set({ link: v || null }); }} /></div>}
      {!own && uploads && <PickPhoto value={shown(d.photo)} onChange={(photo) => set({ photo })} onError={setErr} onBusy={() => {}} />}
      {err && <p role="alert">{err}</p>}
      {peers.length > 1 && <div className="bb-row"><button className="jb-chip" disabled={at <= 0} onClick={() => onMove(peers[at - 1].k)}><Icon name="up" size={14} /> Up</button><button className="jb-chip" disabled={at === peers.length - 1} onClick={() => onMove(peers[at + 1].k)}><Icon name="down" size={14} /> Down</button><small className="bb-hint">{at + 1} of {peers.length} in this chapter</small></div>}
      <Sure ask={first.ref?.type === "own" ? "Take it out? The recipe itself stays with your recipes." : "Take it out of this cookbook?"} onYes={() => { gone.current = true; onRemove(); }}>Take out of this cookbook</Sure>
      <p className="bb-hint">Changes save by themselves.</p>
    </div>
  );
}

const TIMES: [number, string][] = [[0.5, "Half"], [1, "As written"], [2, "Double"], [3, "Triple"]];
function RecipeView({ e, r, b, change, onEdit, onWrite, onCook, onShop, onPrint, onPlan, onCopy }: { e: Entry; /** undefined while it's loading. */ r: OpenRecipe | null | undefined; b: Cookbook; change: (x: Partial<Entry>) => void; onEdit: () => void; onWrite?: () => void; onCook: (k: number) => void; onShop: (k: number) => void; onPrint: () => void; onPlan: (day: string) => void; onCopy?: () => Promise<void> }) {
  const [k, setK] = useState(1), [have, setHave] = useState<Set<number>>(new Set()), [when, setWhen] = useState(false), today = cityToday();
  const d = r?.data, p = shown(d?.photo) ?? shown(e.photo) ?? pic(e), n = d?.nutrition, sums = n ? [n.kcal !== null ? `${n.kcal} calories` : "", n.protein !== null ? `${n.protein} g protein` : "", n.carbs !== null ? `${n.carbs} g carbs` : "", n.fat !== null ? `${n.fat} g fat` : ""].filter(Boolean) : [];
  const mult: [number, string][] = d?.serves ? [...new Set([Math.max(1, Math.round(d.serves / 2)), d.serves, d.serves + 2, d.serves * 2, d.serves * 3])].sort((a, c) => a - c).map((s) => [s / d.serves!, String(s)]) : TIMES;
  const madeToday = e.made.includes(today);
  return (
    <>
      {p && <img className="bb-photo" src={p} alt="" referrerPolicy="no-referrer" />}
      <header className="bb-head"><h2 className="jb-big">{r?.title ?? e.title}</h2><p>{[d?.time ?? "", d?.serves ? `serves ${d.serves}` : "", b.chapters.find((c) => c.id === e.chapter)?.name, ...e.tags].filter(Boolean).join(" · ")}</p>{d?.about && <p className="bb-about">{d.about}</p>}</header>
      <div className="bb-row"><Stars value={e.stars} onChange={(stars) => change({ stars })} /><button className="jb-chip" aria-pressed={e.fave} onClick={() => change({ fave: !e.fave })}><Icon name={e.fave ? "heart" : "heartline"} size={16} /> {e.fave ? "Favourite" : "Add to favourites"}</button></div>
      <div className="bb-row">
        {d && <button className="bb-go solid" onClick={() => onCook(k)}><Icon name="play" size={18} /> Start cooking</button>}
        {e.link && <a className="bb-go solid" href={e.link} target="_blank" rel="noopener noreferrer nofollow"><Icon name="link" size={18} /> Open the link</a>}
        <button className="jb-chip" aria-expanded={when} onClick={() => setWhen(!when)}><Icon name="calendar" size={16} /> Plan it</button>
        {d && <button className="jb-chip" onClick={() => onShop(k)}><Icon name="check" size={16} /> Add to shopping list</button>}
      </div>
      {when && <div className="bb-pills" role="group" aria-label="Pick a day">{Array.from({ length: 7 }, (_, x) => addDays(today, x)).map((day, x) => <button key={day} onClick={() => { onPlan(day); setWhen(false); }}>{x === 0 ? "Today" : x === 1 ? "Tomorrow" : fmtDate(day, { weekday: "long" })}</button>)}</div>}
      {e.ref && r === undefined && <p role="status">Getting the recipe...</p>}
      {e.ref && r === null && <p className="bb-tip">This recipe was deleted, or the person who wrote it stopped sharing it. Your notes and ratings are still here.</p>}
      {d && (
        <>
          <section>
            <h3 className="bb-h">Ingredients</h3>
            <div className="bb-pills" role="group" aria-label={d.serves ? "Servings" : "How much"}>{d.serves && <span className="bb-lead">Serves</span>}{mult.map(([x, l]) => <button key={l} className={k === x ? "on" : ""} aria-pressed={k === x} onClick={() => setK(x)}>{l}</button>)}</div>
            <div className="bb-checks">{d.ingredients.map((x, i) => <label key={i} className={have.has(i) ? "done" : ""}><input type="checkbox" checked={have.has(i)} onChange={() => { const s = new Set(have); if (s.has(i)) s.delete(i); else s.add(i); setHave(s); }} /> <span>{scaleLine(x, k)}</span></label>)}</div>
          </section>
          <section><h3 className="bb-h">Steps</h3>{k !== 1 && <p className="bb-hint">Any amounts in the steps are for the recipe as written. Pans and cooking times may change too.</p>}<ol className="bb-steps">{d.method.map((x, i) => <li key={i}>{x}</li>)}</ol></section>
          {d.tips && <section><h3 className="bb-h">Tips</h3><p className="bb-about">{d.tips}</p></section>}
          {sums.length > 0 && <p className="bb-hint">Per serving: {sums.join(", ")}</p>}
          {(d.basedOn || d.link) && <p className="bb-hint">{d.basedOn && `Based on ${d.basedOn}. `}{d.link && <a href={d.link} target="_blank" rel="noopener noreferrer nofollow">Where it came from</a>}</p>}
        </>
      )}
      <section><h3 className="bb-h">Your notes</h3>{e.note ? <p className="bb-about">{e.note}</p> : <p className="bb-hint">What you'd change, who liked it, what went with it.</p>}<button className="jb-chip" onClick={onEdit}><Icon name="edit" size={16} /> Notes, chapter and tags</button></section>
      <section><h3 className="bb-h">{e.made.length ? `Made ${e.made.length === 1 ? "once" : `${e.made.length} times`}` : "Not made yet"}</h3>{e.made.length > 0 && <p className="bb-hint">{[...e.made].reverse().slice(0, 6).map((x) => fmtDate(x, { month: "short", day: "numeric", year: "numeric" })).join(", ")}</p>}<button className="jb-chip" aria-pressed={madeToday} onClick={() => change({ made: madeToday ? e.made.filter((x) => x !== today) : [...e.made, today] })}><Icon name="check" size={16} /> {madeToday ? "Made it today" : "I made this today"}</button></section>
      <div className="bb-row">{onWrite && <button className="jb-chip" onClick={onWrite}><Icon name="edit" size={16} /> Edit the recipe</button>}{onCopy && <button className="jb-chip" onClick={() => void onCopy()}><Icon name="copy" size={16} /> Make my own version</button>}{d && <button className="jb-chip" onClick={onPrint}><Icon name="note" size={16} /> Print</button>}</div>
    </>
  );
}

// ---------- cooking ----------
function Cook({ r, k, x, timers, go, onDone }: { r: OpenRecipe; k: number; x: number; timers: ReturnType<typeof useTimers>; go: (k: number) => void; onDone: () => void }) {
  const [all, setAll] = useState(false), d = r.data, n = d.method.length, at = Math.min(k, n - 1), step = d.method[at], uses = usedIn(step, d.ingredients);
  useAwake(true);
  return (
    <div className="bb-cook">
      <div className="bb-goal"><span className="jb-bar"><i style={{ width: `${((at + 1) / n) * 100}%` }} /></span><small>Step {at + 1} of {n}</small></div>
      <p className="bb-step" aria-live="polite">{step}</p>
      <div className="bb-row">{timersIn(step).map((t) => <button key={t.secs} className="bb-go solid" onClick={() => timers.start(`s${at}-${t.secs}`, `Step ${at + 1}: ${t.label}`, t.secs)}><Icon name="clock" size={18} /> Start {t.label}</button>)}</div>
      {uses.length > 0 && !all && <section><small>For this step</small><ul>{uses.map((u) => <li key={u}>{scaleLine(u, x)}</li>)}</ul></section>}
      <button className="bb-link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Hide the ingredients" : "All the ingredients"}</button>
      {all && <ul>{d.ingredients.map((u) => <li key={u}>{scaleLine(u, x)}</li>)}</ul>}
      <div className="bb-turn"><button className="jb-chip" disabled={at === 0} onClick={() => go(at - 1)}><Icon name="left" size={18} /> Back</button>{at < n - 1 ? <button className="bb-go solid" onClick={() => go(at + 1)}>Next <Icon name="right" size={18} /></button> : <button className="bb-go solid" onClick={onDone}><Icon name="check" size={18} /> I made it</button>}</div>
      <p className="bb-hint">Your screen stays on while this is open. Keep Lively open to hear a timer.</p>
    </div>
  );
}

// ---------- the week ----------
function Meals({ b, put, open, shop, addNew }: { b: Cookbook; put: (x: Partial<Cookbook>) => void; open: (id: string) => void; shop: (es: Entry[]) => void; addNew: (day: string) => void }) {
  const today = cityToday(), [week, setWeek] = useState(mondayOf(today)), [adding, setAdding] = useState<string | null>(null), [q, setQ] = useState("");
  const days = Array.from({ length: 7 }, (_, n) => addDays(week, n)), inWeek = b.meals.filter((m) => m.day >= days[0] && m.day <= days[6]);
  const es = inWeek.flatMap((m) => b.entries.find((e) => e.id === m.entry) ?? []), s = q.trim().toLowerCase();
  const add = (day: string, x: { entry: string | null; text: string }) => { put({ meals: [...b.meals, { id: newId("m"), day, ...x }] }); setAdding(null); setQ(""); };
  const before = b.meals.filter((m) => m.day >= addDays(week, -7) && m.day < week);
  const later = week === mondayOf(today) ? inWeek.filter((m) => m.day >= today && m.entry).flatMap((m) => b.entries.find((e) => e.id === m.entry) ?? []) : es;
  return (
    <>
      <div className="jb-when"><button className="jb-ico" aria-label="Week before" onClick={() => setWeek(addDays(week, -7))}><Icon name="left" size={20} /></button><div><h2 className="jb-big">{week === mondayOf(today) ? "This week" : week === addDays(mondayOf(today), 7) ? "Next week" : `Week of ${fmtDate(week, { month: "short", day: "numeric" })}`}</h2><small>{fmtDate(days[0], { month: "short", day: "numeric" })} to {fmtDate(days[6], { month: "short", day: "numeric" })}</small></div><button className="jb-ico" aria-label="Week after" onClick={() => setWeek(addDays(week, 7))}><Icon name="right" size={20} /></button></div>
      <div className="bb-meals">
        {days.map((d) => (
          <section key={d} className={d === today ? "now" : ""}>
            <div><b>{fmtDate(d, { weekday: "short" })}</b><small>{fmtDate(d, { day: "numeric" })}</small></div>
            <div>
              {b.meals.filter((m) => m.day === d).map((m) => { const e = b.entries.find((x) => x.id === m.entry); return <span key={m.id} className="bb-meal">{e ? <button onClick={() => open(e.id)}>{pic(e) && <img src={pic(e)!} alt="" loading="lazy" referrerPolicy="no-referrer" />}<b>{e.title}</b></button> : <b>{m.text}</b>}<button className="jb-ico" aria-label={`Take ${e?.title ?? m.text} off ${fmtDate(d, { weekday: "long" })}`} onClick={() => put({ meals: b.meals.filter((x) => x.id !== m.id) })}><Icon name="x" size={14} /></button></span>; })}
              {adding === d ? (
                <div className="bb-picker"><div className="bb-row nowrap"><input autoFocus value={q} maxLength={100} placeholder="A recipe, or anything: leftovers, eating out" aria-label={`What's on ${fmtDate(d, { weekday: "long" })}`} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && q.trim()) { e.preventDefault(); add(d, { entry: null, text: q.trim() }); } }} /><button className="jb-chip" onClick={() => { setAdding(null); setQ(""); }}>Close</button></div>
                  <div className="bb-list tight">{q.trim() && <button onClick={() => add(d, { entry: null, text: q.trim() })}><Icon name="plus" size={16} /><span><b>{q.trim()}</b><small>Just write it down</small></span></button>}{b.entries.filter((e) => !s || `${e.title} ${e.tags.join(" ")}`.toLowerCase().includes(s)).slice(0, 40).map((e) => <button key={e.id} onClick={() => add(d, { entry: e.id, text: "" })}><Icon name="plus" size={16} /><span><b>{e.title}</b><small>{e.facts}</small></span></button>)}<button onClick={() => addNew(d)}><Icon name="search" size={16} /><span><b>Find a new recipe</b><small>Yours, Lively's or a member's</small></span></button></div></div>
              ) : <button className="bb-link" onClick={() => { setAdding(d); setQ(""); }}>Add</button>}
            </div>
          </section>
        ))}
      </div>
      <div className="bb-row">{later.some((e) => e.ref) && <button className="bb-go solid" onClick={() => shop(later)}><Icon name="check" size={18} /> Make the shopping list</button>}{!inWeek.length && before.length > 0 && <button className="jb-chip" onClick={() => put({ meals: [...b.meals, ...before.map((m) => ({ ...m, id: newId("m"), day: addDays(m.day, 7) }))] })}><Icon name="copy" size={16} /> Same as the week before</button>}</div>
      {later.some((e) => e.ref) && <p className="bb-hint">Adds the ingredients for {week === mondayOf(today) ? "today onward" : "this week"}. The same thing in two recipes is added together.</p>}
    </>
  );
}

function Shop({ b, put, flash }: { b: Cookbook; put: (x: Partial<Cookbook>) => void; flash: (s: string) => void }) {
  const [typed, setTyped] = useState(""), [edit, setEdit] = useState<string | null>(null), left = b.shop.filter((s) => !s.done);
  const text = (Object.keys(AISLES) as Aisle[]).flatMap((a) => { const xs = left.filter((s) => s.aisle === a); return xs.length ? [`${AISLES[a]}:`, ...xs.map((s) => `- ${s.text}`), ""] : []; }).join("\n").trim();
  async function send() {
    try { if (navigator.share) await navigator.share({ title: "Shopping list", text }); else { await navigator.clipboard.writeText(text); flash("Copied. Paste it anywhere."); } } catch (e) { if ((e as Error).name !== "AbortError") flash("That didn't work. Try again."); }
  }
  const change = (id: string, x: Partial<Cookbook["shop"][number]>) => put({ shop: b.shop.map((s) => (s.id === id ? { ...s, ...x } : s)) });
  return (
    <>
      <header className="bb-head"><h2 className="jb-big">Shopping</h2><p>{b.shop.length ? `${left.length} left to get` : "Nothing on it yet"}</p></header>
      <form className="bb-row nowrap" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) put({ shop: addToShop(b.shop, typed.split(/\n|,(?!\d)/)) }); setTyped(""); }}><input value={typed} maxLength={400} placeholder="Milk, eggs, coffee" aria-label="Add to the shopping list" onChange={(e) => setTyped(e.target.value)} /><button className="bb-go solid" disabled={!typed.trim()}>Add</button></form>
      {!b.shop.length && <p className="bb-hint">Open a recipe and press Add to shopping list, or plan your week and add it all at once. The list sorts itself by aisle.</p>}
      {(Object.keys(AISLES) as Aisle[]).map((a) => { const xs = left.filter((s) => s.aisle === a); return xs.length ? (
        <section key={a}><h3 className="bb-h">{AISLES[a]}</h3><div className="bb-checks">{xs.map((s) => edit === s.id ? (
          <div key={s.id} className="bb-shopedit"><input autoFocus defaultValue={s.text} maxLength={160} aria-label="Change it" onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== s.text) change(s.id, { text: t }); }} onKeyDown={(e) => { if (e.key === "Enter") { (e.target as HTMLInputElement).blur(); setEdit(null); } }} /><select aria-label="Aisle" value={s.aisle} onChange={(e) => change(s.id, { aisle: e.target.value as Aisle })}>{(Object.keys(AISLES) as Aisle[]).map((x) => <option key={x} value={x}>{AISLES[x]}</option>)}</select><button className="jb-chip" onClick={() => setEdit(null)}>Done</button><button className="jb-ico" aria-label={`Remove ${s.text}`} onClick={() => put({ shop: b.shop.filter((x) => x.id !== s.id) })}><Icon name="trash" size={16} /></button></div>
        ) : <span key={s.id} className="bb-shop"><label><input type="checkbox" checked={false} onChange={() => change(s.id, { done: true })} /> <span>{s.text}</span></label><button className="jb-ico" aria-label={`Change ${s.text}`} onClick={() => setEdit(s.id)}><Icon name="edit" size={14} /></button></span>)}</div></section>) : null; })}
      {b.shop.some((s) => s.done) && <section><h3 className="bb-h">Got it</h3><div className="bb-checks">{b.shop.filter((s) => s.done).map((s) => <label key={s.id} className="done"><input type="checkbox" checked onChange={() => change(s.id, { done: false })} /> <span>{s.text}</span></label>)}</div></section>}
      {b.shop.length > 0 && <div className="bb-row">{left.length > 0 && <button className="jb-chip" onClick={() => void send()}><Icon name="share" size={16} /> Send the list</button>}{b.shop.some((s) => s.done) && <button className="jb-chip" onClick={() => put({ shop: left })}>Clear what I got</button>}{left.length > 0 && <Sure ask="Empty the whole list?" onYes={() => put({ shop: [] })} className="jb-chip">Start over</Sure>}</div>}
    </>
  );
}

function Customize({ b, put, print, uploads, together, mine, shared, onShared, onRemove }: { b: Cookbook; put: (x: Partial<Cookbook>) => void; print: () => void; uploads: boolean; together: boolean; mine: boolean; shared: boolean; onShared: (on: boolean) => void; onRemove: () => Promise<void> }) {
  const [d, set] = useDraft({ title: b.title, about: b.about, chapters: b.chapters }, (v) => put({ ...v, chapters: v.chapters.map((c) => (c.name.trim() ? c : { ...c, name: b.chapters.find((x) => x.id === c.id)?.name ?? "" })).filter((c) => c.name.trim()) }));
  return (
    <div className="bb-form">
      <div className="field"><label>Chapters</label>
        <div className="bb-edits">{d.chapters.map((c, k) => <div key={c.id} className="bb-row nowrap"><input value={c.name} maxLength={40} placeholder="e.g. Soups" aria-label="Chapter name" onChange={(e) => set({ chapters: d.chapters.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })} /><button className="jb-ico" aria-label={`Move ${c.name} up`} disabled={k === 0} onClick={() => set({ chapters: shift(d.chapters, k, k - 1) })}><Icon name="up" size={14} /></button><button className="jb-ico" aria-label={`Move ${c.name} down`} disabled={k === d.chapters.length - 1} onClick={() => set({ chapters: shift(d.chapters, k, k + 1) })}><Icon name="down" size={14} /></button><button className="jb-ico" aria-label={`Remove ${c.name}`} onClick={() => set({ chapters: d.chapters.filter((x) => x.id !== c.id) })}><Icon name="x" size={14} /></button></div>)}</div>
        {d.chapters.length < MAX_CHAPTERS && <button className="jb-chip" onClick={() => set({ chapters: [...d.chapters, { id: newId("c"), name: "" }] })}><Icon name="plus" size={16} /> Add a chapter</button>}
        <small className="bb-hint">Taking a chapter out keeps its recipes.</small>
      </div>
      <div className="field"><label>Show recipes as</label><div className="bb-pills" role="group" aria-label="Show recipes as">{([["cards", "Photos"], ["list", "List"]] as const).map(([v, l]) => <button key={v} className={b.view === v ? "on" : ""} aria-pressed={b.view === v} onClick={() => put({ view: v })}>{l}</button>)}</div></div>
      <LookFields title={d.title} about={d.about} look={b.look} what="cookbook" onTitle={(title) => set({ title })} onAbout={(about) => set({ about })} onLook={(look) => put({ look })} {...{ uploads, together, mine, shared, onShared }} />
      {together && <p className="bb-hint">Friends with this cookbook can open the recipes you put in it, even ones you haven't shared anywhere else. Only you can change what you wrote.</p>}
      {b.entries.length > 0 && <div className="field"><label>On paper</label><button className="jb-chip" onClick={print}><Icon name="note" size={16} /> Print the whole cookbook, or save it as a PDF</button></div>}
      {mine && <Sure ask="Delete this cookbook? Recipes you wrote stay with your recipes." onYes={() => void onRemove()}>Delete this cookbook</Sure>}
    </div>
  );
}

/** The book on paper. Only there while it prints. */
function PrintBook({ b, es, recipes }: { b: Cookbook; es: Entry[]; recipes: Recipes }) {
  const chapters = [...b.chapters, { id: "", name: b.chapters.length ? "Everything else" : "" }].map((c) => ({ c, xs: es.filter((e) => (e.chapter ?? "") === c.id) })).filter((x) => x.xs.length), whole = es.length > 1;
  return (
    <div className="bb-print">
      {whole && <section className="bb-pcover">{shown(b.look.cover) && <img src={b.look.cover!} alt="" />}<h1>{b.title}</h1>{b.about && <p>{b.about}</p>}{chapters.map(({ c, xs }) => <div key={c.id}>{c.name && <b>{c.name}</b>}{xs.map((e) => <p key={e.id}>{e.title}</p>)}</div>)}</section>}
      {chapters.flatMap(({ xs }) => xs).map((e) => { const d = recipes[e.id]?.data; return <article key={e.id}><h2>{e.title}</h2>{d ? <><p>{[d.time, d.serves ? `Serves ${d.serves}` : ""].filter(Boolean).join(" · ")}</p>{d.about && <p>{d.about}</p>}<h3>Ingredients</h3><ul>{d.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul><h3>Steps</h3><ol>{d.method.map((x, i) => <li key={i}>{x}</li>)}</ol>{d.tips && <><h3>Tips</h3><p>{d.tips}</p></>}</> : e.link && <p>{e.link}</p>}{e.note && <><h3>Notes</h3><p>{e.note}</p></>}</article>; })}
    </div>
  );
}
