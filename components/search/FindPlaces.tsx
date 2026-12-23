"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { City } from "@/lib/cities";
import { fmtKm, km, locate } from "@/lib/geo";
import { countFilters, filterPins, GROUPS, inSection, NO_PICKS, picksToParams, SECTIONS, type Picks } from "@/lib/mapFilters";
import { unpackPins, type MapPin } from "@/lib/mapPins";
import { readRange } from "@/lib/ownRange";
import { smallPhoto } from "@/lib/photoSize";
import { searchHref } from "@/lib/searchKinds";
import { findFromParams, findHref, ME, type Spot } from "@/lib/spotKinds";
import Icon from "../Icon";
import { capital, ICONS } from "./words";
import RangePick from "../RangePick";
import NearBox from "./NearBox";

const STEP = 30;
const RINGS = [1, 2, 5, 10, 25];
/** The smallest circle that still leaves a real choice. */
const ENOUGH = 12;

const KNOWN = new Map(Object.values(GROUPS).flatMap((gs) => gs.flatMap((g) => g.options.flatMap((o) => o.kinds.map((k) => [k, g.id === "type" ? 0 : 1] as const)))));
/** "Cafe, Coffee": what a place is, from its kinds. */
export function kindLabel(p: MapPin): string {
  const words = (p.kinds ?? "").split(" ").filter((k) => KNOWN.has(k)).sort((a, b) => KNOWN.get(a)! - KNOWN.get(b)!).slice(0, 2).map((k) => k.replace(/-/g, " "));
  const s = words.join(", ");
  return capital(s);
}

function Row({ p, d }: { p: MapPin; d?: number }) {
  const [broken, setBroken] = useState(false);
  return (
    <Link prefetch={false} href={`/activity/${p.id}`} className="hit find-row">
      <span className="hit-pic"><Icon name={ICONS[p.category] ?? "pin"} size={24} />{p.photo && !broken && <img src={smallPhoto(p.photo, 200)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />}</span>
      <span className="hit-text">
        <b className="ellipsis">{p.title}</b>
        <span className="muted small ellipsis">{[kindLabel(p), d === undefined && p.area].filter(Boolean).join(" · ") || p.address}</span>
        {d !== undefined ? <span className="small ellipsis"><b>{fmtKm(d)}</b>{p.address ? ` · ${p.address}` : ""}</span> : p.address && kindLabel(p) && <span className="muted small ellipsis">{p.address}</span>}
      </span>
    </Link>
  );
}

/**
 * Places that answer "coffee near Wortley", "free things to do" or a kind of place, closest first when there's
 * somewhere to measure from. It uses the map's own list and filters, so both always agree. Your own location is
 * only ever used here in the browser.
 */
export default function FindPlaces({ city, spot, near, initial, extra }: { city: City; spot: Spot | null; near: string; initial: Picks; /** Shown above the list. */ extra?: React.ReactNode }) {
  const [pins, setPins] = useState<MapPin[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [noMe, setNoMe] = useState(false);
  const [picks, setPicks] = useState(initial);
  const [limit, setLimit] = useState(STEP);
  useEffect(() => {
    let off = false;
    setFailed(false);
    fetch(`/api/map/pins?city=${city.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { if (!off) setPins(unpackPins(j)); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [city.id, tries]);
  useEffect(() => {
    if (near !== ME) return;
    let off = false;
    locate().then((here) => { if (off) return; if (here) setMe(here); else setNoMe(true); });
    return () => { off = true; };
  }, [near]);
  // The filters live in the address, so Back from a place returns to the same list.
  // Going back shows the page as it first arrived, so on arrival the address has the last word.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return window.history.replaceState(null, "", findHref(picks, near || undefined));
    arrived.current = true;
    const kept = findFromParams(new URLSearchParams(window.location.search));
    if (kept.near === near && findHref(kept.picks) !== findHref(picks)) setPicks(kept.picks);
  }, [picks, near]);

  const from = near === ME ? me ?? (noMe ? city.center : null) : spot;
  const measured = !!from;
  const origin = from ?? city.center;
  const waiting = near === ME && !from;
  const q = useDeferredValue(picks.q);
  const ring = useMemo(() => {
    if (!pins || !measured) return 0;
    if (picks.within) return picks.within;
    return RINGS.find((r) => filterPins(pins, { ...picks, q, within: r }, origin).length >= ENOUGH) ?? RINGS[RINGS.length - 1];
  }, [pins, picks, q, origin, measured]);
  const found = useMemo(() => {
    if (!pins) return [];
    const list = filterPins(pins, { ...picks, q, within: ring }, origin).map((p) => ({ p, d: measured ? km(origin, p) : undefined }));
    return measured ? list.sort((a, b) => a.d! - b.d!) : list.sort((a, b) => Number(!!b.p.photo) - Number(!!a.p.photo));
  }, [pins, picks, q, ring, origin, measured]);
  const sections = useMemo(() => {
    if (!pins) return [];
    const all = filterPins(pins, { ...picks, on: [], section: "all", q, within: ring }, origin);
    return SECTIONS.map((s) => ({ ...s, n: all.filter((p) => inSection(p, s.id)).length })).filter((s) => s.n > 0 || s.id === picks.section);
  }, [pins, picks, q, ring, origin]);
  const kinds = useMemo(() => (pins && picks.section !== "all" ? countFilters(pins, { ...picks, q, within: ring }, origin).groups.find((g) => g.id === "type")?.options.filter((o) => o.n > 0 || o.on) ?? [] : []), [pins, picks, q, ring, origin]);
  const change = (p: Partial<Picks>) => { setPicks((x) => ({ ...x, ...p })); setLimit(STEP); };

  const picked = GROUPS[picks.section].flatMap((g) => g.options.filter((o) => picks.on.includes(`${g.id}.${o.id}`)).map((o) => o.label));
  const what = [picks.free && "Free", initial.q ? capital(initial.q) : picked.length ? picked.join(", ") : picks.section !== "all" ? SECTIONS.find((s) => s.id === picks.section)!.label : picks.free ? "places" : "Everything"].filter(Boolean).join(" ");
  const where = near === ME ? "near you" : spot ? `near ${spot.title}` : `in ${city.name}`;
  // The map knows a neighbourhood or a place, and opens on the whole city for anywhere else.
  const map = `/map?${new URLSearchParams([...new URLSearchParams(picksToParams({ ...picks, within: 0, area: spot?.id.startsWith("area:") ? spot.title : "" })), ...(spot && !/^(area|spot):/.test(spot.id) ? [["place", spot.id]] : [])])}`;
  return (
    <div className="find">
      <div className="find-head">
        <h1>{what} {where}</h1>
        <Link href={map} className="btn sm"><Icon name="map" size={16} /> Map</Link>
      </div>
      <NearBox key={near} picks={picks} from={near} placeholder={near ? "Near somewhere else" : "Near a place"} />
      {near === ME && noMe && <p className="muted small" role="status">Your location is off, so this measures from {city.centerLabel}.</p>}
      <div className="pills" role="group" aria-label="Kinds of places">
        <button className={`pill ${picks.free ? "on" : ""}`} aria-pressed={picks.free} onClick={() => change({ free: !picks.free })}>Free</button>
        {sections.map((s) => <button key={s.id} className={`pill ${picks.section === s.id ? "on" : ""}`} aria-pressed={picks.section === s.id} onClick={() => change({ section: s.id, on: [] })}>{s.label}{s.id === "all" ? "" : ` ${s.n}`}</button>)}
      </div>
      {kinds.length > 1 && (
        <div className="pills find-kinds" role="group" aria-label="Type">
          {kinds.map((o) => <button key={o.id} className={`pill ${o.on ? "on" : ""}`} aria-pressed={o.on} onClick={() => change({ on: o.on ? picks.on.filter((x) => x !== o.id) : [...picks.on, o.id] })}>{o.label} {o.n}</button>)}
        </div>
      )}
      {measured && pins && <RangePick label="How far" unit="km" upTo small own="My own" presets={RINGS.filter((r) => r < 25 || r === ring).map((r) => ({ v: `0-${r}`, l: `${r} km` }))} value={`0-${ring}`} onChange={(v) => change({ within: readRange(v)?.max || 0 })} />}
      {extra}
      {failed ? <div className="center find-none"><p className="muted">The list didn&apos;t load.</p><button className="btn" onClick={() => setTries((n) => n + 1)}>Try again</button></div>
        : !pins || waiting ? <div className="find-wait" role="status"><span className="sr-only">{waiting ? "Finding you" : "Loading"}</span>{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
        : found.length === 0 ? (
          <div className="center find-none">
            <h2>Nothing here for that</h2>
            <p className="muted">{measured ? "Try a wider distance or fewer filters." : "Try fewer filters."}</p>
            <div className="row" style={{ justifyContent: "center" }}>
              {(picks.free || picks.section !== "all" || picks.on.length > 0) && <button className="btn" onClick={() => change({ ...NO_PICKS, section: "all", q: picks.q })}>Clear filters</button>}
              {picks.q && <Link href={searchHref(picks.q)} className="btn primary">Search all of Lively for “{picks.q}”</Link>}
            </div>
          </div>
        ) : (
          <>
            <p className="muted small find-count" role="status">{found.length} place{found.length === 1 ? "" : "s"}{measured ? `, closest first` : ""}</p>
            <div className="hit-list wide">{found.slice(0, limit).map(({ p, d }) => <Row key={p.id} p={p} d={d} />)}</div>
            {found.length > limit && <div className="center" style={{ marginTop: 14 }}><button className="btn" onClick={() => setLimit(limit + STEP)}>Show more</button></div>}
          </>
        )}
    </div>
  );
}
