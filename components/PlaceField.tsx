"use client";
// "Where?" that takes any answer. Typing suggests places on Lively, but whatever they write is kept:
// a friend's apartment, a cottage, a bar we don't list. The address and unit are always there to fill in.
import { useEffect, useId, useRef, useState } from "react";
import { NO_PLACE, type OwnPlace } from "@/lib/place";
import Icon from "./Icon";

interface Hit { id: string; title: string; address: string; photo: string }

export default function PlaceField({ value, onChange, label = "Where", placeholder = "A place, a friend's, anywhere", required, unit = true, needAddress, note }: {
  value: OwnPlace; onChange: (p: OwnPlace) => void; label?: string; placeholder?: string; required?: boolean;
  /** Show the unit box. */ unit?: boolean; needAddress?: boolean;
  /** One line on who sees it. */ note?: React.ReactNode;
}) {
  const id = useId();
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  function type(name: string) {
    // Typing over a picked place makes it their own again, and the picked address goes with it.
    onChange(value.activityId ? { ...NO_PLACE, name, unit: value.unit } : { ...value, name });
    setOpen(true);
    setAt(-1);
  }
  useEffect(() => {
    const term = value.name.trim();
    if (!open || term.length < 2) { setHits([]); return; }
    const mine = ++last.current;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/places?q=${encodeURIComponent(term)}`).then((x) => (x.ok ? x.json() : [])).catch(() => []);
      if (mine === last.current) setHits((r as Hit[]).filter((h) => h.address).slice(0, 5));
    }, 220);
    return () => clearTimeout(t);
  }, [value.name, open]);
  function pick(h: Hit) {
    onChange({ name: h.title, address: h.address, unit: "", activityId: h.id });
    setOpen(false);
    setHits([]);
  }
  function key(e: React.KeyboardEvent) {
    if (!open || !hits.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAt((n) => (e.key === "ArrowDown" ? Math.min(hits.length - 1, n + 1) : Math.max(-1, n - 1)));
    } else if (e.key === "Enter" && at >= 0) {
      e.preventDefault();
      pick(hits[at]);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
    }
  }
  const showing = open && hits.length > 0;
  // On a phone the list can open behind the bottom bar, so bring it into view.
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { if (showing) list.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [showing, hits]);

  return (
    <div className="placef">
      <div className="field placef-name" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
        <label htmlFor={`${id}n`}>{label}</label>
        <input id={`${id}n`} value={value.name} maxLength={120} required={required} placeholder={placeholder} autoComplete="off"
          role="combobox" aria-expanded={showing} aria-controls={`${id}l`} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}o${at}` : undefined}
          onChange={(e) => type(e.target.value)} onKeyDown={key} />
        <ul ref={list} className="placef-hits" id={`${id}l`} role="listbox" aria-label="Places on Lively" hidden={!showing}>
          {showing && hits.map((h, n) => (
            <li key={h.id} id={`${id}o${n}`} role="option" aria-selected={n === at} className={n === at ? "at" : ""} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)}>
              <span className="placef-pin">{h.photo ? <img src={h.photo} alt="" /> : <Icon name="pin" size={16} />}</span>
              <span className="placef-text"><b className="ellipsis">{h.title}</b><span className="muted small ellipsis">{h.address}</span></span>
            </li>
          ))}
          {showing && <li role="presentation" className="placef-own muted small">Not one of these? Keep what you typed and add the address below.</li>}
        </ul>
      </div>
      <div className={`placef-pair ${unit ? "" : "one"}`}>
        <div className="field">
          <label htmlFor={`${id}a`}>Address{needAddress ? "" : " (optional)"}</label>
          <input id={`${id}a`} value={value.address} maxLength={160} required={needAddress} placeholder="Street and city" autoComplete="off" onChange={(e) => onChange({ ...value, address: e.target.value })} />
        </div>
        {unit && (
          <div className="field placef-unit">
            <label htmlFor={`${id}u`}>Unit (optional)</label>
            <input id={`${id}u`} value={value.unit} maxLength={40} placeholder="Apt, floor" autoComplete="off" onChange={(e) => onChange({ ...value, unit: e.target.value })} />
          </div>
        )}
      </div>
      {note && <p className="muted small placef-note">{note}</p>}
    </div>
  );
}
