"use client";
import { useId } from "react";
import type { OwnSpot } from "@/lib/ownPlace";

/** Type in any place: its name, address, unit, and how to get in. The form around it decides what to save. */
export default function PlaceFields({ value: v, onChange, homeHint, publicHint, addressOn = true }: { value: OwnSpot; onChange: (v: OwnSpot) => void; homeHint: string; publicHint: string; addressOn?: boolean }) {
  const id = useId();
  const set = (patch: Partial<OwnSpot>) => onChange({ ...v, ...patch });
  return (
    <div className="place-fields">
      {addressOn && (
        <div>
          <div className="place-kind" role="group" aria-label="What kind of place">
            <button type="button" className={v.home ? "" : "on"} aria-pressed={!v.home} onClick={() => set({ home: false })}>A public place</button>
            <button type="button" className={v.home ? "on" : ""} aria-pressed={v.home} onClick={() => set({ home: true })}>Someone's home</button>
          </div>
          <p className="muted small">{v.home ? homeHint : publicHint}</p>
        </div>
      )}
      <div>
        <label htmlFor={`${id}n`}>Name</label>
        <input id={`${id}n`} value={v.title} maxLength={80} placeholder={v.home ? "Sam's place" : "The Legion hall"} onChange={(e) => set({ title: e.target.value })} />
      </div>
      {addressOn && (
        <>
          <div className="place-pair">
            <div>
              <label htmlFor={`${id}a`}>Address</label>
              <input id={`${id}a`} value={v.address} maxLength={160} placeholder="Street and city" autoComplete="off" onChange={(e) => set({ address: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`${id}u`}>Unit or apt</label>
              <input id={`${id}u`} value={v.unit} maxLength={40} placeholder="4B" autoComplete="off" onChange={(e) => set({ unit: e.target.value })} />
            </div>
          </div>
          <div>
            <label htmlFor={`${id}d`}>Getting in</label>
            <input id={`${id}d`} value={v.detail} maxLength={200} placeholder="Buzzer, parking, which door" autoComplete="off" onChange={(e) => set({ detail: e.target.value })} />
          </div>
        </>
      )}
    </div>
  );
}
