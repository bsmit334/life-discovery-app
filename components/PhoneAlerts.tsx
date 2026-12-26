"use client";
import { useEffect, useState } from "react";
import type { PushSettings } from "@/lib/push";
import { IosSteps } from "./InstallTip";
import { usePush } from "./usePush";

const ROWS: { key: keyof PushSettings; title: string; text: string }[] = [
  { key: "messages", title: "Messages and friend requests", text: "Who it's from, never what it says, and how many you haven't read on Lively's icon. Not for groups you've muted." },
  { key: "plans", title: "Plans and friends going out", text: "Invites, answers, a new date, the day before, and when a friend picks a night." },
  { key: "weekend", title: "Friday picks", text: "One alert on Friday with ideas for your weekend." },
];

/** Settings panel: turn alerts on for this device and pick what they're for. */
export default function PhoneAlerts() {
  const p = usePush();
  const [tested, setTested] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)), []);
  if (p.supported === null || !p.state) return <div className="panel" id="alerts"><h2>Phone alerts</h2><p className="muted" style={{ margin: 0 }}>Get a buzz when someone messages you, sends a friend request or makes a plan.</p></div>;

  return (
    <div className="panel stack" id="alerts">
      <h2 style={{ margin: 0 }}>Phone alerts</h2>
      {!p.state.available ? (
        <p className="notice" style={{ margin: 0 }}>Phone alerts switch on after a quick database update.</p>
      ) : !p.supported ? (
        ios ? (
          <>
            <p className="muted" style={{ margin: 0 }}>iPhones only allow alerts from apps on your Home Screen. Add Lively first, open it from there, and come back to this page:</p>
            <IosSteps />
          </>
        ) : <p className="muted" style={{ margin: 0 }}>This browser can't show alerts. Try Lively in Chrome, Edge, Firefox or Safari.</p>
      ) : p.permission === "denied" ? (
        <p className="muted" style={{ margin: 0 }}>Alerts are blocked for Lively on this device. {ios ? "Open the iPhone Settings app, tap Notifications, then Lively, and allow them." : "Open your browser's site settings for Lively, allow notifications, then reload this page."}</p>
      ) : !p.state.on ? (
        <>
          <p className="muted" style={{ margin: 0 }}>Get a buzz for messages, friend requests, plans and friends going out, plus your Friday picks. Nothing else, and quiet from 11 p.m. to 8 a.m. except for messages from people you chat with.</p>
          <button className="btn primary" disabled={p.busy} onClick={p.turnOn}>{p.busy ? "Turning on" : "Turn on phone alerts"}</button>
        </>
      ) : (
        <>
          <p className="muted" style={{ margin: 0 }}>On for this device. Quiet from 11 p.m. to 8 a.m. except for messages from people you chat with.</p>
          <div>
            {ROWS.map((r) => (
              <label key={r.key} className="switch-row" style={{ margin: 0, fontWeight: 400 }}>
                <span><b style={{ display: "block", fontSize: 15 }}>{r.title}</b><span className="muted small">{r.text}</span></span>
                <input type="checkbox" checked={p.state!.settings[r.key]} disabled={p.busy} onChange={(e) => p.save({ [r.key]: e.target.checked })} />
              </label>
            ))}
          </div>
          <div className="row">
            <button className="btn" disabled={p.busy} onClick={async () => setTested(await p.test())}>Send a test</button>
            <button className="btn" disabled={p.busy} onClick={p.turnOff}>Turn off on this device</button>
          </div>
          {tested && !p.err && <p className="muted small" style={{ margin: 0 }}>Sent. If nothing shows up, check that Focus or Do Not Disturb is off.</p>}
        </>
      )}
      {p.err && <p className="error">{p.err}</p>}
    </div>
  );
}

const DISMISS_KEY = "lively-alerts-tip";

/** A one-time offer where alerts would have helped. Closing it is final; Settings always has the switch. */
export function AlertsTip({ text }: { text: string }) {
  const p = usePush();
  const [closed, setClosed] = useState(true);
  useEffect(() => { try { setClosed(!!localStorage.getItem(DISMISS_KEY)); } catch {} }, []);
  const close = () => {
    setClosed(true);
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch {}
  };
  if (closed || !p.supported || !p.state?.available || p.state.on || p.permission === "denied") return null;
  return (
    <div className="notice alerts-tip">
      <span>{text}</span>
      <span className="row" style={{ gap: 8 }}>
        <button className="btn primary sm" disabled={p.busy} onClick={p.turnOn}>Turn on alerts</button>
        <button className="btn sm" onClick={close}>Not now</button>
      </span>
      {p.err && <span className="error">{p.err}</span>}
    </div>
  );
}
