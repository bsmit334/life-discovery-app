"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import SearchBox from "./search/SearchBox";
import { ResultGroup, SearchTabs, TopResult } from "./search/SearchResults";
import { fmtKm, km, locate } from "@/lib/geo";
import { CITIES, type CityId } from "@/lib/cities";
import PinGrid from "./PinGrid";
import StoryRow from "./StoryRow";
import { RatingBadge } from "./Stars";
import { readRange } from "@/lib/ownRange";
import Icon from "./Icon";
import RangePick from "./RangePick";
import { isCapped, searchHref, type SearchGroup, type SearchGroupId } from "@/lib/searchKinds";
import type { CardRec } from "@/lib/recommend";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export interface TopRatedItem { id: string; title: string; photo?: string; sub: string; avg: number; count: number }

export interface FoundEvent { id: string; title: string; when: string; venue: string; photo: string }

export default function Discover({ recs, q, cat, events = [], found = [], kind = null, city = "london", top = [] }: { recs: CardRec[]; q: string; cat: Category | "all"; events?: FoundEvent[]; /** What a search found across the whole app, best group first. */ found?: SearchGroup[]; /** Showing one kind of result. */ kind?: SearchGroupId | null; city?: CityId; top?: TopRatedItem[] }) {
  const router = useRouter();
  const [near, setNear] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [radius, setRadius] = useState(10);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const saved = sessionStorage.getItem("near");
    if (saved) setNear(JSON.parse(saved));
  }, []);
  const setNearAndSave = (v: typeof near) => {
    setNear(v);
    if (v) sessionStorage.setItem("near", JSON.stringify(v));
    else sessionStorage.removeItem("near");
  };
  async function nearMe() {
    if (near) return setNearAndSave(null);
    setAsking(true);
    const here = await locate();
    setAsking(false);
    setNearAndSave(here ? { ...here, label: "you" } : { ...CITIES[city].center, label: CITIES[city].centerLabel });
  }
  // Kept between renders: the grid starts over at the top whenever its list changes.
  const shown = useMemo(() => (cat === "all" ? recs : recs.filter((r) => r.activity.category === cat)), [recs, cat]);
  const located = useMemo(() => near
    ? shown
        .filter((r) => r.activity.lat != null && r.activity.lng != null)
        .map((r) => ({ r, d: km(near, { lat: r.activity.lat!, lng: r.activity.lng! }) }))
        .filter((x) => x.d <= radius)
        .sort((a, b) => a.d - b.d)
        .map(({ r, d }) => ({ ...r, reasons: [`${fmtKm(d)}${r.activity.address ? ` · ${r.activity.address}` : ""}`, ...r.reasons] }))
    : shown, [near, shown, radius]);
  // Searching "pizza" used to show the same stock pizza 30 times. Places without their own photo read better as a list.
  const isRow = (r: CardRec) => !!q && !!r.activity.placeKind && !r.activity.media.site;
  const rows = useMemo(() => located.filter(isRow), [located, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => located.filter((r) => !isRow(r)), [located, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const [allRows, setAllRows] = useState(false);
  useEffect(() => setAllRows(false), [q, cat]);
  const go = (c: Category | "all") => router.push(`/discover?${new URLSearchParams({ ...(q ? { q } : {}), ...(q ? { in: "places" } : {}), ...(c !== "all" ? { cat: c } : {}) })}`);
  // Searching: a short list of every kind that matched, best first. Places and events have their own look once picked.
  const places = !q || kind === "places";
  const top1 = !kind && found[0]?.hits[0]?.score >= 60 ? found[0].hits[0] : undefined;
  const lists = found.filter((g) => (kind ? g.id === kind && kind !== "places" : true))
    .map((g) => ({ ...g, hits: g.hits.filter((h) => h.key !== top1?.key && !(kind === "events" && h.key.startsWith("event:"))) }))
    .filter((g) => g.hits.length > 0);
  const total = found.reduce((n, g) => n + g.hits.length, 0);
  const browsing = !q || total > 0;

  return (
    <>
      <h1 className="sr-only">{q ? `Search results for ${q}` : "Explore"}</h1>
      <Suspense fallback={<div className="search explore-search" />}><SearchBox className="search explore-search" /></Suspense>
      {!q && <StoryRow />}
      {q && <SearchTabs q={q} kind={kind} groups={found} />}
      {places && browsing && <div className="pills">
        {!q && <Link href="/people" className="pill hub"><Icon name="adduser" size={16} /> Find friends</Link>}
        <button className={`pill ${near ? "on" : ""}`} onClick={nearMe} disabled={asking}>{asking ? "Finding you…" : "Near me"}</button>
        {!q && <Link href="/map" className="pill mobile-only">Map</Link>}
        <button className={`pill ${cat === "all" ? "on" : ""}`} onClick={() => go("all")}>{q ? "All topics" : "For you"}</button>
        {CATEGORIES.map((c) => <button key={c} className={`pill ${cat === c ? "on" : ""}`} onClick={() => go(c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>}
      {q && total > 0 && <p className="muted search-count" role="status">{kind ? `Results` : `${total}${found.some(isCapped) ? "+" : ""} result${total === 1 ? "" : "s"}`} for “{q}” · <Link href="/discover" className="linkish">Clear</Link></p>}
      {top1 && <TopResult hit={top1} />}
      {events.length > 0 && (
        <section style={{ margin: "0 0 18px" }}>
          <h2 className="section-title" style={{ margin: "6px 4px 10px" }}>Events</h2>
          <div className="shelf">
            {events.map((e) => (
              <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="shelf-card">
                <img src={e.photo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                <div className="pin-title">{e.title}</div>
                <div className="pin-why">{[e.when, e.venue].filter(Boolean).join(" · ")}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {lists.map((g) => <ResultGroup key={g.id} q={q} group={kind === "events" ? { ...g, label: "From business pages" } : g} all={!!kind} />)}
      {near && places && (
        <div style={{ margin: "0 4px 14px" }}>
          <RangePick label={`How far from ${near.label}`} unit="km" upTo small own="My own" presets={[2, 5, 10, 25].map((r) => ({ v: `0-${r}`, l: `${r} km` }))} value={`0-${radius}`} onChange={(v) => setRadius(readRange(v)?.max || 10)} />
          {near.label !== "you" && <p className="muted small" style={{ margin: "6px 0 0" }}>Location is off, so we measured from downtown.</p>}
        </div>
      )}
      {cat === "all" && !q && !near && (
        <section className="top-rated">
          <div className="row between" style={{ margin: "4px 4px 10px" }}>
            <h2 className="section-title" style={{ margin: 0 }}>{top.length ? "Top rated by members" : "Picked for you"}</h2>
            <Link href="/add" className="btn sm"><Icon name="plus" size={16} /> Add a place</Link>
          </div>
          {top.length > 0 ? (
            <div className="place-row">
              {top.map((t) => (
                <Link prefetch={false} key={t.id} href={`/activity/${t.id}#ratings`} className="place-chip">
                  {t.photo ? <img src={t.photo} alt="" loading="lazy" /> : <span className="chip-fallback" />}
                  <span>
                    <b className="ellipsis">{t.title}</b>
                    <RatingBadge avg={t.avg} count={t.count} size={12} />
                    <span className="muted small ellipsis">{t.sub}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      )}
      {places && rows.length > 0 && (
        <section style={{ margin: "0 0 22px" }}>
          <h2 className="section-title" style={{ margin: "6px 4px 10px" }}>Places</h2>
          <div className="place-row">
            {(allRows ? rows : rows.slice(0, 8)).map(({ activity: a, reasons }) => (
              <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="place-chip">
                {a.media.url ? <img src={a.media.url} alt="" loading="lazy" /> : <span className="chip-fallback" />}
                <span>
                  <b className="ellipsis">{a.title}</b>
                  <span className="muted small ellipsis">{near ? reasons[0] : [a.costText, a.address].filter((t) => t && !/^check /i.test(t)).join(" · ")}</span>
                </span>
              </Link>
            ))}
          </div>
          {!allRows && rows.length > 8 && <div className="center" style={{ marginTop: 12 }}><button className="btn sm" onClick={() => setAllRows(true)}>Show all {rows.length} places</button></div>}
        </section>
      )}
      {q && places && cards.length > 0 && rows.length > 0 && <h2 className="section-title" style={{ margin: "6px 4px 10px" }}>Ideas</h2>}
      {(places || !total) && <PinGrid
        recs={cards}
        empty={rows.length > 0 ? null :
          <div className="center" style={{ padding: "60px 20px" }}>
            <h2>{near && places && browsing ? `Nothing within ${radius} km` : q ? total ? `No places or ideas for “${q}”` : `Nothing in Lively for “${q}” yet` : "Nothing here yet"}</h2>
            <p className="muted">{near && places && browsing ? "Try a wider distance." : q ? "Check the spelling, or try one simpler word like pizza, climbing or music." : "Try another topic."}</p>
            <div className="row" style={{ justifyContent: "center" }}>
              {q && <Link href="/discover" className="btn primary">Browse everything</Link>}
              <Link href="/add" className="btn">Add a place</Link>
            </div>
          </div>
        }
      />}
      {kind && !places && total > 0 && !lists.length && !events.length && <p className="muted center" style={{ padding: "40px 20px" }}>None of these for “{q}”. <Link href={searchHref(q)} className="linkish">See everything</Link></p>}
    </>
  );
}
