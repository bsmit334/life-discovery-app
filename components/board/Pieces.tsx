"use client";
// The plan part of a board or section: flow charts, bookings, links, checklists, budgets, progress
// goals, notes and other boards. Only you see these, unless you share one with friends who edit the
// board with you. People who only view a board never get them.
import { Fragment, useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { call } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import FlowChart from "./FlowChart";
import RecordsCard from "./RecordsCard";
import PieceSheet from "./PieceSheet";
import AddToCalendar from "../calendar/AddToCalendar";
import { bookingEntry } from "@/lib/calendarKinds";
import { JournalFace } from "./PlanFace";
import type { JournalPeek } from "@/lib/journalKinds";
import BookFace from "./books/BookFace";
import { isBook } from "@/lib/bookKinds";
import type { WorkoutLog } from "@/lib/workoutKinds";
import { TileMedia, countdown, daysUntil, fmtDate, photoOf, type Item } from "./media";
import type { PieceApi } from "./usePieces";
import { smallPhoto } from "@/lib/photoSize";
import { ownHref } from "@/lib/ownKinds";
import { BOOKING_TYPES, PACKING, PIECE_KINDS, TRIP_BUDGET, budgetLeft, budgetSum, linkInfo, youtubeId, newPieceRow, trackerGoal, trackerNow, type Booking, type Budget, type BudgetRow, type ListPiece, type Piece, type PieceKind, type Tracker } from "@/lib/boardPieces";
import { dollarRange, dollars, readRange } from "@/lib/ranges";
import { skippedIn, FLOW_TEMPLATES, flowProgress, templateFor, type Flow } from "@/lib/flow";

export interface LinkedBoard { id: string; name: string; itemIds: string[] }
const shortDay = (d: string) => fmtDate(d, { weekday: "short", month: "short", day: "numeric" });
const clock = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export default function Pieces({ api, section, label, items, sectionItems, photos, boards, boardId, together, onOpenItem, only, journals = null, trained = null, onOpenBook }: {
  api: PieceApi;
  /** The section you're in. "" is the board itself. */
  section: string;
  label: string;
  items: Item[]; sectionItems: Item[]; photos: Record<string, string>;
  boards: LinkedBoard[]; boardId: string | null;
  /** This board is edited with friends. */
  together: boolean;
  onOpenItem: (i: Item) => void;
  /** What your journals show, once they're switched on. */
  journals?: Record<string, JournalPeek> | null;
  /** The workouts you did lately, once workout plans, cookbooks and lists are switched on. */
  trained?: WorkoutLog[] | null;
  /** Opens a journal, workout plan, cookbook or list. */
  onOpenBook?: (id: string) => void;
  /** Just this piece, opened from the board. */
  only?: string;
}) {
  const [sheet, setSheet] = useState<{ kind: PieceKind | null; piece?: Piece } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const here = api.pieces.filter((p) => (only ? p.id === only : p.section === section));
  const flows = here.filter((p) => p.kind === "flow");
  const cards = here.filter((p) => p.kind !== "flow");
  const kit = templateFor(section);
  // On the main board your saves are about everything, so none are picked for you.
  const inspo = section ? sectionItems.filter((i) => !i.addedBy && photoOf(i, photos)).slice(0, 4).map((i) => i.id) : [];

  async function startPlan() {
    setBusy(true);
    setError("");
    try {
      const t = FLOW_TEMPLATES[kit].flow;
      await api.add("flow", section, { ...t, saves: inspo });
      if (kit === "travel") {
        await api.add("list", section, { title: "Packing list", items: PACKING.map((x) => ({ id: newPieceRow(), text: x, done: false })) });
        await api.add("budget", section, { title: "Trip budget", target: null, items: TRIP_BUDGET.map((x) => ({ id: newPieceRow(), text: x, amount: 0, paid: false })) });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const edit = (piece: Piece) => setSheet({ kind: piece.kind, piece });
  const who = (p: Piece) => (!p.mine ? <span className="pc-who"><Icon name="people" size={11} /> {p.by?.split(" ")[0]}</span> : together && p.shared ? <span className="pc-who"><Icon name="people" size={11} /> Shared</span> : null);

  return (
    <section className="plan">
      {!only && <div className="row between" style={{ flexWrap: "nowrap" }}>
        <h2 className="bh2">{section ? "The plan" : "Bookings, links and lists"}</h2>
        {(here.length > 0 || !section) && <button className="chip" onClick={() => setSheet({ kind: null })}><Icon name="plus" size={12} /> {section ? "Add to plan" : "Add"}</button>}
      </div>}
      {(api.error || error) && <p className="pc-error" role="alert">{api.error || error}</p>}

      {here.length === 0 && section && !only && (
        <div className="plan-start">
          <span className="plan-art" aria-hidden><i /><i /><i /><i /></span>
          <div>
            <b>Turn {label} into a plan</b>
            <p>Put your goal at the top and the steps under it, then keep bookings, spreadsheets, budgets and checklists beside it. Only you can see it, unless you choose to share it.</p>
            <div className="row">
              <button className="btn lime" disabled={busy} onClick={startPlan}><Icon name="flow" size={16} /> {busy ? "Setting it up..." : kit === "travel" ? "Start a trip plan" : "Start a flow chart"}</button>
              <button className="btn plan-other" onClick={() => setSheet({ kind: null })}>Add something else</button>
            </div>
          </div>
        </div>
      )}

      {flows.map((p) => (
        <FlowChart key={p.id} flow={p.data as Flow} items={items} photos={photos} onOpenItem={onOpenItem}
          onChange={(f) => api.change(p.id, { data: f })} onEditGoal={() => edit(p)}
          menu={<>{who(p)}<button className="chip" onClick={() => edit(p)}>Edit goal</button></>} />
      ))}

      {cards.length > 0 && (
        <div className="pc-grid">
          {cards.map((p) => {
            const head = (title: string) => (
              <div className="pc-head"><Icon name={PIECE_KINDS[p.kind].icon} size={15} /><b>{title}</b>{who(p)}
                <button className="pc-edit" onClick={() => edit(p)} aria-label={`Edit ${title}`}><Icon name="dots" size={16} /></button></div>
            );
            switch (p.kind) {
              case "booking": return <BookingCard key={p.id} id={p.id} b={p.data} who={who(p)} onEdit={() => edit(p)} />;
              case "link": {
                const k = linkInfo(p.data.url), yt = youtubeId(p.data.url);
                if (yt) return <div key={p.id} className="pc pc-video">{head(p.data.title)}<VideoCard id={yt} title={p.data.title} />{p.data.note && <p>{p.data.note}</p>}<a className="chip" href={p.data.url} target="_blank" rel="noopener noreferrer nofollow">Open in YouTube</a></div>;
                return (
                  <div key={p.id} className="pc pc-link">
                    <a href={p.data.url} target="_blank" rel="noopener noreferrer nofollow">
                      <span className="pc-file" style={{ background: k.tone }}>{k.short}</span>
                      <span className="pc-linktext"><b>{p.data.title}</b><small>{p.data.title === k.label ? p.data.note || "Tap to open" : k.label}</small></span>
                    </a>
                    {who(p)}
                    <button className="pc-edit" onClick={() => edit(p)} aria-label={`Edit ${p.data.title}`}><Icon name="dots" size={16} /></button>
                  </div>
                );
              }
              case "list": return <div key={p.id} className="pc">{head(p.data.title)}<ListCard l={p.data} onChange={(d) => api.change(p.id, { data: d })} /></div>;
              case "budget": return <div key={p.id} className="pc">{head(p.data.title)}<BudgetCard b={p.data} onChange={(d) => api.change(p.id, { data: d })} onEdit={() => edit(p)} /></div>;
              case "tracker": return <div key={p.id} className="pc">{head(p.data.title)}<TrackerCard t={p.data} onChange={(d) => api.change(p.id, { data: d })} /></div>;
              case "note": return <div key={p.id} className="pc">{head(p.data.title || "Note")}{p.data.text && <button className="pc-note" onClick={() => edit(p)}>{p.data.text}</button>}</div>;
              case "records": return <div key={p.id} className="pc">{head(p.data.title)}<RecordsCard r={p.data} onChange={(d) => api.change(p.id, { data: d })} onEdit={() => edit(p)} /></div>;
              case "journal": return <div key={p.id} className="pc">{head(p.data.title)}<button className="pc-journal" aria-label={`Open ${p.data.title}`} onClick={() => onOpenBook?.(p.id)}><JournalFace j={p.data} peek={journals?.[p.id]} /></button></div>;
              case "workout": case "cookbook": case "collection": return <div key={p.id} className="pc"><div className="pc-head"><Icon name={PIECE_KINDS[p.kind].icon} size={15} /><b>{p.data.title}</b>{who(p)}</div><button className="pc-journal" aria-label={`Open ${p.data.title}`} onClick={() => onOpenBook?.(p.id)}><BookFace piece={p} trained={trained} /></button></div>;
              case "recipe":
              case "program": return (
                <div key={p.id} className="pc pc-board">
                  <Link href={ownHref({ id: p.data.guideId, kind: p.kind })}>
                    <span className="coll-cover n1">{p.data.photo ? <img className="tm" src={smallPhoto(p.data.photo)} alt="" referrerPolicy="no-referrer" /> : <span className="coll-empty"><Icon name={PIECE_KINDS[p.kind].icon} size={20} /></span>}</span>
                    <b>{p.data.title}</b><small>{[p.kind === "recipe" ? "Open the recipe" : "Open the plan", p.data.facts].filter(Boolean).join(" · ")}</small>
                  </Link>
                  {who(p)}
                  {p.mine && <button className="pc-edit" onClick={() => edit(p)} aria-label={`Edit ${p.data.title}`}><Icon name="dots" size={16} /></button>}
                </div>
              );
              case "board": {
                const to = boards.find((b) => b.id === p.data.boardId);
                const pics = to ? items.filter((i) => to.itemIds.includes(i.id) && photoOf(i, photos)).slice(0, 3) : [];
                return (
                  <div key={p.id} className="pc pc-board">
                    {to ? (
                      <Link href={`/board?b=${to.id}`}>
                        <span className={`coll-cover n${pics.length || 1}`}>{pics.length ? pics.map((i) => <TileMedia key={i.id} i={i} photos={photos} />) : <span className="coll-empty"><Icon name="board" size={20} /></span>}</span>
                        <b>{to.name}</b><small>Open this board · {to.itemIds.length} saved</small>
                      </Link>
                    ) : <p>This board was deleted, or it isn't shared with you.</p>}
                    <button className="pc-edit" onClick={() => edit(p)} aria-label={`Edit link to ${to?.name ?? "board"}`}><Icon name="dots" size={16} /></button>
                  </div>
                );
              }
              default: return null;
            }
          })}
        </div>
      )}

      {sheet && (
        <PieceSheet
          journalsOn={!!journals} booksOn={!!trained} kind={sheet.kind} piece={sheet.piece} section={section} together={together} items={items.filter((i) => !i.addedBy)} sectionItems={sectionItems} photos={photos}
          boards={boards.filter((b) => b.id !== boardId)} inspo={inspo}
          onClose={() => setSheet(null)}
          onSave={async (kind, data, shared) => {
            if (sheet.piece) api.change(sheet.piece.id, { data, ...(sheet.piece.mine && shared !== sheet.piece.shared ? { shared } : {}) });
            else {
              const p = await api.add(kind, section, data, shared);
              if (isBook(p.kind)) onOpenBook?.(p.id);
            }
            setSheet(null);
          }}
          onRemove={async () => { if (sheet.piece) await api.remove(sheet.piece.id); setSheet(null); }}
          makeBoard={async (name) => (await call<{ id: string }>("/api/boards", { name })).id}
        />
      )}
    </section>
  );
}

/** Nothing is loaded from YouTube's player until you press play. */
function VideoCard({ id, title }: { id: string; title: string }) {
  const [on, setOn] = useState(false);
  return on ? (
    <iframe className="vid" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  ) : (
    <button className="vid" onClick={() => setOn(true)} aria-label={`Play ${title}`}><img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" referrerPolicy="no-referrer" /><span className="pf-play"><Icon name="play" size={20} /></span></button>
  );
}

function BookingCard({ id, b, who, onEdit }: { id: string; b: Booking; who: React.ReactNode; onEdit: () => void }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const soon = b.start && daysUntil(b.start) >= 0 ? countdown(b.start) : null;
  const entry = bookingEntry(id, b);
  const map = b.place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.place)}` : null;
  return (
    <div className={`pc pc-booking bk-${b.type}`}>
      <div className="bk-stub"><small>{BOOKING_TYPES[b.type]}</small>{soon && <span>{soon}</span>}<button className="pc-edit" onClick={onEdit} aria-label={`Edit ${b.title}`}><Icon name="dots" size={16} /></button></div>
      <div className="bk-body">
        <b>{b.title}</b>
        {b.start && <span className="bk-when">{shortDay(b.start)}{b.time && `, ${clock(b.time)}`}{b.end && ` to ${shortDay(b.end)}`}</span>}
        {b.place && <a className="bk-place" href={map!} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={12} /> {b.place}</a>}
        {(b.code || b.cost) && (
          <div className="bk-facts">
            {b.code && <button onClick={() => { if (!show) return setShow(true); navigator.clipboard?.writeText(b.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {}); }} aria-label={show ? "Copy confirmation" : "Show confirmation"}><small>Confirmation</small>{show ? (copied ? "Copied" : b.code) : "Tap to show"}</button>}
            {b.cost && <span><small>Cost</small>{b.cost}</span>}
          </div>
        )}
        {b.note && <p>{b.note}</p>}
        <div className="row" style={{ gap: 6 }}>
          {b.link && <a className="chip" href={b.link} target="_blank" rel="noopener noreferrer nofollow">Open booking</a>}
          {entry && <AddToCalendar className="chip" entry={entry} />}
          {who}
        </div>
      </div>
    </div>
  );
}

function ListCard({ l, onChange }: { l: ListPiece; onChange: (l: ListPiece) => void }) {
  const [t, setT] = useState("");
  const done = l.items.filter((x) => x.done).length;
  return (
    <>
      {l.items.length > 0 && <small className="pc-sub">{done} of {l.items.length} done</small>}
      <div className="pc-list">
        {l.items.map((x) => <label key={x.id} className={x.done ? "done" : ""}><input type="checkbox" checked={x.done} onChange={() => onChange({ ...l, items: l.items.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })} /> <span>{x.text}</span></label>)}
      </div>
      <form className="pc-quick" onSubmit={(e) => { e.preventDefault(); if (t.trim()) onChange({ ...l, items: [...l.items, { id: newPieceRow(), text: t.trim(), done: false }] }); setT(""); }}>
        <input value={t} maxLength={160} onChange={(e) => setT(e.target.value)} placeholder="Add an item" aria-label={`Add to ${l.title}`} />
        <button className="chip" disabled={!t.trim()}>Add</button>
      </form>
    </>
  );
}

function BudgetCard({ b, onChange, onEdit }: { b: Budget; onChange: (b: Budget) => void; onEdit: () => void }) {
  const s = budgetSum(b);
  const put = (id: string, p: Partial<BudgetRow>) => onChange({ ...b, items: b.items.map((y) => (y.id === id ? { ...y, ...p } : y)) });
  return (
    <>
      <div className="pc-big">{dollarRange(s.total, s.totalMax)}{b.target !== null && <small> of {dollarRange(b.targetFrom ?? b.target, b.target)}</small>}</div>
      {b.target !== null && <span className={`pc-meter ${s.left! < 0 ? "over" : s.leftMin! < 0 ? "near" : ""}`}><i style={{ width: `${Math.min(100, (s.total / b.target) * 100)}%` }} />{s.totalMax > s.total && <u style={{ width: `${Math.min(100, (s.totalMax / b.target) * 100)}%` }} />}</span>}
      <small className="pc-sub">{dollarRange(s.paid, s.paidMax)} paid{budgetLeft(s) && ` · ${budgetLeft(s)}`}</small>
      <div className="pc-list">
        {b.items.map((x) => (
          <Fragment key={x.id}>
            <label className={x.paid ? "done" : ""}><input type="checkbox" checked={x.paid} aria-label={`Paid: ${x.text}`} onChange={() => put(x.id, { paid: !x.paid, spent: undefined })} /> <span>{x.text}</span><em>{x.spent !== undefined ? dollars(x.spent) : dollarRange(x.amount, x.amountMax)}</em></label>
            {x.paid && x.amountMax !== undefined && x.spent === undefined && <Spent name={x.text} onSave={(spent) => put(x.id, { spent })} />}
          </Fragment>
        ))}
      </div>
      <button className="chip" onClick={onEdit}>Change amounts</button>
    </>
  );
}

/** You planned a range and paid: asks what it came to, so the total stops guessing. */
function Spent({ name, onSave }: { name: string; onSave: (n: number) => void }) {
  const [v, setV] = useState("");
  const r = readRange(v), ok = r && r.from === r.to && r.from >= 0;
  return (
    <form className="pc-spent" onSubmit={(e) => { e.preventDefault(); if (ok) onSave(r.from); }}>
      <input inputMode="decimal" value={v} maxLength={12} placeholder="What did it come to?" aria-label={`What ${name} came to`} onChange={(e) => setV(e.target.value)} />
      <button className="chip" disabled={!ok}>Save</button>
    </form>
  );
}

function TrackerCard({ t, onChange }: { t: Tracker; onChange: (t: Tracker) => void }) {
  const [v, setV] = useState("");
  const { now, pct } = trackerNow(t);
  const val = Number(v);
  const n = (x: number) => (t.unit === "$" ? dollars(x) : `${x.toLocaleString()}${t.unit ? ` ${t.unit}` : ""}`);
  const pts = [t.start, ...t.log.map((x) => x.value)].slice(-30);
  const lo = Math.min(...pts, ...trackerGoal(t)), hi = Math.max(...pts, ...trackerGoal(t));
  const y = (x: number) => 40 - ((x - lo) / (hi - lo || 1)) * 36 - 2;
  return (
    <>
      <div className="pc-big">{n(now)}<small> of {trackerGoal(t).map(n).join(" to ")}</small></div>
      <span className="pc-meter"><i style={{ width: `${pct}%` }} /></span>
      {pts.length > 2 && (
        <svg className="pc-spark" viewBox="0 0 200 40" preserveAspectRatio="none" role="img" aria-label={`${t.log.length} updates, ${pct}% of the way`}>
          {trackerGoal(t).map((g) => <line key={g} x1="0" x2="200" y1={y(g)} y2={y(g)} />)}
          <polyline points={pts.map((p, i) => `${(i / (pts.length - 1)) * 200},${y(p)}`).join(" ")} />
        </svg>
      )}
      <small className="pc-sub">{pct >= 100 ? "Goal reached" : `${pct}% there`}{t.log.length > 0 && ` · updated ${fmtDate(t.log[t.log.length - 1].at, { month: "short", day: "numeric" })}`}</small>
      <form className="pc-quick" onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim() || !Number.isFinite(val)) return;
        const at = cityToday();
        onChange({ ...t, log: [...t.log.filter((x) => x.at !== at), { at, value: val }] });
        setV("");
      }}>
        <input value={v} inputMode="decimal" onChange={(e) => setV(e.target.value)} placeholder="Where are you today?" aria-label={`Update ${t.title}`} />
        <button className="chip" disabled={!v.trim() || !Number.isFinite(val)}>Update</button>
      </form>
    </>
  );
}

/** On the whole board: every plan in your sections, and what's coming up from bookings and steps. */
export function PlansOverview({ pieces, labelOf, onOpen }: { pieces: Piece[]; labelOf: (k: string) => string; onOpen: (section: string) => void }) {
  const inside = pieces.filter((p) => p.section);
  const flows = inside.filter((p) => p.kind === "flow");
  const soon = pieces.flatMap((p) => {
    if (p.kind === "booking") return p.data.start ? [{ id: p.id, title: p.data.title, date: p.data.start, section: p.section }] : [];
    if (p.kind === "flow") return p.data.nodes.filter((n) => n.due && !n.done && !skippedIn(p.data).has(n.id)).map((n) => ({ id: p.id + n.id, title: n.title, date: n.due!, section: p.section }));
    return [];
  }).filter((x) => daysUntil(x.date) >= 0 && daysUntil(x.date) <= 60).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  if (!flows.length && !soon.length) return null;
  return (
    <section className="plan-over">
      <h2 className="bh2">Your plans</h2>
      <div className="po-row">
        {flows.map((p) => {
          const f = p.data as Flow, pr = flowProgress(f);
          return (
            <button key={p.id} className="po-card" onClick={() => onOpen(p.section)}>
              <small>{labelOf(p.section)}</small>
              <b>{f.goal}</b>
              <span className="pc-meter"><i style={{ width: `${pr.pct}%` }} /></span>
              <span className="po-next">{pr.next ? `Next: ${pr.next.title}` : pr.total ? "All done" : "Add the first step"}</span>
            </button>
          );
        })}
        {soon.map((x) => (
          <button key={x.id} className="po-card po-soon" onClick={() => onOpen(x.section)}>
            <small>{countdown(x.date)}</small><b>{x.title}</b><span className="po-next">{shortDay(x.date)}{x.section && ` · ${labelOf(x.section)}`}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
