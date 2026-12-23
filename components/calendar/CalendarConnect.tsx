"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import type { Connection } from "@/lib/calendar";
import { connectLinks, INCLUDES, READER_NAMES, type IncludeKey, type Reader } from "@/lib/calendarKinds";
import Icon from "../Icon";
import { device } from "./device";

function ago(at: string): string {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000));
  if (min < 15) return "just now";
  if (min < 90) return `${min} minutes ago`;
  const h = Math.round(min / 60);
  return h < 36 ? `${h} hours ago` : `${Math.round(h / 24)} days ago`;
}

/** Connect a calendar once, choose what goes in it, and turn it off again. */
export default function CalendarConnect({ initial }: { initial: Connection }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [on, setOn] = useState<ReturnType<typeof device> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [said, setSaid] = useState("");
  const [more, setMore] = useState(false);
  const [asked, setAsked] = useState<"renew" | "off" | null>(null);
  useEffect(() => setOn(device()), []);
  // Coming back from the calendar app: see whether it has looked yet.
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") fetch("/api/calendar").then((r) => (r.ok ? r.json() : null)).then((x) => x && setC(x)).catch(() => {}); };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  async function run(fn: () => Promise<Connection>, then = "") {
    setBusy(true); setErr(""); setSaid("");
    try { setC(await fn()); setSaid(then); setAsked(null); router.refresh(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const copy = () => navigator.clipboard.writeText(c.feed!).then(() => { setErr(""); setSaid("Copied"); }, () => setErr("Your browser didn't allow copying. Press and hold the link below to copy it."));

  if (!c.available) return <div className="panel"><h2>Connect your calendar</h2><p className="notice" style={{ marginBottom: 0 }}>Connecting switches on after a quick database update. Until then, use Add to calendar on any plan or event.</p></div>;
  if (!c.connected) return (
    <div className="panel stack">
      <h2 style={{ margin: 0 }}>Connect your calendar</h2>
      <p style={{ marginBottom: 0 }}>Do it once. Your plans, events and trips show up in your own calendar, and when a plan moves or gets called off, your calendar follows.</p>
      <button className="btn primary block" disabled={busy} onClick={() => run(() => call("/api/calendar", {}))}>{busy ? "Getting it ready" : "Connect my calendar"}</button>
      <p className="muted small" style={{ marginBottom: 0 }}>Works with Apple, Google and Outlook. Lively can&apos;t see anything else in your calendar.</p>
      {err && <p className="error" role="alert" style={{ marginBottom: 0 }}>{err}</p>}
    </div>
  );

  const links = connectLinks(c.feed!);
  const readers = (Object.entries(c.readers) as [Reader, string][]).sort((a, b) => b[1].localeCompare(a[1]));
  const web = { target: "_blank", rel: "noopener noreferrer" };
  const apple = <a className={"btn primary block"} href={links.apple}>{on === "computer" ? "Apple Calendar on this Mac" : "Apple Calendar"}</a>;
  const google = <a className={"btn block"} href={links.google} {...web}>Google Calendar</a>;
  return (
    <>
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>{readers.length ? "Your calendar is connected" : "Pick your calendar"}</h2>
        {readers.length
          ? readers.map(([k, at]) => <p key={k} className="cal-read"><Icon name="check" size={16} /> <span>{READER_NAMES[k]} last checked {ago(at)}</span></p>)
          : <p className="muted" style={{ marginBottom: 0 }}>Tap yours, then say yes when it asks to subscribe or add the calendar.</p>}
        {readers.length > 0 && !more && <button type="button" className="btn block" onClick={() => setMore(true)}>Connect another calendar</button>}
        {(readers.length === 0 || more) && <>
        {on !== "android" && apple}
        {/* Google's own phone apps can't add a calendar from a link. */}
        {on === "computer" && google}
        {on === "android" && <p className="notice" style={{ marginBottom: 0 }}>Google only lets you add a calendar from a computer, and then it shows on your phone too. Open Lively on a computer, search for &quot;calendar&quot; and tap Google Calendar.</p>}
        <a className="btn block" href={links.outlook} {...web}>Outlook</a>
        <a className="btn block" href={links.work} {...web}>Outlook for work or school</a>
        <button type="button" className="btn block" onClick={copy}><Icon name="copy" size={16} /> Copy the link for another app</button>
        {on === "ios" && <p className="muted small" style={{ marginBottom: 0 }}>Use Google Calendar on your iPhone? Google only lets you add a calendar from a computer. Open Lively there and tap Google Calendar, and it shows on your phone too.</p>}
        </>}
        <p className="muted small" style={{ marginBottom: 0 }}>Your calendar app decides how often it checks. Google can take up to a day to show something new. For something tonight, use Add to calendar on the plan.</p>
        {said && <p className="small" role="status" style={{ marginBottom: 0 }}>{said}</p>}
        {err && <><p className="error" role="alert" style={{ marginBottom: 0 }}>{err}</p><p className="small cal-link">{c.feed}</p></>}
      </div>
      <div className="panel">
        <h2>What goes in it</h2>
        <p className="muted small" style={{ marginBottom: 0 }}>Always: plans you&apos;re in, events and nights you&apos;re going to.</p>
        {INCLUDES.map((i) => (
          <label key={i.key} className="switch-row" style={{ margin: 0, fontWeight: 400 }}>
            <span>{i.label}</span>
            <input type="checkbox" checked={c.include[i.key as IncludeKey]} disabled={busy} onChange={(e) => run(() => call("/api/calendar", { include: { ...c.include, [i.key]: e.target.checked } }))} />
          </label>
        ))}
      </div>
      <div className="panel stack">
        <h2 style={{ margin: 0 }}>Keep it private</h2>
        <p className="muted small" style={{ marginBottom: 0 }}>Your calendar link works without a login, so don&apos;t share it. It never holds home addresses, booking codes, notes or who&apos;s coming. If someone else got it, make a new one and connect again.</p>
        <div className="row">
          <button type="button" className={`btn sm ${asked === "renew" ? "danger" : ""}`} disabled={busy} onClick={() => (asked === "renew" ? run(() => call("/api/calendar", { renew: true }), "The old link has stopped working. Tap your calendar to connect again.") : setAsked("renew"))}>{asked === "renew" ? "Yes, stop the old link" : "Make a new link"}</button>
          <button type="button" className={`btn sm ${asked === "off" ? "danger" : ""}`} disabled={busy} onClick={() => (asked === "off" ? run(() => call("/api/calendar", undefined, "DELETE")) : setAsked("off"))}>{asked === "off" ? "Yes, disconnect" : "Disconnect"}</button>
        </div>
        <p className="muted small" style={{ marginBottom: 0 }}>After disconnecting, remove the Lively calendar in your calendar app too, or what it already copied may stay there.</p>
      </div>
    </>
  );
}
