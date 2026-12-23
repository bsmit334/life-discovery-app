"use client";
import { useEffect, useMemo, useRef } from "react";
import { DISTANCES, NO_PICKS, SECTIONS, countFilters, countPicks, kmOf, type Counted, type Picks } from "@/lib/mapFilters";
import type { MapPin } from "@/lib/mapPins";
import { readRange } from "@/lib/ownRange";
import Icon from "./Icon";
import type { Mine } from "@/lib/mapMine";
import RangePick from "./RangePick";

interface Props {
  pins: MapPin[];
  picks: Picks;
  onPicks: (p: Picks) => void;
  /** Only your saved places, or only places with someone going. */
  mine: Mine;
  onMine: (m: Mine) => void;
  /** Set when one day other than tonight is showing. */
  dayLabel?: string;
  /** Where distances are measured from, and what to call it. */
  from: { lat: number; lng: number };
  fromLabel: string;
  located: boolean;
  onLocate: () => void;
  found: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  loading: boolean;
  showPosts: boolean;
  setShowPosts: (on: boolean) => void;
}

export const sectionLabel = (p: Picks) => (p.section === "all" ? "everything" : SECTIONS.find((s) => s.id === p.section)!.label.toLowerCase());

/** The section buttons, the quick row inside the chosen section, and the panel with every filter for it. */
export default function MapFilters({ pins, picks, onPicks, mine, onMine, dayLabel, from, fromLabel, located, onLocate, found, open, setOpen, loading, showPosts, setShowPosts }: Props) {
  const counts = useMemo(() => countFilters(pins, picks, from), [pins, picks, from]);
  const n = countPicks(picks);
  const quick = (counts.groups[0]?.options ?? []).filter((o) => o.n || o.on);
  /** Picks from the rest of the panel, shown in the row so they can be seen and removed with it closed. */
  const others = counts.groups.slice(1).flatMap((g) => g.options.filter((o) => o.on));
  const set = (part: Partial<Picks>) => onPicks({ ...picks, ...part });
  const toggle = (id: string) => set({ on: picks.on.includes(id) ? picks.on.filter((x) => x !== id) : [...picks.on, id] });
  const clear = () => onPicks({ ...NO_PICKS, section: picks.section });

  const button = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { row.current?.scrollTo({ left: 0 }); panel.current?.scrollTo({ top: 0 }); }, [picks.section]);
  const close = () => { setOpen(false); button.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pill = (o: Counted) => (
    <button key={o.id} type="button" className={`pill ${o.on ? "on" : ""}`} aria-pressed={o.on} disabled={!o.n && !o.on} onClick={() => toggle(o.id)}>
      {o.label} <span className="mf-n">{o.n.toLocaleString("en-CA")}</span>
    </button>
  );
  const flip = (key: "free" | "noChains" | "website", label: string, left: number) => (left > 0 || picks[key]) && (
    <label className="switch-row mf-switch"><span>{label} <span className="mf-n">{left.toLocaleString("en-CA")}</span></span><input type="checkbox" checked={picks[key]} onChange={(e) => set({ [key]: e.target.checked })} /></label>
  );

  return (
    <>
      <div className="map-filters">
        <div className="pills" role="group" aria-label="Sections">
          {SECTIONS.map((s) => <button key={s.id} className={`pill ${picks.section === s.id ? "on" : ""}`} aria-pressed={picks.section === s.id} onClick={() => onPicks({ ...NO_PICKS, section: s.id })}>{s.label}</button>)}
          <button className={`pill ${showPosts ? "on" : ""}`} onClick={() => setShowPosts(!showPosts)}>Posts {showPosts ? "on" : "off"}</button>
        </div>
        <div className="pills mf-quick" ref={row} role="group" aria-label={`Filters for ${sectionLabel(picks)}`}>
          <button ref={button} className={`pill mf-open ${n ? "has" : ""}`} aria-expanded={open} aria-controls="map-filter-panel" onClick={() => setOpen(!open)}>
            <Icon name="filter" size={16} /> {n ? `Filters (${n})` : "Search and filter"}
          </button>
          {n > 0 && <button className="pill" onClick={clear}>Clear</button>}
          {dayLabel && <button type="button" className="pill on" aria-pressed onClick={() => onMine("")}><Icon name="people" size={14} /> {dayLabel} <Icon name="x" size={12} /></button>}
          {MINE.map((m) => <button key={m.id} type="button" className={`pill ${mine === m.id ? "on" : ""}`} aria-pressed={mine === m.id} onClick={() => onMine(mine === m.id ? "" : m.id)}><Icon name={m.icon} size={14} /> {m.label}</button>)}
          {picks.q.trim() && <button className="pill on" onClick={() => set({ q: "" })} aria-label={`Remove search ${picks.q}`}><span className="mf-q ellipsis">{picks.q.trim()}</span> <Icon name="x" size={12} /></button>}
          {picks.area && <button className="pill on" onClick={() => set({ area: "" })} aria-label={`Remove area ${picks.area}`}>{picks.area} <Icon name="x" size={12} /></button>}
          {others.map((o) => <button key={o.id} className="pill on" onClick={() => toggle(o.id)} aria-label={`Remove ${o.label}`}>{o.label} <Icon name="x" size={12} /></button>)}
          {quick.map(pill)}
        </div>
      </div>

      {open && (
        <div className="mf-panel" id="map-filter-panel" role="dialog" aria-label={`Filter ${sectionLabel(picks)}`}>
          <div className="mf-head">
            <b>{SECTIONS.find((s) => s.id === picks.section)!.label}</b>
            <button className="icon-btn" onClick={close} aria-label="Close filters"><Icon name="x" size={18} /></button>
          </div>
          <div className="mf-body" ref={panel}>
            <form className="mf-search" role="search" onSubmit={(e) => { e.preventDefault(); close(); }}>
              <Icon name="search" size={16} />
              <input type="search" enterKeyHint="search" value={picks.q} maxLength={80} onChange={(e) => set({ q: e.target.value })} aria-label={`Search ${sectionLabel(picks)}`} placeholder={PLACEHOLDER[picks.section]} />
            </form>
            {counts.groups.filter((g) => g.options.some((o) => o.n || o.on)).map((g) => (
              <fieldset key={g.id} className="mf-group">
                <legend>{g.label}</legend>
                <div className="mf-pills">{g.options.map(pill)}</div>
              </fieldset>
            ))}
            {(counts.areas.length > 1 || picks.area) && (
              <div className="mf-group mf-two">
                <label>Area
                  <select value={picks.area} onChange={(e) => set({ area: e.target.value })}>
                    <option value="">Anywhere</option>
                    {counts.areas.map((a) => <option key={a.name} value={a.name}>{a.name} ({a.n})</option>)}
                  </select>
                </label>
              </div>
            )}
            <div className="mf-group">
              <RangePick label="Distance" unit="km" upTo own="My own" presets={[{ v: "", l: "Any" }, ...DISTANCES.map((d) => ({ v: `0-${d}`, l: `${d} km` }))]} value={picks.within ? `0-${picks.within}` : ""}
                onChange={(v) => { const within = kmOf(readRange(v)?.max); if (within && !picks.within) onLocate(); set({ within }); }} />
            </div>
            {picks.within > 0 && <p className="muted small mf-from">Measured from {fromLabel}.{located ? "" : " Turn on location to measure from where you are."}</p>}
            <div className="mf-group">
              {flip("free", "Free to visit", counts.free)}
              {flip("noChains", "Hide chains", counts.noChains)}
              {flip("website", "Has a website", counts.website)}
            </div>
          </div>
          <div className="mf-foot">
            <button className="btn" onClick={clear} disabled={!n}>Clear</button>
            <button className="btn primary" onClick={close}>{loading ? "Loading places…" : found ? `Show ${found.toLocaleString("en-CA")} place${found === 1 ? "" : "s"}` : "No places match"}</button>
          </div>
        </div>
      )}
    </>
  );
}

const MINE: { id: "saved" | "tonight" | "weekend"; label: string; icon: string }[] = [
  { id: "saved", label: "Saved", icon: "bookmarked" }, { id: "tonight", label: "Going tonight", icon: "people" }, { id: "weekend", label: "Going this weekend", icon: "people" },
];
const PLACEHOLDER: Record<Picks["section"], string> = {
  all: "Search every place", food: "Try ramen, halal or a name", active: "Try karate, trail or a name", courts: "Search courts", nightlife: "Try karaoke, jazz or a name",
  style: "Try vintage or a shop's name", creative: "Try pottery, film or a name", learning: "Try library, museum or a name", community: "Try comics, records or a name", career: "Search career places", travel: "Try beach, wine or a town",
};
