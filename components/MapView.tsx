"use client";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { call } from "@/lib/client";
import { fmtKm, km, locate } from "@/lib/geo";
import type { City } from "@/lib/cities";
import { CATEGORY_LABELS, type PostView } from "@/lib/types";
import type { MapPlace } from "@/lib/social";
import Icon from "./Icon";
import { outHref, outRel } from "@/lib/affiliate";

type Filter = "all" | "food" | "active" | "courts" | "creative" | "learning" | "community" | "career" | "travel" | "nightlife" | "style";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "food", label: "Food & drink" },
  { id: "active", label: "Active" },
  { id: "courts", label: "Courts" },
  { id: "nightlife", label: "Nights out" },
  { id: "style", label: "Style & thrift" },
  { id: "creative", label: "Creative" },
  { id: "learning", label: "Learning" },
  { id: "community", label: "Community" },
  { id: "career", label: "Career" },
  { id: "travel", label: "Day trips" },
];

const COLOR: Record<string, string> = { food: "#e8553f", movement: "#16a34a", creative: "#a855f7", collecting: "#b45309", learning: "#2563eb", community: "#db2777", career: "#0f766e", travel: "#0891b2", nightlife: "#4c1d95" };
const pinColor = (a: MapPlace) =>
  a.placeKind === "eatery" ? COLOR.food : a.placeKind === "gym" || a.placeKind === "court" || a.placeKind === "park" ? COLOR.movement : COLOR[a.category] ?? "#262626";
const Dot = ({ a }: { a: MapPlace }) => <span className="map-dot" style={{ background: pinColor(a) }} aria-hidden />;

function matches(a: MapPlace, f: Filter) {
  if (f === "all") return true;
  if (f === "courts") return a.placeKind === "court";
  if (f === "style") return a.placeKind === "shop" && a.tags.includes("fashion");
  if (f === "active") return a.category === "movement" && a.placeKind !== "court";
  if (f === "community") return a.category === "community" || a.category === "collecting";
  return a.category === f;
}

// Spread posts at the same place into a small ring so each one can be tapped.
function postPoint(p: PostView, place: MapPlace, i: number, n: number) {
  if (n === 1) return { lat: place.lat! + 0.0004, lng: place.lng! + 0.0005 };
  const ang = (2 * Math.PI * i) / n;
  return { lat: place.lat! + 0.0005 * Math.sin(ang), lng: place.lng! + 0.0007 * Math.cos(ang) };
}

export default function MapView({ city, places, posts, initialPlace, initialFilter, focus: idea }: { city: City; places: MapPlace[]; posts: PostView[]; initialPlace?: string; initialFilter?: string; /** Set when the map shows only the places for one idea. */ focus?: { id: string; title: string } }) {
  const DOWNTOWN = city.center;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const renderer = useRef<Leaflet.Canvas | null>(null);
  const meMarker = useRef<Leaflet.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<Filter>(FILTERS.some((f) => f.id === initialFilter) ? (initialFilter as Filter) : "all");
  const [showPosts, setShowPosts] = useState(true);
  const [selected, setSelected] = useState<MapPlace | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(DOWNTOWN);
  const [listOpen, setListOpen] = useState(false);
  const [toast, setToast] = useState("");

  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const shownPlaces = useMemo(() => places.filter((p) => matches(p, filter)), [places, filter]);
  const shownPosts = useMemo(
    () => (showPosts ? posts.filter((p) => p.activityId && byId.has(p.activityId) && matches(byId.get(p.activityId)!, filter)) : []),
    [posts, showPosts, filter, byId],
  );
  const postsAt = (id: string) => posts.filter((p) => p.activityId === id);
  const ref = me ?? center;
  const nearby = useMemo(
    () => shownPlaces.map((p) => ({ p, d: km(ref, { lat: p.lat!, lng: p.lng! }) })).sort((a, b) => a.d - b.d).slice(0, 150),
    [shownPlaces, ref],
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
    const p = byId.get(initialPlace);
    if (p) {
      setSelected(p);
      map.current!.setView([p.lat!, p.lng!], 15);
    }
  }, [ready, initialPlace, byId]);

  // Opened from an idea: show all of its places at once.
  useEffect(() => {
    if (!ready || !idea || !places.length) return;
    map.current!.fitBounds(L.current!.latLngBounds(places.map((p) => [p.lat!, p.lng!] as [number, number])), { padding: [50, 50], maxZoom: 15 });
  }, [ready, idea?.id, places]);

  // Draw markers whenever the filter or selection changes.
  useEffect(() => {
    const lib = L.current;
    const g = layer.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    // Hundreds of restaurants and gyms: draw them as light canvas dots instead of DOM pins.
    const dots = renderer.current ?? (renderer.current = lib.canvas({ padding: 0.5 }));
    for (const p of shownPlaces) {
      if ((p.placeKind === "eatery" || p.placeKind === "gym") && selected?.id !== p.id) {
        lib.circleMarker([p.lat!, p.lng!], { renderer: dots, radius: 6, weight: 2, color: "#fff", fillColor: p.placeKind === "eatery" ? "#ff5e62" : "#16a34a", fillOpacity: 0.95 })
          .bindTooltip(p.title, { direction: "top", offset: [0, -6] })
          .on("click", (e) => {
            lib.DomEvent.stopPropagation(e);
            setSelected(p);
            setListOpen(false);
          })
          .addTo(g);
        continue;
      }
      const icon = lib.divIcon({
        className: "",
        html: `<div class="map-pin ${selected?.id === p.id ? "sel" : ""}"><span style="background:${pinColor(p)}"></span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      lib.marker([p.lat!, p.lng!], { icon, title: p.title, zIndexOffset: selected?.id === p.id ? 1000 : 0 })
        .on("click", (e) => {
          lib.DomEvent.stopPropagation(e);
          setSelected(p);
          setListOpen(false);
        })
        .addTo(g);
    }
    const groups = new Map<string, PostView[]>();
    for (const post of shownPosts) groups.set(post.activityId!, [...(groups.get(post.activityId!) ?? []), post]);
    for (const [placeId, list] of groups) {
      const place = byId.get(placeId)!;
      list.slice(0, 6).forEach((post, i) => {
        const pt = postPoint(post, place, i, Math.min(list.length, 6));
        const thumb = post.mediaKind === "video"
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
  }, [ready, shownPlaces, shownPosts, selected, byId]);

  async function nearMe() {
    const here = await locate();
    const lib = L.current;
    if (!here || !lib || !map.current) {
      setToast(`Location is off, so we're showing ${city.centerLabel}.`);
      setTimeout(() => setToast(""), 2500);
      map.current?.setView([DOWNTOWN.lat, DOWNTOWN.lng], 14);
      return;
    }
    setMe(here);
    meMarker.current?.remove();
    meMarker.current = lib.marker([here.lat, here.lng], { icon: lib.divIcon({ className: "", html: '<div class="map-me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(map.current);
    map.current.setView([here.lat, here.lng], 14);
    setListOpen(true);
  }

  function focus(p: MapPlace) {
    setSelected(p);
    setListOpen(false);
    map.current?.setView([p.lat!, p.lng!], Math.max(map.current.getZoom(), 15));
  }

  async function save(p: MapPlace) {
    try {
      await call("/api/feedback", { activityId: p.id, action: "want_to_try" });
      setToast("Saved to your Life Board");
    } catch (e) {
      setToast((e as Error).message);
    }
    setTimeout(() => setToast(""), 1800);
  }

  const sel = selected;
  const selPosts = sel ? postsAt(sel.id) : [];

  return (
    <div className="map-page">
      <h1 className="sr-only">Map</h1>
      <div className="map-filters">
        {idea ? (
          <div className="map-focus">
            <span className="small ellipsis">Places for <Link href={`/activity/${idea.id}`}><b>{idea.title}</b></Link></span>
            <Link href="/map" className="btn sm">Show everything</Link>
          </div>
        ) : <div className="pills">
          {FILTERS.map((f) => <button key={f.id} className={`pill ${filter === f.id ? "on" : ""}`} onClick={() => { setFilter(f.id); setSelected(null); }}>{f.label}</button>)}
          <button className={`pill ${showPosts ? "on" : ""}`} onClick={() => setShowPosts((s) => !s)}>Posts {showPosts ? "on" : "off"}</button>
        </div>}
      </div>

      <aside className={`map-list ${listOpen ? "open" : ""}`}>
        <div className="map-list-head">
          <b>{shownPlaces.length} place{shownPlaces.length === 1 ? "" : "s"}</b>
          <span className="muted small">{me ? "nearest to you" : "nearest to the map centre"}</span>
          <button className="icon-btn mobile-only" onClick={() => setListOpen(false)} aria-label="Close list"><Icon name="x" size={18} /></button>
        </div>
        <div className="map-list-body">
          {nearby.map(({ p, d }) => (
            <button key={p.id} className={`map-row ${sel?.id === p.id ? "on" : ""}`} onClick={() => focus(p)}>
              {p.media.url ? <img src={p.media.url} alt="" /> : <span className="map-row-ph"><Dot a={p} /></span>}
              <span style={{ minWidth: 0 }}>
                <b className="ellipsis">{p.title}</b>
                <span className="muted small ellipsis"><Dot a={p} /> {CATEGORY_LABELS[p.category]} · {fmtKm(d)}</span>
                <span className="muted small ellipsis">{p.address}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="map-canvas" ref={el} />

      <div className={`map-fabs ${sel ? "behind-card" : ""}`}>
        <button className="map-fab" onClick={nearMe}>Near me</button>
        <button className="map-fab mobile-only" onClick={() => setListOpen((o) => !o)}>List</button>
      </div>

      {sel && (
        <div className="map-card">
          <button className="icon-btn map-card-x" onClick={() => setSelected(null)} aria-label="Close"><Icon name="x" size={18} /></button>
          <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 12 }}>
            {sel.media.url && <img className="map-card-img" src={sel.media.url} alt="" />}
            <div style={{ minWidth: 0 }}>
              <div className="muted small"><Dot a={sel} /> {CATEGORY_LABELS[sel.category]}{me ? ` · ${fmtKm(km(me, { lat: sel.lat!, lng: sel.lng! }))}` : ""}</div>
              <h3 style={{ margin: "2px 0 4px" }}>{sel.title}</h3>
              <div className="small">{sel.address}</div>
              <div className="muted small">{[sel.costText, sel.timeText].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
          <p className="small" style={{ margin: "10px 0" }}>{sel.summary}</p>
          {selPosts.length > 0 && (
            <>
              <b className="small">Posts here ({selPosts.length})</b>
              <div className="post-strip" style={{ margin: "6px 0 10px" }}>
                {selPosts.map((p) => (
                  <Link key={p.id} href={`/p/${p.id}`} className="tile">
                    {p.mediaKind === "video" ? <video src={`${p.mediaUrl}#t=0.1`} muted playsInline preload="metadata" /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=300")} alt="" />}
                  </Link>
                ))}
              </div>
            </>
          )}
          <div className="row">
            <button className="btn primary sm" onClick={() => save(sel)}>Want to try</button>
            {sel.website && <a className="btn dark sm" href={outHref(sel.website, { src: "map" })} target="_blank" rel={outRel(sel.website)}>Website ↗︎</a>}
            <a className="btn sm" href={`https://www.google.com/maps/dir/?api=1&destination=${sel.lat},${sel.lng}`} target="_blank" rel="noopener noreferrer">Directions ↗︎</a>
            <Link className="btn sm" href={`/activity/${sel.id}`}>Details</Link>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
