"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CITIES, CITY_COOKIE, CITY_IDS, cityOrDefault, type CityId } from "@/lib/cities";
import { changedSomething } from "@/lib/ownChange";

/** Reads the city cookie in the browser (it isn't httpOnly: it's only a browsing preference). */
export function useCity(): CityId {
  const [city, setCity] = useState<CityId>("london");
  useEffect(() => {
    const m = document.cookie.match(new RegExp(`(?:^|; )${CITY_COOKIE}=([^;]+)`));
    setCity(cityOrDefault(m?.[1]));
  }, []);
  return city;
}

export async function switchCity(city: CityId) {
  changedSomething();
  await fetch("/api/city", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ city }) });
}

/** Small "London / Toronto" picker for the top bar. Switching reloads the page's data for that city. */
export default function CitySwitcher({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const current = useCity();
  const [city, setCity] = useState<CityId | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const shown = city ?? current;
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  async function pick(id: CityId) {
    setOpen(false);
    if (id === shown) return;
    setCity(id);
    await switchCity(id);
    router.refresh();
  }
  return (
    <div className={`city-switch ${compact ? "compact" : ""}`} ref={box}>
      <button type="button" className="city-btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label={`City: ${CITIES[shown].name}. Change city`}>
        {CITIES[shown].name}
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="city-menu" role="listbox" aria-label="Choose a city">
          {CITY_IDS.map((id) => (
            <li key={id}>
              <button type="button" role="option" aria-selected={id === shown} className={id === shown ? "on" : ""} onClick={() => pick(id)}>
                <strong>{CITIES[id].name}</strong>
                <span className="muted small">{CITIES[id].full}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
