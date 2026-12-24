"use client";
// Add or edit one piece of a plan. Opens on a chooser when you haven't picked what to add yet.
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "../Icon";
import { TileMedia, photoOf, type Item } from "./media";
import { RecordsForm, withNext } from "./RecordsCard";
import { BLANK_RECORDS } from "@/lib/records";
import JournalSetup from "./JournalSetup";
import type { Journal } from "@/lib/journalKinds";
import dynamic from "next/dynamic";
import { isBook } from "@/lib/bookKinds";
import type { LinkedBoard } from "./Pieces";

import { usePlans } from "../careers/usePlans";
import { CAREERS } from "@/lib/careers/data";
import { roadmap } from "@/lib/careers/roadmap";
import { hustleByPlanId, hustleRoadmap } from "@/lib/hustles";
import { call } from "@/lib/client";
import { smallPhoto } from "@/lib/photoSize";
import { ownFacts, type OwnGuide, type OwnKind } from "@/lib/ownKinds";
import { BOOKING_TYPES, PIECE_KINDS, cleanPiece, newPieceRow, type BookingType, type Piece, type PieceKind } from "@/lib/boardPieces";
import { twoBoxes } from "@/lib/ranges";
import { FLOW_TEMPLATES, flowFromPhases, templateFor, type Flow, type FlowTemplateId } from "@/lib/flow";

// The ready-made plans and lists only load once someone asks for one.
const BookSetup = dynamic(() => import("./books/BookSetup"), { ssr: false });

const BLANK: Record<PieceKind, any> = {
  flow: null,
  booking: { type: "hotel", title: "", start: "", end: "", time: "", place: "", code: "", cost: "", link: "", note: "" },
  link: { url: "", title: "", note: "" },
  list: { title: "", items: [] },
  budget: { title: "", target: "", targetFrom: "", items: [] },
  tracker: { title: "", unit: "", start: "", goal: "", goalTo: "", log: [] },
  note: { title: "", text: "" },
  records: BLANK_RECORDS,
  journal: null,
  workout: null,
  cookbook: null,
  collection: null,
  recipe: { guideId: "" },
  program: { guideId: "" },
  board: { boardId: "" },
};
const NAMES: Partial<Record<BookingType, string>> = { hotel: "e.g. Hotel in Lisbon", flight: "e.g. YYZ to LIS, AC 812", table: "e.g. Dinner for four", event: "e.g. Knights game" };

/** One amount, or a range when the second box is filled in too. */
function Money({ name, from, to, hint = ["$", "optional"], onFrom, onTo, onEnter }: { name: string; from: unknown; to: unknown; hint?: [string, string]; onFrom: (v: string) => void; onTo: (v: string) => void; onEnter?: () => void }) {
  const box = (v: unknown, i: 0 | 1, on: (v: string) => void) => (
    <input inputMode="decimal" maxLength={24} placeholder={hint[i]} aria-label={i ? `${name}, up to` : `${name}, amount`} value={v === null || v === undefined ? "" : String(v)} onFocus={(e) => e.target.select()} onChange={(e) => on(e.target.value)}
      onKeyDown={(e) => { if (onEnter && e.key === "Enter") { e.preventDefault(); onEnter(); } }} />
  );
  return <span className="pc-range">{box(from, 0, onFrom)}<small>to</small>{box(to, 1, onTo)}</span>;
}

export default function PieceSheet({ kind: startKind, video, piece, section, together, items, sectionItems, photos, boards, inspo, onSave, onRemove, onClose, makeBoard, journalsOn, booksOn }: {
  kind: PieceKind | null; /** The link form, worded for a video. */ video?: boolean; piece?: Piece; section: string; together: boolean;
  items: Item[]; sectionItems: Item[]; photos: Record<string, string>; boards: LinkedBoard[]; inspo: string[];
  onSave: (kind: PieceKind, data: unknown, shared: boolean) => Promise<void>;
  onRemove: () => Promise<void>; onClose: () => void; makeBoard: (name: string) => Promise<string>;
  /** Whether journals, and workout plans, cookbooks and lists, are switched on yet. */ journalsOn: boolean; booksOn: boolean;
}) {
  const [kind, setKind] = useState(startKind);
  const [d, setD] = useState<any>(piece ? { ...piece.data } : startKind ? BLANK[startKind] : null);
  const [shared, setShared] = useState(piece?.shared ?? false);
  const [row, setRow] = useState("");
  const [amount, setAmount] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p: Record<string, unknown>) => setD((c: any) => ({ ...c, ...p }));
  const pick = (k: PieceKind) => { setKind(k); setD(BLANK[k]); setError(""); };

  async function save() {
    if (!kind) return;
    setBusy(true);
    setError("");
    try {
      let data = d;
      // A row typed but not added yet still counts.
      if ((kind === "list" || kind === "budget") && row.trim()) data = { ...d, items: [...d.items, { id: newPieceRow(), text: row.trim(), done: false, paid: false, amount, amountMax }] };
      if (kind === "budget") {
        const odd = data.items.find((x: any) => twoBoxes(x.amount, x.amountMax) === "bad");
        if (odd) throw new Error(`Type the cost of ${odd.text} as a number, like 250.`);
        if (twoBoxes(data.targetFrom, data.target) === "bad") throw new Error("Type what you want to spend as a number, like 1000.");
        // A new range means what you paid before no longer goes with it.
        const was = new Map((piece?.kind === "budget" ? piece.data.items : []).map((x) => [x.id, x]));
        data = { ...data, items: data.items.map((x: any) => { const o = was.get(x.id); return o && (Number(x.amount) !== o.amount || Number(x.amountMax) !== o.amountMax) ? { ...x, spent: undefined } : x; }) };
      }
      if (kind === "records") data = withNext(d);
      if (kind === "board" && !data.boardId && name.trim()) data = { boardId: await makeBoard(name.trim()) };
      const clean = cleanPiece(kind, data);
      if ("error" in clean) throw new Error(clean.error as string);
      await onSave(kind, clean, shared);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  function addRow() {
    if (!row.trim()) return;
    set({ items: [...d.items, { id: newPieceRow(), text: row.trim(), done: false, paid: false, amount, amountMax }] });
    setRow("");
    setAmount("");
    setAmountMax("");
  }
  const setItem = (id: string, p: Record<string, unknown>) => set({ items: d.items.map((x: any) => (x.id === id ? { ...x, ...p } : x)) });
  const field = (key: string, label: string, props: Record<string, unknown> = {}) => (
    <div className="field"><label htmlFor={`ps-${key}`}>{label}</label><input id={`ps-${key}`} value={d[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} {...props} /></div>
  );
  const title = !kind ? "Add to your plan" : video ? "Add a video" : piece ? (kind === "flow" ? "Edit goal" : `Edit ${PIECE_KINDS[kind].label.toLowerCase()}`) : PIECE_KINDS[kind].label;

  if (kind === "journal") return <JournalSetup journal={piece?.kind === "journal" ? (piece.data as Journal) : undefined} onSave={(j) => onSave("journal", j, false)} onRemove={piece ? onRemove : undefined} onClose={onClose} />;

  if (kind && isBook(kind) && !piece) return <BookSetup kind={kind} together={together} onSave={(data, share) => onSave(kind, data, share)} onClose={onClose} />;

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack ps-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>

        {!kind && (
          <div className="ps-kinds">
            {(Object.keys(PIECE_KINDS) as PieceKind[]).filter((k) => (k !== "journal" || journalsOn) && (!isBook(k) || booksOn)).map((k) => (
              <button key={k} onClick={() => pick(k)}><span><Icon name={PIECE_KINDS[k].icon} size={18} /></span><b>{PIECE_KINDS[k].label}</b><small>{PIECE_KINDS[k].hint}</small></button>
            ))}
          </div>
        )}

        {kind === "flow" && !d && <FlowStart first={templateFor(section)} onPick={(f) => setD({ ...f, saves: inspo })} />}
        {kind === "flow" && d && (
          <>
            {field("goal", "Your goal", { maxLength: 120, placeholder: "e.g. Become an electrician" })}
            <div className="field"><label htmlFor="ps-why">Why it matters to you (optional)</label><textarea id="ps-why" rows={2} maxLength={400} value={d.why} onChange={(e) => set({ why: e.target.value })} placeholder="The reason you'll keep going" /></div>
            <div className="field"><label htmlFor="ps-td">Aim for (optional)</label><input id="ps-td" type="date" value={d.targetDate ?? ""} onChange={(e) => set({ targetDate: e.target.value || null })} /></div>
            {items.length > 0 && (
              <div className="field">
                <label>Inspiration from your board</label>
                <div className="ps-saves">
                  {[...new Set([...items.filter((i) => d.saves.includes(i.id)), ...sectionItems.filter((i) => !i.addedBy), ...items])].filter((i) => photoOf(i, photos)).slice(0, 24).map((i) => {
                    const on = d.saves.includes(i.id);
                    return <button key={i.id} className={on ? "on" : ""} aria-pressed={on} aria-label={i.title} onClick={() => set({ saves: on ? d.saves.filter((x: string) => x !== i.id) : [...d.saves, i.id].slice(-6) })}><TileMedia i={i} photos={photos} />{on && <span><Icon name="check" size={12} /></span>}</button>;
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {kind === "booking" && (
          <>
            <div className="pills ps-wrap">{(Object.keys(BOOKING_TYPES) as BookingType[]).map((t) => <button key={t} className={`pill ${d.type === t ? "on" : ""}`} aria-pressed={d.type === t} onClick={() => set({ type: t })}>{BOOKING_TYPES[t]}</button>)}</div>
            {field("title", "Name", { maxLength: 120, placeholder: NAMES[d.type as BookingType] ?? "What you booked" })}
            <div className="pc-two">
              {field("start", d.type === "hotel" ? "Check in" : "Date", { type: "date" })}
              {["hotel", "car", "flight", "train"].includes(d.type) ? field("end", d.type === "hotel" ? "Check out" : "Return (optional)", { type: "date", min: d.start || undefined }) : field("time", "Time", { type: "time" })}
            </div>
            {["hotel", "car", "flight", "train"].includes(d.type) && field("time", d.type === "hotel" ? "Check-in time (optional)" : "Time (optional)", { type: "time" })}
            {field("place", "Address or place (optional)", { maxLength: 200 })}
            <div className="pc-two">
              {field("code", "Confirmation number", { maxLength: 60, autoComplete: "off" })}
              {field("cost", "Cost", { maxLength: 40, placeholder: "$, or a range" })}
            </div>
            {field("link", "Link to the booking (optional)", { inputMode: "url", placeholder: "https://…" })}
            <div className="field"><label htmlFor="ps-bn">Notes</label><textarea id="ps-bn" rows={2} maxLength={1000} value={d.note} onChange={(e) => set({ note: e.target.value })} /></div>
            <p className="muted small">Keep passport and card numbers out of here.</p>
          </>
        )}

        {kind === "link" && (
          <>
            {field("url", "Paste the link", { inputMode: "url", placeholder: video ? "YouTube, TikTok or Instagram link" : "https://…", autoFocus: !piece })}
            <p className="muted small">{video ? "In YouTube, TikTok or Instagram, press Share, then Copy link, and paste it here. YouTube videos play right on your board. The others open in their own app." : "For an Excel or Google Sheet, open it online, press Share, and paste the link here. It opens with your own account, so nobody gets access they didn't have."}</p>
            {field("title", "Name", { maxLength: 120, placeholder: video ? "e.g. Deadlift form" : "e.g. My savings spreadsheet" })}
            {field("note", "Note (optional)", { maxLength: 500 })}
          </>
        )}

        {(kind === "list" || kind === "budget") && (
          <>
            {field("title", "Name", { maxLength: 80, placeholder: kind === "list" ? "e.g. Packing list" : "e.g. Trip budget" })}
            {kind === "budget" && (
              <div className="field"><label>What you want to spend (optional)</label>
                <Money name="What you want to spend" from={d.targetFrom} to={d.target} hint={["From", "Up to"]} onFrom={(targetFrom) => set({ targetFrom })} onTo={(target) => set({ target })} />
              </div>
            )}
            <div className="field">
              <label>{kind === "list" ? "Items" : "Costs"}</label>
              <div className="pc-rows">
                {d.items.map((x: any) => (
                  <div key={x.id} className={`pc-row ${kind === "budget" ? "money" : ""}`}>
                    <input value={x.text} maxLength={160} aria-label="Name" onChange={(e) => setItem(x.id, { text: e.target.value })} />
                    {kind === "budget" && <Money name={x.text} from={x.amount || (x.amountMax ? 0 : "")} to={x.amountMax} onFrom={(v) => setItem(x.id, { amount: v })} onTo={(v) => setItem(x.id, { amountMax: v })} />}
                    <button className="icon-btn" aria-label={`Remove ${x.text}`} onClick={() => set({ items: d.items.filter((y: any) => y.id !== x.id) })}><Icon name="x" size={14} /></button>
                  </div>
                ))}
                <div className={`pc-row ${kind === "budget" ? "money" : ""}`}>
                  <input value={row} maxLength={160} placeholder={kind === "list" ? "Add an item" : "e.g. Flights"} aria-label="New item" onChange={(e) => setRow(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRow(); } }} />
                  {kind === "budget" && <Money name="New item" from={amount} to={amountMax} onFrom={setAmount} onTo={setAmountMax} onEnter={addRow} />}
                  <button className="btn sm" disabled={!row.trim()} onClick={addRow}>Add</button>
                </div>
              </div>
            </div>
          </>
        )}

        {kind === "tracker" && (
          <>
            {field("title", "What you're working toward", { maxLength: 80, placeholder: "e.g. Bench press, House fund, Books read" })}
            <div className="pc-two">
              {field("start", "Starting at", { inputMode: "decimal", placeholder: "0" })}
              {field("unit", "Unit", { maxLength: 16, placeholder: "lb, $, km" })}
              {field("goal", "Goal", { inputMode: "decimal", placeholder: "100" })}
              {field("goalTo", "To (optional)", { inputMode: "decimal", placeholder: "110" })}
            </div>
            {d.log.length > 0 && <button className="btn sm" onClick={() => set({ log: d.log.slice(0, -1) })}>Undo the last update ({d.log[d.log.length - 1].value})</button>}
          </>
        )}

        {kind === "records" && <RecordsForm r={d} set={set} />}
        {(kind === "recipe" || kind === "program") && <OwnPick kind={kind} value={d.guideId} onPick={(g) => set({ guideId: g })} />}

        {kind === "note" && (
          <>
            {field("title", "Title (optional)", { maxLength: 80 })}
            <div className="field"><label htmlFor="ps-tx">Note</label><textarea id="ps-tx" rows={8} maxLength={6000} value={d.text} onChange={(e) => set({ text: e.target.value })} /></div>
          </>
        )}

        {kind === "board" && (
          <>
            {boards.length > 0 && (
              <div className="field"><label>Pick one of your boards</label>
                <div className="pills ps-wrap">{boards.map((b) => <button key={b.id} className={`pill ${d.boardId === b.id ? "on" : ""}`} aria-pressed={d.boardId === b.id} onClick={() => { set({ boardId: b.id }); setName(""); }}>{b.name}</button>)}</div>
              </div>
            )}
            {!piece && <div className="field"><label htmlFor="ps-nb">{boards.length ? "Or make a new one" : "Name your new board"}</label><input id="ps-nb" value={name} maxLength={60} placeholder="e.g. Europe 2027" onChange={(e) => { setName(e.target.value); set({ boardId: "" }); }} /></div>}
            <p className="muted small">It opens from this spot, with its own look, saves and plan. New boards are private until you change that.</p>
          </>
        )}

        {kind && d && together && (piece?.mine ?? true) && (
          <label className="tick"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /> Let the friends editing this board see and change it</label>
        )}
        {error && <p className="small" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
        {kind && d && (
          <div className="row">
            <button className="btn primary" disabled={busy} onClick={save}>{piece ? "Save" : kind === "flow" ? "Create flow chart" : "Add"}</button>
            {piece?.mine && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} disabled={busy}
              onClick={() => { if (kind !== "flow" || window.confirm("Remove this flow chart and all its steps?")) void onRemove(); }}>Remove</button>}
          </div>
        )}
      </div>
    </div>
  );
}

/** A flow chart starts from a ready-made shape, or from a career or side hustle roadmap you're already following. */
function FlowStart({ first, onPick }: { first: FlowTemplateId; onPick: (f: Flow) => void }) {
  const { plans } = usePlans();
  const mine = Object.entries(plans).flatMap(([id, p]) => {
    const c = CAREERS.find((x) => x.id === id);
    if (c) return [{ id, title: c.title, flow: () => flowFromPhases({ goal: c.title, href: `/careers/${c.id}`, targetDate: p.targetDate, phases: roadmap(c, p.specialtyId).filter((x) => x.items.length).map((x) => ({ title: x.title, blurb: x.blurb, steps: x.items.map((i) => ({ title: i.title, done: p.done.includes(i.key) })) })) }) }];
    const h = hustleByPlanId(id);
    if (h) return [{ id, title: h.title, flow: () => flowFromPhases({ goal: h.title, href: `/hustles/${h.id}`, targetDate: p.targetDate, phases: hustleRoadmap(h).map((x) => ({ title: x.title, blurb: x.blurb, steps: x.steps.map((s) => ({ title: s.title, done: p.done.includes(s.key) })) })) }) }];
    return [];
  });
  const order = [first, ...(Object.keys(FLOW_TEMPLATES) as FlowTemplateId[]).filter((k) => k !== first)];
  return (
    <>
      {mine.length > 0 && (
        <div className="field"><label>From a roadmap you've started</label>
          <div className="ps-kinds">{mine.map((m) => <button key={m.id} onClick={() => onPick(m.flow())}><span><Icon name="flow" size={18} /></span><b>{m.title}</b><small>Copies your steps and what you've ticked</small></button>)}</div>
        </div>
      )}
      <div className="field"><label>{mine.length ? "Or start from a shape" : "Start from a shape"}</label>
        <div className="ps-kinds">
          {order.map((k) => <button key={k} onClick={() => onPick(FLOW_TEMPLATES[k].flow)}><span><Icon name="flow" size={18} /></span><b>{FLOW_TEMPLATES[k].label}</b><small>{FLOW_TEMPLATES[k].hint}</small></button>)}
          <button onClick={() => onPick({ goal: "", why: "", targetDate: null, saves: [], href: null, nodes: [] })}><span><Icon name="plus" size={18} /></span><b>Blank</b><small>Just your goal, add steps yourself</small></button>
        </div>
      </div>
    </>
  );
}

/** Your own recipes or fitness plans, to put one on the board. */
function OwnPick({ kind, value, onPick }: { kind: OwnKind; value: string; onPick: (id: string) => void }) {
  const [mine, setMine] = useState<OwnGuide[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let gone = false;
    setMine(null);
    call<{ available: boolean; guides: OwnGuide[] }>(`/api/own-guides?kind=${kind}`, undefined, "GET")
      .then((r) => { if (gone) return; setMine(r.guides); if (!r.available) setError("This isn't switched on yet. Try again soon."); })
      .catch((e) => { if (!gone) { setMine([]); setError((e as Error).message); } });
    return () => { gone = true; };
  }, [kind]);
  const word = kind === "recipe" ? "recipe" : "plan";
  if (!mine) return <p className="muted small" role="status">Finding your {word}s...</p>;
  return (
    <>
      {error && <p className="pc-error" role="alert">{error}</p>}
      {!mine.length && !error && <p className="muted">You haven't written a {word} yet. Once you save one, it shows up here.</p>}
      {mine.length > 0 && (
        <div className="ps-own" role="group" aria-label={`Your ${word}s`}>
          {mine.map((g) => (
            <button key={g.id} type="button" className={value === g.id ? "on" : ""} aria-pressed={value === g.id} onClick={() => onPick(g.id)}>
              {g.data.photo ? <img src={smallPhoto(g.data.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span><Icon name={PIECE_KINDS[kind].icon} size={18} /></span>}
              <span><b>{g.title}</b><small>{ownFacts(g.data).join(" · ")}</small></span>
            </button>
          ))}
        </div>
      )}
      <Link className="btn sm" href={kind === "recipe" ? "/food/recipes/new" : "/gym/plans/new"}><Icon name="plus" size={14} /> Write a new {word}</Link>
    </>
  );
}
