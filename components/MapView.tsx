"use client";
import { searchHref } from "@/lib/searchKinds";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { call } from "@/lib/client";
import { announceSaved, useSaveChanged } from "@/components/SaveSheet";
import { fmtKm, km, locate } from "@/lib/geo";
import type { City } from "@/lib/cities";
import { CATEGORY_LABELS, type PostView } from "@/lib/types";
import { unpackPins, type MapPin, type MapPinDetails } from "@/lib/mapPins";
import { countPicks, filterPins, picksFromParams, picksToParams, NO_PICKS, type Picks } from "@/lib/mapFilters";
import { smallPhoto } from "@/lib/photoSize";
import { slidesOf } from "@/lib/postMedia";
import Icon from "./Icon";
import VideoStill from "./VideoStill";
import MapFilters from "./MapFilters";
import { cleanMine, isDay, type Mine } from "@/lib/mapMine";
import GoingButton from "./GoingButton";
import type { GoingSummary, Night, PlaceCrowd } from "@/lib/going";
import { outHref, outRel } from "@/lib/affiliate";

const COLOR: Record<string, string> = { food: "#e8553f", movement: "#16a34a", creative: "#a855f7", collecting: "#b45309", learning: "#2563eb", community: "#db2777", career: "#0f766e", travel: "#0891b2", nightlife: "#4c1d95" };
const pinColor = (a: MapPin) =>
  a.placeKind === "eatery" ? COLOR.food : a.placeKind === "gym" || a.placeKind === "court" || a.placeKind === "park" ? COLOR.movement : COLOR[a.category] ?? "#262626";
const Dot = ({ a }: { a: MapPin }) => <span className="map-dot" style={{ background: pinColor(a) }} aria-hidden />;

/** The place's own photo, or its colour dot when there's none or it won't load. */
function PinPhoto({ pin, width, className }: { pin: MapPin; width: number; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!pin.photo || failed) return <span className={`${className} map-row-ph`}><Dot a={pin} /></span>;
  return <img className={className} src={smallPhoto(pin.photo, width)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

const pinIcon = (lib: typeof Leaflet, p: MapPin, on: boolean) => lib.divIcon({
  className: "", html: `<div class="map-pin ${on ? "sel" : ""}"><span style="background:${pinColor(p)}"></span></div>`, iconSize: [28, 28], iconAnchor: [14, 14],
});

/** The viewer's own layer: only their saved places, or only places with someone going. */
export type { Mine };
interface MineData { saved: string[]; tonight: PlaceCrowd[]; weekend: PlaceCrowd[]; day?: { date: string; places: PlaceCrowd[] } }

/** A pin with a friend's face, or the number going. Built from elements, so nothing a member typed is read as HTML. */
function crowdIcon(lib: typeof Leaflet, c: PlaceCrowd) {
  const box = document.createElement("div");
  box.className = "map-crowd";
  const p = c.people[0];
  if (p) {
    const face = document.createElement(p.avatarUrl ? "img" : "span");
    face.className = "map-crowd-face";
    if (p.avatarUrl) { (face as HTMLImageElement).src = p.avatarUrl; (face as HTMLImageElement).alt = ""; } else face.textContent = (p.name || p.username || "?").slice(0, 1).toUpperCase();
    box.append(face);
  }
  const rest = p ? c.count - 1 : c.count;
  if (rest > 0 || !p) {
    const n = document.createElement("b");
    n.textContent = p ? `+${rest}` : rest > 0 ? String(rest) : "You";
    box.append(n);
  }
  return lib.divIcon({ className: "", html: box, iconSize: [44, 28], iconAnchor: [22, 36] });
}
const crowdText = (c: PlaceCrowd) => { const names = c.people.slice(0, 2).map((p) => p.username).join(", "); return names ? `${names}${c.count > c.people.slice(0, 2).length ? ` and ${c.count - c.people.slice(0, 2).length} more` : ""} going` : c.count ? `${c.count} going` : "You're going"; };

/** More pins than this on screen are drawn as light dots: thousands of real pins make phones stutter. */
const MAX_PINS = 120;

// Spread posts at the same place into a small ring so each one can be tapped.
function postPoint(p: PostView, place: MapPin, i: number, n: number) {
  if (n === 1) return { lat: place.lat + 0.0004, lng: place.lng + 0.0005 };
  const ang = (2 * Math.PI * i) / n;
  return { lat: place.lat! + 0.0005 * Math.sin(ang), lng: place.lng! + 0.0007 * Math.cos(ang) };
}

export default function MapView({ city, places: given, posts, initialPlace, initialPicks, initialMine = "", signedIn, nights, focus: idea }: { city: City; /** Left out for the whole city: the map fetches those itself. */ places: MapPin[] | null; posts: PostView[]; initialPlace?: MapPin; initialPicks: Picks; initialMine?: Mine; signedIn: boolean; nights: Night[]; /** Set when the map shows only the places for one idea. */ focus?: { id: string; title: string } }) {
  const DOWNTOWN = city.center;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const postLayer = useRef<Leaflet.LayerGroup | null>(null);
  const picked = useRef<Leaflet.LayerGroup | null>(null);
  const renderer = useRef<Leaflet.Canvas | null>(null);
  const meMarker = useRef<Leaflet.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [places, setPlaces] = useState<MapPin[]>(given ?? (initialPlace ? [initialPlace] : []));
  const [loading, setLoading] = useState(!given);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Wide screens always show the list; phones build it only when it's opened.
  const [wide, setWide] = useState(false);
  const [picks, setPicks] = useState<Picks>(initialPicks);
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** True after someone changes a filter, so the map moves to the matches if none are on screen. */
  const moveTo = useRef(!!initialMine);
  const [mine, setMine] = useState<Mine>(initialMine);
  const [data, setData] = useState<MineData | null>(null);
  const crowdLayer = useRef<Leaflet.LayerGroup | null>(null);
  const [showPosts, setShowPosts] = useState(true);
  const [selected, setSelected] = useState<MapPin | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(DOWNTOWN);
  const [listOpen, setListOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const mq = matchMedia("(min-width: 900px)");
    const set = () => setWide(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  useEffect(() => {
    if (given) return;
    let live = true;
    setLoading(true);
    setFailed(false);
    fetch(`/api/map/pins?v=2&city=${city.id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("pins")))).then((j) => {
      if (!live) return;
      const pins = unpackPins(j);
      setPlaces(initialPlace ? [initialPlace, ...pins.filter((p) => p.id !== initialPlace.id)] : pins);
    }).catch(() => live && setFailed(true)).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [city.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saved places and who's going: different for each person, so they come on their own after the pins.
  const [mineFailed, setMineFailed] = useState(false);
  const dayShown = isDay(mine) ? mine : "";
  const loadMine = useCallback(async () => {
    try {
      const r = await fetch(`/api/map/mine?city=${city.id}${dayShown && `&day=${dayShown}`}`);
      if (!r.ok) throw new Error("mine");
      setData(await r.json());
      setMineFailed(false);
    } catch { setMineFailed(true); }
  }, [city.id, dayShown]);
  useEffect(() => { void loadMine(); }, [loadMine]);
  useSaveChanged(() => void loadMine());
  const crowds = useMemo(() => new Map((mine === "weekend" ? data?.weekend : dayShown ? (data?.day?.date === dayShown ? data.day.places : []) : data?.tonight)?.map((c) => [c.id, c]) ?? []), [data, mine, dayShown]);
  const dayLoaded = !dayShown || data?.day?.date === dayShown;
  const night = nights.find((n) => n.date === dayShown);
  const whenText = mine === "weekend" ? "this weekend" : dayShown ? (night?.label === "Tomorrow" ? "tomorrow" : night?.label ?? dayShown) : "tonight";

  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  /** Everything the filters work on: the whole city, or just the saved places or the ones with someone going. */
  const base = useMemo(() => {
    if (!mine || idea) return places;
    const ids = mine === "saved" ? new Set(data?.saved) : new Set(crowds.keys());
    return places.filter((p) => ids.has(p.id));
  }, [places, mine, data, crowds, idea]);
  // Typing stays smooth with 10,000 places: the box updates first, then the map.
  const applied = useDeferredValue(picks);
  const from = me ?? DOWNTOWN;
  const shownPlaces = useMemo(() => (idea ? places : filterPins(base, applied, from)), [places, base, applied, from, idea]);
  const shownPosts = useMemo(
    () => { if (!showPosts) return []; const shown = new Set(shownPlaces.map((p) => p.id)); return posts.filter((p) => p.activityId && shown.has(p.activityId)); },
    [posts, showPosts, shownPlaces],
  );
  const postsAt = (id: string) => posts.filter((p) => p.activityId === id);
  const ref = me ?? center;
  const nearby = useMemo(
    () => (wide || listOpen ? shownPlaces.map((p) => ({ p, d: km(ref, p) })).sort((a, b) => a.d - b.d).slice(0, 150) : []),
    [shownPlaces, ref, wide, listOpen],
  );

  // Create the map once (Leaflet needs the browser).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const lib = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = lib;
      const m = lib.map(el.current, { zoomControl: false, attributionControl: true }).setView([DOWNTOWN.lat, DOWNTOWN.lng], city.zoom);
      // Free OpenStreetMap tiles (fine for a small pilot; switch to a hosted tile provider before a wide launch).
      lib.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      lib.control.zoom({ position: "bottomright" }).addTo(m);
      m.on("moveend", () => {
        const c = m.getCenter();
        setCenter({ lat: c.lat, lng: c.lng });
      });
      m.on("click", () => setSelected(null));
      layer.current = lib.layerGroup().addTo(m);
      postLayer.current = lib.layerGroup().addTo(m);
      picked.current = lib.layerGroup().addTo(m);
      crowdLayer.current = lib.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Open a place passed in the URL (from "See on map").
  useEffect(() => {
    if (!ready || !initialPlace) return;
    setSelected(initialPlace);
    map.current!.setView([initialPlace.lat, initialPlace.lng], 15);
  }, [ready, initialPlace?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The words on the card come when a pin is tapped.
  const [details, setDetails] = useState<Record<string, MapPinDetails>>({});
  useEffect(() => {
    const id = selected?.id;
    if (!id || selected.more || details[id]) return;
    let live = true;
    fetch(`/api/map/place?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((more) => { if (live && more) setDetails((d) => ({ ...d, [id]: more })); }).catch(() => {});
    return () => { live = false; };
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // Going back from a place's page brings the filters back from the address.
  useEffect(() => {
    if (!ready || idea) return;
    const kept = picksFromParams(new URLSearchParams(location.search));
    setPicks(kept);
    setMine(cleanMine(new URLSearchParams(location.search).get("mine")));
    if (kept.within) void locateForDistance();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = useCallback((next: Picks, show: Mine) => {
    setPicks(next);
    setMine(show);
    setSelected(null);
    moveTo.current = true;
    const query = [picksToParams(next), show && `mine=${show}`].filter(Boolean).join("&");
    history.replaceState(null, "", query ? `/map?${query}` : "/map");
  }, []);
  const changePicks = useCallback((next: Picks) => change(next, mine), [change, mine]);
  const changeMine = (show: Mine) => {
    if (show === "saved" && !signedIn) { window.location.href = `/signup?next=${encodeURIComponent("/map?mine=saved")}`; return; }
    change(picks, show);
  };

  // Nothing that matches is on screen: move to the closest matches, once the typing stops.
  useEffect(() => {
    if (!ready || !moveTo.current || loading) return;
    const t = setTimeout(() => {
      const m = map.current;
      if (!m || !moveTo.current || (mine && (!data || !dayLoaded))) return;
      moveTo.current = false;
      if (!countPicks(applied) && applied.section === "all" && !mine) return;
      const box = m.getBounds(), c = m.getCenter();
      const onScreen = (p: MapPin) => box.contains([p.lat, p.lng]);
      // A short list of your own is worth seeing whole; with thousands of places, one on screen is enough.
      if (!shownPlaces.length || (mine ? shownPlaces.every(onScreen) : shownPlaces.some(onScreen))) return;
      const close = shownPlaces.map((p) => ({ p, d: km(c, p) })).sort((a, b) => a.d - b.d).slice(0, 12);
      m.fitBounds(L.current!.latLngBounds(close.map(({ p }) => [p.lat, p.lng] as [number, number])), { padding: [60, 60], maxZoom: 15 });
    }, 450);
    return () => clearTimeout(t);
  }, [ready, loading, shownPlaces, applied, mine, data, dayLoaded]);

  // Opened from an idea: show all of its places at once.
  useEffect(() => {
    if (!ready || !idea || !places.length) return;
    map.current!.fitBounds(L.current!.latLngBounds(places.map((p) => [p.lat, p.lng] as [number, number])), { padding: [50, 50], maxZoom: 15 });
  }, [ready, idea?.id, places]);

  // Draw the places on screen (and a little around it), again after each move. Only what can be seen is drawn.
  useEffect(() => {
    const lib = L.current, g = layer.current, m = map.current;
    if (!ready || !lib || !g || !m) return;
    const dots = renderer.current ?? (renderer.current = lib.canvas({ padding: 0.3 }));
    const choose = (p: MapPin) => (e: Leaflet.LeafletMouseEvent) => { lib.DomEvent.stopPropagation(e); setSelected(p); setListOpen(false); };
    const draw = () => {
      const box = m.getBounds().pad(0.3);
      const here = shownPlaces.filter((p) => box.contains([p.lat, p.lng]));
      const asDot = (p: MapPin) => p.placeKind === "eatery" || p.placeKind === "gym";
      const pinsFit = here.filter((p) => !asDot(p)).length <= MAX_PINS;
      g.clearLayers();
      for (const p of here) {
        if (asDot(p) || !pinsFit) {
          lib.circleMarker([p.lat, p.lng], { renderer: dots, radius: 6, weight: 2, color: "#fff", fillColor: p.placeKind === "eatery" ? "#ff5e62" : pinColor(p), fillOpacity: 0.95 })
            .bindTooltip(p.title, { direction: "top", offset: [0, -6] }).on("click", choose(p)).addTo(g);
        } else lib.marker([p.lat, p.lng], { icon: pinIcon(lib, p, false), title: p.title }).on("click", choose(p)).addTo(g);
      }
    };
    draw();
    m.on("moveend", draw);
    return () => { m.off("moveend", draw); };
  }, [ready, shownPlaces]);

  // Who's going, above the pins of the places that are showing.
  useEffect(() => {
    const lib = L.current, g = crowdLayer.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    if (idea) return;
    for (const p of shownPlaces) {
      const c = crowds.get(p.id);
      if (c) lib.marker([p.lat, p.lng], { icon: crowdIcon(lib, c), title: `${p.title}: ${crowdText(c)}`, zIndexOffset: 800 }).on("click", (e) => { lib.DomEvent.stopPropagation(e); setSelected(p); setListOpen(false); }).addTo(g);
    }
  }, [ready, shownPlaces, crowds, idea]);

  // The card for a place says who's going, whichever night.
  const [going, setGoing] = useState<{ id: string; g: GoingSummary } | null>(null);
  useEffect(() => {
    const id = selected?.id;
    if (!id) return;
    let live = true;
    fetch(`/api/going?activityId=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((g) => { if (live && g) setGoing({ id, g }); }).catch(() => {});
    return () => { live = false; };
  }, [selected?.id]);

  // The chosen place gets its own bigger pin on top, so tapping doesn't redraw everything else.
  useEffect(() => {
    const lib = L.current, g = picked.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    if (selected) lib.marker([selected.lat, selected.lng], { icon: pinIcon(lib, selected, true), title: selected.title, zIndexOffset: 1000 }).addTo(g);
  }, [ready, selected]);

  // Posts, at the places they were made.
  useEffect(() => {
    const lib = L.current, g = postLayer.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    const groups = new Map<string, PostView[]>();
    for (const post of shownPosts) groups.set(post.activityId!, [...(groups.get(post.activityId!) ?? []), post]);
    for (const [placeId, list] of groups) {
      const place = byId.get(placeId)!;
      list.slice(0, 6).forEach((post, i) => {
        const pt = postPoint(post, place, i, Math.min(list.length, 6));
        const still = slidesOf(post)[0].poster;
        const thumb = still ? `<img src="${still}" alt="" /><b>▶︎</b>` : post.mediaKind === "video"
          ? `<video src="${post.mediaUrl}#t=0.1" muted playsinline preload="metadata"></video><b>▶︎</b>`
          : `<img src="${post.mediaUrl.replace(/w=\d+/, "w=120")}" alt="" />`;
        const icon = lib.divIcon({ className: "", html: `<div class="map-post">${thumb}</div>`, iconSize: [44, 44], iconAnchor: [22, 22] });
        lib.marker([pt.lat, pt.lng], { icon, title: `Post by @${post.author.username}`, zIndexOffset: 500 })
          .on("click", (e) => {
            lib.DomEvent.stopPropagation(e);
            setSelected(place);
          })
          .addTo(g);
      });
    }
  }, [ready, shownPosts, byId]);

  /** For the distance filter: ask where they are once, and measure from downtown if they'd rather not say. */
  async function locateForDistance() {
    if (me) return;
    const here = await locate();
    if (here) showMe(here);
  }

  function showMe(here: { lat: number; lng: number }) {
    const lib = L.current;
    setMe(here);
    if (!lib || !map.current) return;
    meMarker.current?.remove();
    meMarker.current = lib.marker([here.lat, here.lng], { icon: lib.divIcon({ className: "", html: '<div class="map-me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(map.current);
  }

  async function nearMe() {
    const here = await locate();
    const lib = L.current;
    if (!here || !lib || !map.current) {
      setToast(`Location is off, so we're showing ${city.centerLabel}.`);
      setTimeout(() => setToast(""), 2500);
      map.current?.setView([DOWNTOWN.lat, DOWNTOWN.lng], 14);
      return;
    }
    showMe(here);
    map.current.setView([here.lat, here.lng], 14);
    setListOpen(true);
  }

  function focus(p: MapPin) {
    setSelected(p);
    setListOpen(false);
    map.current?.setView([p.lat, p.lng], Math.max(map.current.getZoom(), 15));
  }

  async function save(p: MapPin) {
    try {
      await call("/api/feedback", { activityId: p.id, action: "want_to_try" });
      announceSaved({ activityId: p.id });
      void loadMine();
    } catch (e) {
      setToast((e as Error).message);
    }
    setTimeout(() => setToast(""), 1800);
  }

  /** Said when the viewer's own layer is empty, before any filter. */
  const emptyMine = !mine || base.length ? null : mineFailed ? "That didn't load." : !data || !dayLoaded ? "Loading…" : mine === "saved" ? `No saved places in ${city.name} yet.` : `Nobody has shared a plan for ${whenText} yet.`;
  const sel = selected;
  const more = sel ? sel.more ?? details[sel.id] : undefined;
  const selPosts = sel ? postsAt(sel.id) : [];

  return (
    <div className="map-page">
      <h1 className="sr-only">Map</h1>
      {idea ? (
        <div className="map-filters">
          <div className="map-focus">
            <span className="small ellipsis">Places for <Link prefetch={false} href={`/activity/${idea.id}`}><b>{idea.title}</b></Link></span>
            <Link href="/map" className="btn sm">Show everything</Link>
          </div>
        </div>
      ) : (
        <MapFilters pins={base} mine={mine} dayLabel={dayShown ? night?.big ?? night?.label ?? dayShown : undefined} onMine={changeMine} picks={picks} onPicks={changePicks} from={from} fromLabel={me ? "where you are" : city.centerLabel} located={!!me} onLocate={locateForDistance} found={shownPlaces.length}
          open={filtersOpen} setOpen={(o) => { setFiltersOpen(o); if (o) { setListOpen(false); setSelected(null); } }} loading={loading} showPosts={showPosts} setShowPosts={setShowPosts} />
      )}

      <aside className={`map-list ${listOpen ? "open" : ""}`}>
        <div className="map-list-head">
          <b>{loading ? "Loading places…" : `${shownPlaces.length.toLocaleString("en-CA")} place${shownPlaces.length === 1 ? "" : "s"}`}</b>
          <span className="muted small">{me ? "nearest to you" : "nearest to the map centre"}</span>
          <button className="icon-btn mobile-only" onClick={() => setListOpen(false)} aria-label="Close list"><Icon name="x" size={18} /></button>
        </div>
        <div className="map-list-body">
          {!loading && !failed && !shownPlaces.length && (
            <div className="mf-none"><p className="muted small">{emptyMine ?? "No places match all of that."}</p><button className="btn sm" onClick={() => (emptyMine ? change(picks, "") : changePicks({ ...NO_PICKS, section: picks.section }))}>{emptyMine ? "Show all places" : "Clear filters"}</button>{picks.q.trim().length > 1 && <Link className="linkish small" href={searchHref(picks.q.trim())}>Search all of Lively for “{picks.q.trim()}”</Link>}</div>
          )}
          {nearby.map(({ p, d }) => (
            <button key={p.id} className={`map-row ${sel?.id === p.id ? "on" : ""}`} onClick={() => focus(p)}>
              <PinPhoto key={p.photo} pin={p} width={160} className="map-row-img" />
              <span style={{ minWidth: 0 }}>
                <b className="ellipsis">{p.title}</b>
                <span className="muted small ellipsis"><Dot a={p} /> {CATEGORY_LABELS[p.category]} · {fmtKm(d)}</span>
                {crowds.has(p.id) ? <span className="small ellipsis map-row-going">{crowdText(crowds.get(p.id)!)} {whenText}</span> : <span className="muted small ellipsis">{p.address}</span>}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="map-canvas" ref={el} />
      {(loading || failed) && (
        <div className="map-wait" role="status">{failed ? <>The places didn&apos;t load. <button className="linkish" onClick={() => setAttempt((n) => n + 1)}>Try again</button></> : "Loading places…"}</div>
      )}

      {!loading && !failed && !shownPlaces.length && !filtersOpen && !idea && <div className="map-wait" role="status">{emptyMine ? <>{emptyMine} <button className="linkish" onClick={() => change(picks, "")}>Show all places</button></> : <>No places match. <button className="linkish" onClick={() => changePicks({ ...NO_PICKS, section: picks.section })}>Clear filters</button></>}</div>}

      <div className={`map-fabs ${sel ? "behind-card" : ""}`}>
        <button className="map-fab" onClick={nearMe}>Near me</button>
        <button className="map-fab mobile-only" onClick={() => setListOpen((o) => !o)}>List</button>
      </div>

      {sel && (
        <div className="map-card">
          <button className="icon-btn map-card-x" onClick={() => setSelected(null)} aria-label="Close"><Icon name="x" size={18} /></button>
          <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 12 }}>
            <span className="map-card-pic">
              <PinPhoto key={sel.id} pin={sel} width={260} className="map-card-img" />
              <span className="muted">{sel.photo ? more?.photoBy && `Photo: ${more.photoBy}` : "No photo yet"}</span>
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="muted small"><Dot a={sel} /> {CATEGORY_LABELS[sel.category]}{me ? ` · ${fmtKm(km(me, { lat: sel.lat, lng: sel.lng }))}` : ""}</div>
              <h3 style={{ margin: "2px 0 4px" }}>{sel.title}</h3>
              <div className="small">{sel.address}</div>
              <div className="muted small">{[more?.costText, more?.timeText].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
          <p className="small" style={{ margin: "10px 0" }}>{more?.summary ?? "\u00a0"}</p>
          {going?.id === sel.id && <GoingButton key={sel.id} small activityId={sel.id} initial={going.g} nights={nights} day={dayShown || undefined} signedIn={signedIn} onChange={loadMine} />}
          {selPosts.length > 0 && (
            <>
              <b className="small">Posts here ({selPosts.length})</b>
              <div className="post-strip" style={{ margin: "6px 0 10px" }}>
                {selPosts.map((p) => (
                  <Link prefetch={false} key={p.id} href={`/p/${p.id}`} className="tile">
                    {p.mediaKind === "video" ? <VideoStill s={slidesOf(p)[0]} /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=300")} alt="" />}
                  </Link>
                ))}
              </div>
            </>
          )}
          <div className="row">
            <button className="btn primary sm" onClick={() => save(sel)}>Want to try</button>
            {more?.website && <a className="btn dark sm" href={outHref(more.website, { src: "map" })} target="_blank" rel={outRel(more.website)}>Website ↗︎</a>}
            <a className="btn sm" href={`https://www.google.com/maps/dir/?api=1&destination=${sel.lat},${sel.lng}`} target="_blank" rel="noopener noreferrer">Directions ↗︎</a>
            <Link prefetch={false} className="btn sm" href={`/activity/${sel.id}`}>Details</Link>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
