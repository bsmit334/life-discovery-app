"use client";
// Add things you did this year, photos first. Each one becomes a Journey entry on the day it happened.
import { useEffect, useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { takenDay } from "@/lib/albums";
import { MOMENT_KINDS, type MomentKind } from "@/lib/yearKinds";
import Icon from "../Icon";
import SupportCard from "../SupportCard";

const MOST = 20;
interface Row { key: number; file?: File; url?: string; title: string; kind: MomentKind; day: string; rating: number; /** The camera says it's from another year. */ other?: string; saved?: string }
const nice = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });

export default function AddMoments({ year, today, photosOn, onClose, onSaved }: { year: number; today: string; photosOn: boolean; onClose: () => void; onSaved: () => void }) {
  const [rows, setRows] = useState<Row[]>(photosOn ? [] : [{ key: 0, title: "", kind: "first", day: "", rating: 4 }]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [support, setSupport] = useState(false);
  const next = useRef(1);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const min = `${year}-01-01`, max = today < `${year}-12-31` ? today : `${year}-12-31`;
  const edit = (key: number, x: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...x } : r)));

  async function pick(files: File[]) {
    setError("");
    const room = files.filter((f) => f.type.startsWith("image/")).slice(0, MOST - rows.length);
    if (room.length < files.length) setError(files.some((f) => !f.type.startsWith("image/")) ? "Only photos can go in a recap, so anything else was skipped." : `That's ${MOST} at a time. Save these, then add more.`);
    const got = await Promise.all(room.map(async (file): Promise<Row> => {
      const taken = takenDay(new Uint8Array(await file.slice(0, 131072).arrayBuffer()));
      const ok = taken && taken >= min && taken <= max;
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { key: next.current++, file, url, title: "", kind: "memory", day: ok ? taken : "", rating: 4, other: taken && !ok ? taken.slice(0, 4) : undefined };
    }));
    setRows((rs) => [...rs, ...got].slice(0, MOST));
  }
  const problem = (r: Row) => (!r.day ? "Pick the day" : r.day < min || r.day > max ? `Pick a day in ${year} that's already happened` : !r.title.trim() && !r.file ? "Say what you did" : !r.title.trim() && r.kind !== "memory" ? "Give it a name" : "");

  async function save() {
    const bad = rows.find(problem);
    if (bad) {
      setError(rows.length > 1 ? `${problem(bad)} for number ${rows.indexOf(bad) + 1}.` : `${problem(bad)}.`);
      document.getElementById(`ym-${bad.key}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setError("");
    let help = false;
    // Two photos with the same name and day belong to one moment.
    const made = new Map<string, string>();
    const left = [...rows];
    try {
      for (const [i, r] of rows.entries()) {
        setBusy(`Adding ${i + 1} of ${rows.length}...`);
        const title = r.title.trim(), same = title && `${title.toLowerCase()}|${r.day}`;
        let id = r.saved ?? (same ? made.get(same) : undefined);
        if (!id) {
          const out = await call<{ reflection: { id: string }; showSupport: boolean }>("/api/reflections", {
            title: title || nice(r.day), text: MOMENT_KINDS.find((k) => k.id === r.kind)!.note, enjoyment: r.rating, wouldDoAgain: false, date: r.day,
          });
          id = out.reflection.id;
          help ||= out.showSupport;
        }
        if (same) made.set(same, id);
        left[0] = { ...left[0], saved: id }; // if the photo fails, trying again doesn't add it twice
        if (r.file) await call("/api/journey/photos", { reflectionId: id, path: (await uploadFile(r.file)).path });
        left.shift();
      }
      if (help) setSupport(true); else onSaved();
    } catch (e) {
      setRows(left);
      const done = rows.length - left.length;
      setError(`${done ? `${done} added. ` : ""}${(e as Error).message} Tap Save to try the rest again.`);
    }
    setBusy("");
  }
  const close = () => { if (!busy && (!rows.some((r) => r.file || r.title) || window.confirm("Leave without saving these?"))) onClose(); };

  return (
    <div className="modal-back" onClick={close}>
      <div className="modal stack ym" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Add to your {year}</h2><button className="icon-btn" aria-label="Close" onClick={close} disabled={!!busy}><Icon name="x" size={18} /></button></div>
        {support ? <><p>Saved. Thanks for writing that down.</p><SupportCard /><button className="btn dark block" onClick={onSaved}>Close</button></> : (
          <>
            {rows.length === 0 && <p className="muted" style={{ margin: 0 }}>Pick your favourite photos of the year. We&apos;ll fill in the day each one was taken when the photo says so. Names are optional.</p>}
            {rows.map((r, i) => (
              <fieldset key={r.key} id={`ym-${r.key}`} className="ym-row" disabled={!!busy}>
                <legend className="sr-only">Moment {i + 1}</legend>
                {r.url && <img src={r.url} alt="" />}
                <div className="ym-in">
                  <div className="ym-name">
                    <input value={r.title} maxLength={80} aria-label={`What was number ${i + 1}?`} placeholder={r.file ? "What was this?" : "What did you do?"} onChange={(e) => edit(r.key, { title: e.target.value })} />
                    <button type="button" className="icon-btn" aria-label={`Take off number ${i + 1}`} onClick={() => setRows(rows.filter((x) => x !== r))}><Icon name="x" size={16} /></button>
                  </div>
                  <div className="ym-kinds" role="radiogroup" aria-label="What kind of moment">
                    {MOMENT_KINDS.map((k) => <button type="button" key={k.id} role="radio" aria-checked={r.kind === k.id} className={`pill ${r.kind === k.id ? "on" : ""}`} onClick={() => edit(r.key, { kind: k.id })}>{k.label}</button>)}
                  </div>
                  <div className="ym-when">
                    <input type="date" aria-label={`Day of number ${i + 1}`} min={min} max={max} value={r.day} onChange={(e) => edit(r.key, { day: e.target.value, other: undefined })} />
                    <span className="ym-stars" role="radiogroup" aria-label="How was it?">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={n === r.rating} aria-label={`${n} of 5`} className={n <= r.rating ? "on" : ""} onClick={() => edit(r.key, { rating: n })}><Icon name="star" size={20} /></button>)}</span>
                  </div>
                  {r.other && <small className="muted">The camera says this one is from {r.other}. Pick a day in {year} if that&apos;s wrong.</small>}
                </div>
              </fieldset>
            ))}
            {rows.length < MOST && !busy && (
              <div className="yr-acts">
                {photosOn && <label className={`btn ${rows.length ? "" : "primary"}`}><Icon name="camera" size={16} /> {rows.length ? "More photos" : "Pick photos"}<input type="file" accept="image/*" multiple hidden onChange={(e) => { void pick([...(e.target.files ?? [])]); e.target.value = ""; }} /></label>}
                <button type="button" className="btn" onClick={() => setRows([...rows, { key: next.current++, title: "", kind: "first", day: "", rating: 4 }])}><Icon name="plus" size={16} /> Without a photo</button>
              </div>
            )}
            {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
            {rows.length > 0 && <div className="ym-save"><button className="btn primary block" disabled={!!busy} onClick={save}>{busy || `Save ${rows.length === 1 ? "it" : `all ${rows.length}`}`}</button></div>}
            <p className="muted small" style={{ margin: 0 }}>These are saved to your Journey, which only you can see.</p>
          </>
        )}
      </div>
    </div>
  );
}
