"use client";
// Your own kind of list, open: things with photos, links, stars and whatever details you decide to keep.
import { useRef, useState } from "react";
import Icon from "../../Icon";
import { cityToday } from "@/lib/dates";
import { smallPhoto } from "@/lib/photoSize";
import { youtubeId } from "@/lib/boardPieces";
import { move as shift, newId, shown } from "@/lib/bookKinds";
import { FIELD_TYPES, MAX_FIELDS, MAX_STATUSES, MAX_THINGS, SORTS, VIEWS, arranged, cleanValue, newThing, sayValue, totals, type Collection, type Field, type FieldType, type Sort, type Thing, type View } from "@/lib/collectionKinds";
import { Cover, LookFields, Num, PickPhoto, Shell, Stars, Sure, useDraft, useScreens, type BookProps } from "./shared";

type Screen = { v: "home" | "look" } | { v: "thing" | "edit"; id: string };
export default function CollectionBook({ data: c, onChange, mine, together, shared, onShared, follow, uploads, error, onRemove, onClose }: BookProps<Collection>) {
  const scr = useScreens<Screen>({ v: "home" }), at = scr.at, now = useRef(c);
  now.current = c;
  const put = (x: Partial<Collection>) => onChange({ ...now.current, ...x });
  const t = "id" in at ? c.items.find((x) => x.id === at.id) : undefined, home = at.v === "home" || (at.v !== "look" && !t);
  const change = (id: string, x: Partial<Thing>) => put({ items: now.current.items.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  return (
    <Shell look={c.look} follow={follow} label={c.title} name={home ? "" : at.v === "look" ? "Customize" : at.v === "edit" ? "Edit" : t!.title} onBack={home ? undefined : scr.back} onClose={onClose} error={error}
      actions={home ? <button className="jb-ico" aria-label="Customize" onClick={() => scr.go({ v: "look" })}><Icon name="brush" size={20} /></button> : at.v === "thing" ? <button className="jb-ico" aria-label="Edit" onClick={() => scr.go({ v: "edit", id: t!.id })}><Icon name="edit" size={20} /></button> : undefined}>
      {home && <Home c={c} put={put} open={(id) => scr.go({ v: "thing", id })} look={() => scr.go({ v: "look" })} />}
      {!home && at.v === "look" && <Customize c={c} put={put} {...{ uploads, together, mine, shared, onShared, onRemove }} />}
      {!home && at.v === "thing" && t && <ThingView c={c} t={t} change={(x) => change(t.id, x)} onEdit={() => scr.go({ v: "edit", id: t.id })} />}
      {!home && at.v === "edit" && t && <EditThing key={t.id} c={c} t={t} uploads={uploads} save={(x) => change(t.id, x)} at={c.items.indexOf(t)} onMove={(to) => put({ items: shift(now.current.items, now.current.items.findIndex((x) => x.id === t.id), to) })} onRemove={() => { put({ items: now.current.items.filter((x) => x.id !== t.id) }); scr.top(); }} />}
    </Shell>
  );
}
const facts = (c: Collection, t: Thing) => c.fields.map((f) => sayValue(f, t.values[f.id])).filter(Boolean).slice(0, 3).join(" · ");
const pic = (t: Thing) => { const p = shown(t.photo); if (p) return smallPhoto(p); const yt = t.link ? youtubeId(t.link) : null; return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null; };

function Home({ c, put, open, look }: { c: Collection; put: (x: Partial<Collection>) => void; open: (id: string) => void; look: () => void }) {
  const [typed, setTyped] = useState(""), [status, setStatus] = useState<string | null>(null), [find, setFind] = useState(""), [picked, setPicked] = useState<Thing | null>(null);
  const items = arranged(c, status, find), sums = totals(c, items), full = c.items.length >= MAX_THINGS;
  const says = (t: Thing) => c.statuses.find((s) => s.id === t.status)?.name;
  function add() {
    // Several lines at once become several things.
    const names = typed.split("\n").map((x) => x.replace(/^\s*(?:[-•*]|\d{1,3}[.)])\s+/, "").trim()).filter(Boolean).slice(0, MAX_THINGS - c.items.length);
    if (!names.length) return;
    put({ items: [...c.items, ...names.map((n) => { const link = /^https?:\/\/\S+$/.test(n) ? n : null; let host = ""; try { host = link ? new URL(link).hostname.replace(/^www\./, "") : ""; } catch { /* not a link */ } return newThing(host || n.slice(0, 120), { link, status: status ?? c.statuses[0]?.id ?? null }); })] });
    setTyped("");
    setFind("");
  }
  const row = (t: Thing, k: number) => <button key={t.id} onClick={() => open(t.id)}>{c.view === "ranked" ? <em>{k + 1}</em> : null}{pic(t) && <img src={pic(t)!} alt="" loading="lazy" referrerPolicy="no-referrer" />}<span><b>{t.title}</b><small>{[c.view === "groups" ? "" : says(t), facts(c, t)].filter(Boolean).join(" · ")}</small></span>{c.stars && <Stars value={t.stars} />}<Icon name="right" size={18} /></button>;
  const groups = c.view === "groups" ? [...c.statuses, { id: "", name: "Not sorted yet" }].map((s) => ({ s, xs: items.filter((t) => (t.status ?? "") === s.id) })).filter((g) => g.xs.length || (g.s.id && !status && !find)) : [];
  return (
    <>
      <header className="bb-head"><Cover look={c.look} /><h2 className="jb-big">{c.title}</h2><p>{[c.items.length ? `${c.items.length} ${c.items.length === 1 ? "thing" : "things"}` : "Nothing in it yet", ...c.statuses.map((s) => { const n = c.items.filter((t) => t.status === s.id).length; return n ? `${n} ${s.name.toLowerCase()}` : ""; })].filter(Boolean).slice(0, 4).join(" · ")}</p>{c.about && <p className="bb-about">{c.about}</p>}</header>
      {!full && <form className="bb-row nowrap" onSubmit={(e) => { e.preventDefault(); add(); }}><textarea className="bb-addbox" rows={Math.min(6, typed.split("\n").length)} value={typed} maxLength={6000} aria-label="Add to the list" placeholder="Add a name or a link" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(); } }} /><button className="bb-go solid" disabled={!typed.trim()}>Add</button></form>}
      {(c.statuses.length > 0 && c.view !== "groups") && c.items.length > 0 && <div className="bb-pills slide"><button className={status ? "" : "on"} aria-pressed={!status} onClick={() => setStatus(null)}>All</button>{c.statuses.map((s) => <button key={s.id} className={status === s.id ? "on" : ""} aria-pressed={status === s.id} onClick={() => setStatus(status === s.id ? null : s.id)}>{s.name}</button>)}</div>}
      {c.items.length > 1 && (
        <div className="bb-tools">
          <label><span className="sr-only">Show as</span><select value={c.view} onChange={(e) => put({ view: e.target.value as View })}>{(Object.keys(VIEWS) as View[]).filter((v) => v !== "groups" || c.statuses.length).map((v) => <option key={v} value={v}>{VIEWS[v]}</option>)}</select></label>
          {c.view !== "ranked" && <label><span className="sr-only">Order</span><select value={c.sort} onChange={(e) => put({ sort: e.target.value as Sort })}>{(Object.keys(SORTS) as Sort[]).filter((s) => s !== "stars" || c.stars).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}</select></label>}
          {items.length > 1 && <button className="jb-chip" onClick={() => setPicked(items[Math.floor(Math.random() * items.length)])}><Icon name="spark" size={16} /> Pick one for me</button>}
          {c.items.length > 8 && <input value={find} placeholder="Find" aria-label="Find in this list" onChange={(e) => setFind(e.target.value)} />}
        </div>
      )}
      {picked && <section className="bb-next" role="status"><small>How about</small><b>{picked.title}</b>{facts(c, picked) && <span>{facts(c, picked)}</span>}<div className="bb-row"><button className="bb-go" onClick={() => open(picked.id)}>Open it</button><button className="bb-ghost" onClick={() => setPicked(items[Math.floor(Math.random() * items.length)])}>Another</button><button className="bb-ghost" onClick={() => setPicked(null)}>Close</button></div></section>}
      {!c.items.length && <section className="bb-card"><h3>Add your first few</h3><p>Type a name and press Add, or paste a whole list with one on each line. Open one to give it a photo, a link{c.fields.length ? `, ${c.fields.slice(0, 2).map((f) => f.name.toLowerCase()).join(", ")}` : ""} or a note.</p><button className="jb-chip" onClick={look}><Icon name="brush" size={16} /> Choose what to keep track of</button></section>}
      {c.items.length > 0 && !items.length && <p className="bb-hint">Nothing here. {find ? "Try another word." : "Open something to change where it's at."}</p>}
      {c.view === "cards" ? <div className="bb-grid">{items.map((t) => <button key={t.id} onClick={() => open(t.id)}>{pic(t) ? <img src={pic(t)!} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="bb-blank">{t.title}</span>}{pic(t) && <b>{t.title}</b>}<small>{[says(t), facts(c, t)].filter(Boolean).join(" · ")}</small>{c.stars && <Stars value={t.stars} />}</button>)}</div>
        : c.view === "groups" ? groups.map(({ s, xs }) => <section key={s.id}><h3 className="bb-h">{s.name} <small>{xs.length || ""}</small></h3>{xs.length ? <div className="bb-list">{xs.map(row)}</div> : <p className="bb-hint">Nothing yet</p>}</section>)
        : items.length > 0 && <div className="bb-list">{items.map(row)}</div>}
      {sums.length > 0 && <p className="bb-total">{sums.map((s) => <span key={s.name}>{s.name} adds up to <b>{s.total}</b></span>)}</p>}
    </>
  );
}

function ThingView({ c, t, change, onEdit }: { c: Collection; t: Thing; change: (x: Partial<Thing>) => void; onEdit: () => void }) {
  const big = shown(t.photo) ?? pic(t), rows = c.fields.filter((f) => t.values[f.id] !== undefined && f.type !== "tick"), ticks = c.fields.filter((f) => f.type === "tick");
  return (
    <>
      {big && <img className="bb-photo" src={big} alt="" referrerPolicy="no-referrer" />}
      <header className="bb-head"><h2 className="jb-big">{t.title}</h2></header>
      {c.statuses.length > 0 && <div className="bb-pills" role="group" aria-label="Where it's at">{c.statuses.map((s) => <button key={s.id} className={t.status === s.id ? "on" : ""} aria-pressed={t.status === s.id} onClick={() => change({ status: t.status === s.id ? null : s.id })}>{s.name}</button>)}</div>}
      {c.stars && <Stars value={t.stars} onChange={(stars) => change({ stars })} />}
      {rows.length > 0 && <div className="bb-rows">{rows.map((f) => <div key={f.id}><span>{f.name}</span><b>{f.type === "number" ? Number(t.values[f.id]).toLocaleString("en-CA") : sayValue(f, t.values[f.id])}</b></div>)}</div>}
      {ticks.map((f) => <label key={f.id} className="tick"><input type="checkbox" checked={t.values[f.id] === true} onChange={(e) => { const values = { ...t.values }; if (e.target.checked) values[f.id] = true; else delete values[f.id]; change({ values }); }} /> <span>{f.name}</span></label>)}
      {t.note && <p className="bb-about">{t.note}</p>}
      <div className="bb-row">{t.link && <a className="jb-chip" href={t.link} target="_blank" rel="noopener noreferrer nofollow"><Icon name="link" size={16} /> Open the link</a>}<button className="jb-chip" onClick={onEdit}><Icon name="edit" size={16} /> Edit</button></div>
    </>
  );
}
function EditThing({ c, t, uploads, save, at, onMove, onRemove }: { c: Collection; t: Thing; uploads: boolean; save: (x: Thing) => void; at: number; onMove: (to: number) => void; onRemove: () => void }) {
  const gone = useRef(false), [err, setErr] = useState(""), [link, setLink] = useState(t.link ?? "");
  const [d, set] = useDraft(t, (x) => { if (!gone.current && x.title.trim()) save(x); });
  const val = (f: Field, v: string | number | boolean | null) => { const values = { ...d.values }; if (v === null || v === "" || v === false) delete values[f.id]; else values[f.id] = v; set({ values }); };
  return (
    <div className="bb-form">
      <div className="field"><label htmlFor="ct-n">Name</label><input id="ct-n" maxLength={120} value={d.title} onChange={(e) => set({ title: e.target.value })} /></div>
      {uploads && <PickPhoto value={shown(d.photo)} onChange={(photo) => set({ photo })} onError={setErr} onBusy={() => {}} />}
      {c.fields.map((f) => (
        <div key={f.id} className="field"><label htmlFor={`ct-${f.id}`}>{f.name}</label>
          {f.type === "choice" ? <div className="bb-pills" role="group" aria-label={f.name}>{[...new Set([...f.options, ...(d.values[f.id] ? [String(d.values[f.id])] : [])])].map((o) => <button key={o} className={d.values[f.id] === o ? "on" : ""} aria-pressed={d.values[f.id] === o} onClick={() => val(f, d.values[f.id] === o ? null : o)}>{o}</button>)}</div>
            : f.type === "tick" ? <label className="tick"><input id={`ct-${f.id}`} type="checkbox" checked={d.values[f.id] === true} onChange={(e) => val(f, e.target.checked)} /> <span>Yes</span></label>
            : f.type === "date" ? <div className="bb-row nowrap"><input id={`ct-${f.id}`} type="date" value={String(d.values[f.id] ?? "")} onChange={(e) => val(f, e.target.value)} /><button className="jb-chip" onClick={() => val(f, cityToday())}>Today</button></div>
            : f.type === "text" ? <input id={`ct-${f.id}`} maxLength={200} value={String(d.values[f.id] ?? "")} onChange={(e) => val(f, e.target.value)} />
            : <Num wide label={f.name} hint={f.type === "money" ? "$" : ""} value={typeof d.values[f.id] === "number" ? (d.values[f.id] as number) : null} onChange={(n) => val(f, n)} read={(s) => { const n = Number(s.replace(/[$\s]|,(?=\d{3})/g, "").replace(",", ".")); return s.trim() && Number.isFinite(n) && n >= 0 ? n : null; }} />}
        </div>
      ))}
      <div className="field"><label htmlFor="ct-l">Link (optional)</label><input id="ct-l" inputMode="url" value={link} placeholder="https://" onChange={(e) => { setLink(e.target.value); const v = e.target.value.trim(); if (!v || /^https?:\/\/[^\s.]+\.\S+$/.test(v)) set({ link: v || null }); }} />{link.trim() && !/^https?:\/\/[^\s.]+\.\S+$/.test(link.trim()) && <small className="bb-hint">A link starts with https://</small>}</div>
      <div className="field"><label htmlFor="ct-o">Note (optional)</label><textarea id="ct-o" rows={3} maxLength={2000} value={d.note} onChange={(e) => set({ note: e.target.value })} /></div>
      {err && <p className="small" role="alert">{err}</p>}
      <div className="bb-row"><button className="jb-chip" disabled={at === 0} onClick={() => onMove(0)}>To the top</button><button className="jb-chip" disabled={at === 0} onClick={() => onMove(at - 1)}><Icon name="up" size={14} /> Up</button><button className="jb-chip" disabled={at === c.items.length - 1} onClick={() => onMove(at + 1)}><Icon name="down" size={14} /> Down</button><small className="bb-hint">{at + 1} of {c.items.length}</small></div>
      <Sure ask={`Delete ${t.title}?`} onYes={() => { gone.current = true; onRemove(); }}>Delete this</Sure>
      <p className="bb-hint">Changes save by themselves.</p>
    </div>
  );
}

/** One whose name is being retyped keeps its old name for now, so what's filled in under it isn't lost. */
const named = <T extends { id: string; name: string }>(xs: T[], was: T[]) => xs.map((x) => (x.name.trim() ? x : { ...x, name: was.find((y) => y.id === x.id)?.name ?? "" })).filter((x) => x.name.trim());
function Customize({ c, put, uploads, together, mine, shared, onShared, onRemove }: { c: Collection; put: (x: Partial<Collection>) => void; uploads: boolean; together: boolean; mine: boolean; shared: boolean; onShared: (on: boolean) => void; onRemove: () => Promise<void> }) {
  const [d, set] = useDraft({ title: c.title, about: c.about, fields: c.fields, statuses: c.statuses }, (v) => put({ ...v, fields: named(v.fields, c.fields), statuses: named(v.statuses, c.statuses) }));
  const [opts, setOpts] = useState<Record<string, string>>({});
  const field = (id: string, x: Partial<Field>) => set({ fields: d.fields.map((f) => (f.id === id ? { ...f, ...x } : f)) });
  return (
    <div className="bb-form">
      <div className="field"><label>Details to keep on each one</label>
        <div className="bb-edits">{d.fields.map((f, k) => (
          <section key={f.id} className="bb-field">
            <div className="bb-row nowrap"><input value={f.name} maxLength={30} placeholder="e.g. Author, Price, Size" aria-label="Detail name" onChange={(e) => field(f.id, { name: e.target.value })} /><select aria-label={`What ${f.name || "this"} is`} value={f.type} onChange={(e) => { const next = { ...f, type: e.target.value as FieldType }, lost = c.items.filter((t) => t.values[f.id] !== undefined && cleanValue(next, t.values[f.id]) === null).length; if (!lost || window.confirm(`${lost} of these won't fit as ${FIELD_TYPES[next.type].toLowerCase()} and will be emptied. Change it anyway?`)) field(f.id, next); }}>{(Object.keys(FIELD_TYPES) as FieldType[]).map((t) => <option key={t} value={t}>{FIELD_TYPES[t]}</option>)}</select>
              <button className="jb-ico" aria-label={`Move ${f.name} up`} disabled={k === 0} onClick={() => set({ fields: shift(d.fields, k, k - 1) })}><Icon name="up" size={14} /></button><button className="jb-ico" aria-label={`Remove ${f.name}`} onClick={() => { const used = c.items.filter((t) => t.values[f.id] !== undefined).length; if (!used || window.confirm(`Remove ${f.name}? It's filled in on ${used} ${used === 1 ? "thing" : "things"}, and that goes too.`)) set({ fields: d.fields.filter((x) => x.id !== f.id) }); }}><Icon name="x" size={14} /></button></div>
            {f.type === "choice" && <input value={opts[f.id] ?? f.options.join(", ")} maxLength={600} placeholder="Small, Medium, Large" aria-label={`Choices for ${f.name}`} onChange={(e) => { setOpts({ ...opts, [f.id]: e.target.value }); field(f.id, { options: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) }); }} />}
          </section>
        ))}</div>
        {d.fields.length < MAX_FIELDS && <button className="jb-chip" onClick={() => set({ fields: [...d.fields, { id: newId("f"), name: "", type: "text", options: [] }] })}><Icon name="plus" size={16} /> Add a detail</button>}
      </div>
      <div className="field"><label>Where things can be at (optional)</label>
        <div className="bb-edits">{d.statuses.map((s, k) => <div key={s.id} className="bb-row nowrap"><input value={s.name} maxLength={30} placeholder="e.g. Want to try" aria-label="Status name" onChange={(e) => set({ statuses: d.statuses.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)) })} /><button className="jb-ico" aria-label={`Move ${s.name} up`} disabled={k === 0} onClick={() => set({ statuses: shift(d.statuses, k, k - 1) })}><Icon name="up" size={14} /></button><button className="jb-ico" aria-label={`Remove ${s.name}`} onClick={() => { const n = c.items.filter((t) => t.status === s.id).length; if (!n || window.confirm(`Remove ${s.name}? ${n} ${n === 1 ? "thing has" : "things have"} it now.`)) set({ statuses: d.statuses.filter((x) => x.id !== s.id) }); }}><Icon name="x" size={14} /></button></div>)}</div>
        {d.statuses.length < MAX_STATUSES && <button className="jb-chip" onClick={() => set({ statuses: [...d.statuses, { id: newId("s"), name: "" }] })}><Icon name="plus" size={16} /> Add a status</button>}
      </div>
      <label className="tick"><input type="checkbox" checked={c.stars} onChange={(e) => put({ stars: e.target.checked, ...(!e.target.checked && c.sort === "stars" ? { sort: "mine" as const } : {}) })} /> <span>Give things stars</span></label>
      <LookFields title={d.title} about={d.about} look={c.look} what="list" onTitle={(title) => set({ title })} onAbout={(about) => set({ about })} onLook={(look) => put({ look })} {...{ uploads, together, mine, shared, onShared }} />
      {mine && <Sure ask={`Delete this list and the ${c.items.length} ${c.items.length === 1 ? "thing" : "things"} in it?`} onYes={() => void onRemove()}>Delete this list</Sure>}
    </div>
  );
}
