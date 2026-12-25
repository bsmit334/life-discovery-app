"use client";
import { heroPhoto } from "@/lib/hero";
import MoreInLively from "./search/MoreInLively";
import Link from "next/link";
import { prettyHours } from "@/lib/hours";
import { useEffect, useMemo, useState } from "react";
import { call } from "@/lib/client";
import { announceSaved, chooseBoards, useSaveChanged } from "@/components/SaveSheet";
import { fmtKm, km, locate } from "@/lib/geo";
import { CITIES, type CityId } from "@/lib/cities";
import PlacePhoto from "./PlacePhoto";
import { unsplash } from "@/lib/photos";
import { outHref, outRel } from "@/lib/affiliate";

export interface EatCard {
  id: string;
  name: string;
  kind: string;
  cuisine: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  website: string;
  hours: string;
  chain: boolean;
  diet: string[];
  patio: boolean;
  /** The place's own website preview photo, when it has one (credited). */
  sitePhoto?: string;
  siteLabel?: string;
}

const KINDS = [
  { id: "all", label: "Everything" },
  { id: "Restaurant", label: "Restaurants" },
  { id: "Café", label: "Cafés" },
  { id: "Bar & pub", label: "Bars & pubs" },
  { id: "Quick bite", label: "Quick bites" },
  { id: "Sweets & bakery", label: "Sweets & bakeries" },
];
const PAGE = 48;
const mapsSearch = (e: EatCard) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.name} ${e.address}`)}`;

export default function FoodGuide({ first, total, local, areas, saved: savedIds, triedCuisines: triedList, cuisines, city = "london" }: { /** The top of the list. The rest is fetched once the page is up. */ first: EatCard[]; total: number; /** How many aren't chains. */ local: number; areas: string[]; saved: string[]; triedCuisines: string[]; cuisines: { name: string; count: number; photo: string }[]; city?: CityId }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [cuisine, setCuisine] = useState("");
  const [area, setArea] = useState("");
  const [localOnly, setLocalOnly] = useState(true);
  const [near, setNear] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [saved, setSaved] = useState(new Set(savedIds));
  const [toast, setToast] = useState("");
  useEffect(() => setLimit(PAGE), [q, kind, cuisine, area, localOnly, near]);

  const triedCuisines = useMemo(() => new Set(triedList), [triedList]);
  const [places, setPlaces] = useState(first);
  const [failed, setFailed] = useState(false);
  const whole = places.length >= total;
  useEffect(() => {
    if (first.length >= total) return;
    let on = true;
    const get = (tries: number): Promise<void> => fetch(`/api/food/places?city=${city}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { if (on) setPlaces(j.places); })
      .catch(() => (tries ? new Promise<void>((r) => setTimeout(r, 2000)).then(() => get(tries - 1)) : void (on && setFailed(true))));
    void get(2);
    return () => { on = false; };
  }, [city, total]); // eslint-disable-line react-hooks/exhaustive-deps
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => {
    const list = places.filter((p) => {
      if (kind !== "all" && p.kind !== kind) return false;
      if (cuisine && p.cuisine !== cuisine) return false;
      if (area && p.area !== area) return false;
      if (localOnly && p.chain) return false;
      if (!terms.length) return true;
      const hay = `${p.name} ${p.cuisine} ${p.kind} ${p.area} ${p.address} ${p.diet.join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    if (!near) return list.map((p) => ({ p, d: null as number | null }));
    return list.map((p) => ({ p, d: km(near, p) })).sort((a, b) => a.d - b.d);
  }, [places, kind, cuisine, area, localOnly, near, terms.join(" ")]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleNear() {
    if (near) return setNear(null);
    const here = await locate();
    setNear(here ? { ...here, label: "you" } : { ...CITIES[city].center, label: "downtown" });
  }
  useSaveChanged((t, on) => { if (t.activityId) setSaved((s) => { const n = new Set(s); if (on) n.add(t.activityId!); else n.delete(t.activityId!); return n; }); });
  async function save(p: EatCard) {
    try {
      await call("/api/feedback", { activityId: p.id, action: "want_to_try" });
      setSaved((s) => new Set(s).add(p.id));
      announceSaved({ activityId: p.id }, `Saved ${p.name}`);
    } catch (e) {
      setToast((e as Error).message);
    }
    setTimeout(() => setToast(""), 1800);
  }
  function surprise() {
    const pool = shown.length ? shown : places.map((p) => ({ p, d: null }));
    const pick = pool[Math.floor(Math.random() * pool.length)].p;
    window.location.href = `/activity/${pick.id}`;
  }

  return (
    <>
      <section className="guide-hero" style={heroPhoto("1517248135467-4c7edcad34c4")}>
        <div>
          <span className="guide-kicker">Food guide · {CITIES[city].full}</span>
          <h1>Eat your way around {CITIES[city].name}</h1>
          <p>{total} restaurants, cafés, bars and bakeries. Find somewhere new tonight.</p>
          <div className="row">
            <button className="btn primary" onClick={surprise}>Pick somewhere for me</button>
            <Link prefetch={false} className="btn" href="/map?filter=food">See them on the map</Link>
          </div>
        </div>
      </section>

      <div className="passport">
        <div>
          <b>Food passport</b>
          <span className="muted small"> · {triedCuisines.size} of {cuisines.length} cuisines tried · {saved.size} {saved.size === 1 ? "spot" : "spots"} saved</span>
        </div>
        <div className="passport-stamps">
          {cuisines.map((c) => <span key={c.name} className={`pstamp ${triedCuisines.has(c.name) ? "on" : ""}`} title={c.name}>{triedCuisines.has(c.name) ? "✓" : ""}</span>)}
        </div>
        <span className="muted small">Mark a place as “Tried” on your Life Board to stamp its cuisine.</span>
      </div>

      <div className="cuisine-rail">
        {cuisines.map((c) => (
          <button key={c.name} className={`cuisine ${cuisine === c.name ? "on" : ""}`} onClick={() => setCuisine(cuisine === c.name ? "" : c.name)}>
            <img src={unsplash(c.photo, 160, 1)} alt="" loading="lazy" />
            <span>{c.name}</span>
          </button>
        ))}
      </div>

      <div className="guide-search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a name, dish or street (try “ramen”, “Richmond”, “vegan”)" />
        <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area">
          <option value="">All areas</option>
          {areas.map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      <div className="pills">
        {KINDS.map((k) => <button key={k.id} className={`pill ${kind === k.id ? "on" : ""}`} onClick={() => setKind(k.id)}>{k.label}</button>)}
        <button className={`pill ${localOnly ? "on" : ""}`} onClick={() => setLocalOnly((v) => !v)}>Local spots only</button>
        <button className={`pill ${near ? "on" : ""}`} onClick={toggleNear}>{near ? `Nearest to ${near.label}` : "Near me"}</button>
      </div>

      <p className="muted small" style={{ margin: "4px 4px 12px" }}>
        {whole || failed ? <>{shown.length} place{shown.length === 1 ? "" : "s"}</> : !q && kind === "all" && !cuisine && !area && !near ? <>{localOnly ? local : total} places</> : "Finding places…"}
        {cuisine && <> · {cuisine} <button className="linkish" onClick={() => setCuisine("")}>clear</button></>}
        {localOnly && " · chains hidden"}
      </p>

      <div className="eat-grid">
        {shown.slice(0, limit).map(({ p, d }) => (
          <article key={p.id} className="eat-card">
            <Link prefetch={false} href={`/activity/${p.id}`} className="eat-photo">
              <PlacePhoto src={p.sitePhoto} by={p.siteLabel} />
              <span className="eat-tag">{p.cuisine}</span>
            </Link>
            <div className="eat-body">
              <Link prefetch={false} href={`/activity/${p.id}`}><b className="ellipsis">{p.name}</b></Link>
              <span className="muted small ellipsis">{p.kind} · {p.area}{d != null ? ` · ${fmtKm(d)}` : ""}</span>
              <span className="small ellipsis">{p.address}</span>
              {p.hours && <span className="muted small ellipsis" title={prettyHours(p.hours)}>{prettyHours(p.hours)}</span>}
              <div className="eat-tags">
                {!p.chain && <span className="chip mini">Local</span>}
                {p.patio && <span className="chip mini">Patio</span>}
                {p.diet.map((x) => <span key={x} className="chip mini">{x.replace("_", "-")}</span>)}
              </div>
              <div className="row" style={{ marginTop: 6 }}>
                <button className={`btn sm ${saved.has(p.id) ? "dark" : "primary"}`} onClick={() => (saved.has(p.id) ? chooseBoards({ activityId: p.id }) : save(p))}>{saved.has(p.id) ? "Saved" : "Want to try"}</button>
                {p.website ? <a className="btn sm" href={outHref(p.website, { src: "food" })} target="_blank" rel={outRel(p.website)}>Website ↗︎</a> : <a className="btn sm" href={outHref(mapsSearch(p), { src: "food" })} target="_blank" rel={outRel(mapsSearch(p))}>Menu & reviews ↗︎</a>}
                <Link prefetch={false} className="btn sm" href={`/map?place=${p.id}`} aria-label="Show on map">Map</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      {shown.length > limit && <div className="center" style={{ margin: 20 }}><button className="btn" onClick={() => setLimit((l) => l + PAGE)}>Show more{whole && ` (${shown.length - limit} left)`}</button></div>}
      {!shown.length && (whole || failed) && <div className="center" style={{ padding: 40 }}><p className="muted">Nothing matches. Try turning off “Local spots only” or clearing the search.</p></div>}
      {!shown.length && whole && <MoreInLively q={q} />}
      <p className="muted small center" style={{ margin: "24px 8px" }}>
        {city === "toronto" ? "Places come from Overture Maps open data." : "Places come from OpenStreetMap (© OpenStreetMap contributors)."} A photo with a credit is the restaurant&apos;s own. The rest show the type of food, not the restaurant. Missing a spot? It may not be on the map yet; businesses can add themselves on the <Link prefetch={false} href="/business" className="linkish">For businesses</Link> page.
      </p>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
