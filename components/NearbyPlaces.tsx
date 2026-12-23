"use client";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { fmtKm, km, locate } from "@/lib/geo";
import type { PlaceLink } from "@/lib/related";

type Shown = PlaceLink & { n: number; gear?: boolean };
/** A better kind of place is worth a few extra km: the chess club comes before a closer library. */
const away = (p: PlaceLink) => Math.min(p.fit ?? 0, 4) * 4;
type Point = { lat: number; lng: number };

/**
 * Places for an idea, numbered in a list and on our own map. "Near me" re-sorts in the browser:
 * the person's location is never sent to us.
 */
export default function NearbyPlaces({ heading, places, gear, self, center, cityName, mapHref, total, max = 8 }: {
  heading: string; places: PlaceLink[]; gear?: PlaceLink[]; self?: Point & { title: string }; center: Point; cityName: string;
  /** Our full map showing only these places. */ mapHref?: string; total?: number; max?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Point | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");

  const { main, supplies } = useMemo(() => {
    const near = (list: PlaceLink[], count: number) => (me ? list.map((p) => ({ ...p, distance: km(me, p) })).sort((a, b) => a.distance + away(a) - b.distance - away(b)) : list).slice(0, count);
    const m = near(places, gear?.length ? Math.min(max, 6) : max).map((p, i): Shown => ({ ...p, n: i + 1 }));
    const s = near(gear ?? [], 4).map((p, i): Shown => ({ ...p, n: m.length + i + 1, gear: true }));
    return { main: m, supplies: s };
  }, [places, gear, me, max]);

  // Load the map only once it's nearly on screen: most of the page is read before it.
  useEffect(() => {
    const box = el.current;
    if (!box) return;
    let cancelled = false;
    const start = async () => {
      const lib = await import("leaflet");
      if (cancelled || map.current) return;
      L.current = lib;
      // One finger scrolls the page past the map on phones; the full map is one tap away.
      const m = lib.map(box, { zoomAnimation: false, zoomControl: false, scrollWheelZoom: false, dragging: !lib.Browser.mobile, attributionControl: true }).setView([center.lat, center.lng], 12);
      lib.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      lib.control.zoom({ position: "bottomright" }).addTo(m);
      layer.current = lib.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    };
    const seen = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { seen.disconnect(); void start(); } }, { rootMargin: "300px" });
    seen.observe(box);
    return () => { cancelled = true; seen.disconnect(); map.current?.remove(); map.current = null; };
  }, [center.lat, center.lng]);

  // Fit the map to what's listed, whenever the list changes.
  useEffect(() => {
    const lib = L.current;
    if (!ready || !lib || !map.current) return;
    const pts = [...main, ...supplies, ...(self ? [self] : []), ...(me ? [me] : [])].map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length) map.current.fitBounds(lib.latLngBounds(pts), { padding: [34, 34], maxZoom: 15 });
  }, [ready, main, supplies, self, me]);

  useEffect(() => {
    const lib = L.current, g = layer.current;
    if (!ready || !lib || !g) return;
    g.clearLayers();
    const pin = (html: string, size: number) => lib.divIcon({ className: "", html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
    if (self) lib.marker([self.lat, self.lng], { icon: pin('<div class="near-self"></div>', 22), title: self.title, zIndexOffset: 900 }).addTo(g);
    if (me) lib.marker([me.lat, me.lng], { icon: pin('<div class="map-me"></div>', 18), title: "You are here", interactive: false }).addTo(g);
    for (const p of [...main, ...supplies]) {
      lib.marker([p.lat, p.lng], { icon: pin(`<div class="near-pin${p.gear ? " gear" : ""}${active === p.id ? " on" : ""}">${p.n}</div>`, 28), title: `${p.n}. ${p.title}`, zIndexOffset: active === p.id ? 1000 : 0 })
        .on("click", () => setActive(p.id)).addTo(g);
    }
  }, [ready, main, supplies, self, me, active]);

  async function nearMe() {
    setAsking(true);
    const here = await locate();
    setAsking(false);
    if (!here) setNote(`Location is off, so these are around ${cityName}.`);
    else if (km(here, center) > 80) setNote(`You're a long way from ${cityName}, so these are around the city.`);
    else { setNote(""); setMe(here); }
  }

  const picked = [...main, ...supplies].find((p) => p.id === active);
  const row = (p: Shown) => (
    <li key={p.id}>
      <Link prefetch={false} href={`/activity/${p.id}`} className={`near-row${active === p.id ? " on" : ""}`} onMouseEnter={() => setActive(p.id)} onFocus={() => setActive(p.id)}>
        <span className={`near-num${p.gear ? " gear" : ""}`} aria-hidden>{p.n}</span>
        <span className="near-text">
          <b className="ellipsis">{p.title}</b>
          <span className="muted small ellipsis">{p.distance != null ? `${fmtKm(p.distance)} · ` : ""}{p.sub}</span>
        </span>
        {p.photo && <img src={p.photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      </Link>
    </li>
  );

  return (
    <section className="detail-section near" id="places">
      <div className="near-head">
        <h2 className="section-title">{heading}</h2>
        <button className="btn sm" onClick={nearMe} disabled={asking}>{asking ? "Finding you…" : me ? "Near you" : "Near me"}</button>
      </div>
      {note && <p className="muted small" role="status">{note}</p>}
      <div className="near-grid">
        <div className="near-map-wrap">
          <div className="near-map" ref={el} role="region" aria-label={`Map: ${heading}`} />
          {picked && (
            <Link prefetch={false} href={`/activity/${picked.id}`} className="near-card">
              <b className="ellipsis">{picked.n}. {picked.title}</b>
              <span className="muted small ellipsis">{picked.sub}</span>
            </Link>
          )}
        </div>
        <div className="near-lists">
          <ol className="near-list">{main.map(row)}</ol>
          {supplies.length > 0 && <><h3 className="near-sub">Where to get supplies</h3><ol className="near-list">{supplies.map(row)}</ol></>}
        </div>
      </div>
      <div className="row near-foot">
        {mapHref && <Link className="btn dark sm" href={mapHref}>{total && total > main.length + supplies.length ? `See all ${total} on the map` : "Open the full map"}</Link>}
        <span className="muted small">We match places by type. Check what they offer, and their hours, before you go.</span>
      </div>
    </section>
  );
}
