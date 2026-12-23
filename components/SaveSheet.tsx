"use client";
// Pick the boards something is saved to. A quick save goes to the Life Board in one tap; the message that
// confirms it has "Choose boards", and so does anything already saved. Mounted once, in the page layout.
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Icon from "./Icon";
import { call } from "@/lib/client";
import type { SavePlaces, SaveTarget } from "@/lib/savePlaces";

const SAVED = "lively:saved", CHOOSE = "lively:choose-boards", CHANGED = "lively:save-changed";
const fire = (name: string, detail: unknown) => window.dispatchEvent(new CustomEvent(name, { detail }));
/** Say it's saved, with the way to pick other boards. */
export const announceSaved = (t: SaveTarget, text = "Saved to your Life Board") => fire(SAVED, { t, text });
export const chooseBoards = (t: SaveTarget) => fire(CHOOSE, t);
/** Hear when something was saved or taken off every board from the sheet, so a bookmark can match. */
export function useSaveChanged(fn: (t: SaveTarget, saved: boolean) => void) {
  const latest = useRef(fn);
  useEffect(() => { latest.current = fn; });
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ t: SaveTarget; saved: boolean }>).detail; latest.current(d.t, d.saved); };
    window.addEventListener(CHANGED, on);
    return () => window.removeEventListener(CHANGED, on);
  }, []);
}

const said = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names[0]} and ${names.length - 1} more boards`);

export default function SaveSheet() {
  const router = useRouter();
  const path = usePathname();
  const [toast, setToast] = useState<{ t: SaveTarget | null; text: string } | null>(null);
  const [target, setTarget] = useState<SaveTarget | null>(null);
  const [data, setData] = useState<SavePlaces | null>(null);
  const [main, setMain] = useState(true);
  const [section, setSection] = useState<string | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const [making, setMaking] = useState(false);
  const [name, setName] = useState("");
  const [inside, setInside] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const opening = useRef(0);

  async function open(t: SaveTarget) {
    const turn = ++opening.current;
    setToast(null); setTarget(t); setData(null); setError(""); setMaking(false); setName(""); setInside(false);
    try {
      const d = await call<SavePlaces>(`/api/board/places?${new URLSearchParams(t as Record<string, string>)}`, undefined, "GET");
      if (turn !== opening.current) return;
      setData(d); setMain(d.main); setSection(d.section); setOn(d.boards.filter((b) => b.on).map((b) => b.id));
    } catch (e) {
      if (turn === opening.current) setError((e as Error).message);
    }
  }
  const close = () => { opening.current++; setTarget(null); };
  useEffect(() => {
    const saved = (e: Event) => setToast((e as CustomEvent).detail);
    const choose = (e: Event) => void open((e as CustomEvent<SaveTarget>).detail);
    window.addEventListener(SAVED, saved);
    window.addEventListener(CHOOSE, choose);
    return () => { window.removeEventListener(SAVED, saved); window.removeEventListener(CHOOSE, choose); };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.t ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => { opening.current++; setTarget(null); }, [path]);

  async function make() {
    if (!data || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const b = await call<{ id: string; inside: boolean; name: string }>("/api/board/places", { name, inside });
      if (b.inside) {
        setData({ ...data, sections: data.sections.some((s) => s.key === b.id) ? data.sections : [...data.sections, { key: b.id, name: b.name }] });
        setMain(true); setSection(b.id);
      } else {
        setData({ ...data, boards: [...data.boards, { id: b.id, name: b.name, on: false, owner: null, people: 0, visibility: "private", full: false }] });
        setOn((xs) => [...xs, b.id]);
      }
      setMaking(false); setName("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const none = !main && on.length === 0;
  async function save() {
    if (!target || !data) return;
    setBusy(true);
    setError("");
    try {
      await call("/api/board/places", { ...target, main, boards: on, ...(section !== data.section ? { section } : {}) }, "PUT");
      fire(CHANGED, { t: target, saved: !none });
      const names = [...(main ? [section ? data.sections.find((s) => s.key === section)!.name : "your Life Board"] : []), ...data.boards.filter((b) => on.includes(b.id)).map((b) => b.name)];
      setToast({ t: null, text: none ? "Not saved any more" : `Saved to ${said(names)}` });
      setTarget(null);
      // The board keeps its own copy of the look while it's open, so it starts fresh.
      if (path === "/board") window.location.reload();
      // Only the page of the thing itself: refreshing a feed would reshuffle it and lose your place.
      else if (path.startsWith("/activity/")) router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const sees = (b: SavePlaces["boards"][number]) =>
    b.owner ? `${b.owner.split(" ")[0]}'s board, you can add to it` : [b.people > 0 && `Shared with ${b.people} ${b.people === 1 ? "person" : "people"}`, b.visibility === "public" ? "Everyone can see it" : b.visibility === "friends" ? "Your friends can see it" : b.people ? "" : "Only you"].filter(Boolean).join(". ");
  const row = (key: string, label: string, hint: string, ticked: boolean, flip: () => void, off = false) => (
    <button key={key} role="checkbox" aria-checked={ticked} className={ticked ? "on" : ""} disabled={off || busy} onClick={flip}>
      <span><b>{label}</b><small>{hint}</small></span><i aria-hidden>{ticked && <Icon name="check" size={14} />}</i>
    </button>
  );

  return (
    <>
      {toast && (
        <div className="toast toast-row" role="status">
          <span className="ellipsis">{toast.text}</span>
          {toast.t && <button onClick={() => void open(toast.t!)}>Choose boards</button>}
        </div>
      )}
      {target && (
        <div className="modal-back" onClick={() => !busy && close()}>
          <div className="modal stack save-sheet" role="dialog" aria-modal="true" aria-label="Save to" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Save to</h2>
              <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" size={18} /></button>
            </div>
            {!data ? !error && <p className="muted" style={{ minHeight: 120 }}>Getting your boards...</p> : (
              <>
                <div className="save-list">
                  {row("main", "Life Board", section ? `In ${data.sections.find((s) => s.key === section)?.name}` : "Your main board", main, () => setMain(!main))}
                  {main && data.sections.length > 0 && (
                    <div className="save-inside" role="group" aria-label="Where on your Life Board">
                      <button className={`pill ${!section ? "on" : ""}`} aria-pressed={!section} onClick={() => setSection(null)}>On the board itself</button>
                      {data.sections.map((s) => <button key={s.key} className={`pill ${section === s.key ? "on" : ""}`} aria-pressed={section === s.key} onClick={() => setSection(s.key)}>{s.name}</button>)}
                    </div>
                  )}
                  {data.boards.map((b) => { const t = on.includes(b.id); return row(b.id, b.name, b.full && !t ? "This board is full" : sees(b), t, () => setOn((xs) => (t ? xs.filter((x) => x !== b.id) : [...xs, b.id])), b.full && !t); })}
                </div>
                {making ? (
                  <div className="save-new">
                    <input autoFocus value={name} maxLength={40} aria-label="Name for the new board" placeholder="Name it, e.g. Summer 2027" onChange={(e) => { setName(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void make(); } }} />
                    <div className="pills">
                      {data.canMake && <button className={`pill ${!inside ? "on" : ""}`} aria-pressed={!inside} onClick={() => setInside(false)}>Its own board</button>}
                      <button className={`pill ${inside ? "on" : ""}`} aria-pressed={inside} onClick={() => setInside(true)}>Inside my Life Board</button>
                    </div>
                    <div className="row"><button className="btn dark" disabled={!name.trim() || busy} onClick={make}>Create</button><button className="btn" onClick={() => setMaking(false)}>Cancel</button></div>
                  </div>
                ) : <button className="btn save-make" onClick={() => { setMaking(true); setInside(!data.canMake); }}><Icon name="plus" size={16} /> New board</button>}
                {none && data.itemId && <p className="who-note warn small" style={{ margin: 0 }}>It won&apos;t be saved anywhere.{data.hasDetail ? " The notes, date or place you added to it go too." : ""}</p>}
              </>
            )}
            {error && <p className="error small" style={{ margin: 0 }}>{error}</p>}
            {data && !making && <button className="btn primary block" disabled={busy || (none && !data.itemId)} onClick={save}>{busy ? "Saving..." : none ? (data.itemId ? "Remove this save" : "Pick a board") : "Save"}</button>}
          </div>
        </div>
      )}
    </>
  );
}
