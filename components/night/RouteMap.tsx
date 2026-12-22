"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

/** The night on a map: a numbered pin for each stop, in order. */
export default function RouteMap({ points }: { points: { n: number; title: string; lat: number; lng: number }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(points);
  useEffect(() => {
    let gone = false;
    let map: import("leaflet").Map | null = null;
    (async () => {
      const L = await import("leaflet");
      if (gone || !el.current) return;
      const pts = JSON.parse(key) as typeof points;
      // Still until tapped, so scrolling the page never gets caught in the map.
      map = L.map(el.current, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      L.polyline(pts.map((p) => [p.lat, p.lng] as [number, number]), { color: "#164a3a", weight: 3, dashArray: "2 8" }).addTo(map);
      for (const p of pts) L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html: `<div class="night-pin">${p.n}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }), title: p.title, alt: `Stop ${p.n}` }).addTo(map);
      map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng] as [number, number])), { padding: [36, 36], maxZoom: 16 });
    })();
    return () => { gone = true; map?.remove(); };
  }, [key]);
  return <div ref={el} className="night-map" role="img" aria-label="Map of the stops" />;
}
