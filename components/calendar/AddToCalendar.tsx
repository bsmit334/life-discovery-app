"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { fileLink, googleLink, outlookLink, type CalendarEntry } from "@/lib/calendarKinds";
import type { Connection } from "@/lib/calendar";
import Icon from "../Icon";
import { device } from "./device";

/** The "Add to calendar" button everywhere in Lively. `follows` is false when a connected calendar doesn't get this by itself yet, and `how` says what to do about it. */
export default function AddToCalendar({ entry, className = "btn", follows = true, how }: { entry: CalendarEntry; className?: string; follows?: boolean; how?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Icon name="calendar" size={16} /> Add to calendar</button>
      {open && createPortal(<Sheet entry={entry} follows={follows} how={how} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Sheet({ entry, follows, how, onClose }: { entry: CalendarEntry; follows: boolean; how?: string; onClose: () => void }) {
  const [mine, setMine] = useState<Connection | null>(null);
  // Signed-out visitors get no answer here, and see only the buttons.
  useEffect(() => { fetch("/api/calendar").then((r) => (r.ok ? r.json() : null)).then(setMine).catch(() => {}); }, []);
  const site = window.location.origin;
  const file = <a key="file" className="btn block" href={fileLink(entry)} onClick={onClose}>{device() === "android" ? "Phone calendar" : "Apple Calendar"}</a>;
  const google = <a key="google" className="btn block" href={googleLink(entry, site)} target="_blank" rel="noopener noreferrer" onClick={onClose}>Google Calendar</a>;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-label="Add to calendar" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2 style={{ margin: 0 }}>Add to calendar</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {mine?.connected && <p className="notice" style={{ marginBottom: 0 }}>{follows ? "Your calendar is connected to Lively, so this gets there by itself. Adding it here too would show it twice." : `Your calendar is connected to Lively. ${how ?? "Say you're going"} and this gets there by itself.`}</p>}
        {device() === "android" ? [google, file] : [file, google]}
        <a className="btn block" href={outlookLink(entry, site)} target="_blank" rel="noopener noreferrer" onClick={onClose}>Outlook</a>
        {mine?.available && !mine.connected && <Link href="/calendar" className="plan-from" onClick={onClose}><Icon name="refresh" size={20} /><span><b>Connect your calendar instead</b><span className="muted small">Do it once, and every plan shows up and stays up to date</span></span></Link>}
      </div>
    </div>
  );
}
