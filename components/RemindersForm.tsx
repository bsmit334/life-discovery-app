"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { ReminderSettings } from "@/lib/notifications";

const ROWS: { key: keyof ReminderSettings; title: string; text: string }[] = [
  { key: "planReminders", title: "Reminders for my plans", text: "One reminder the day before something you've planned." },
  { key: "weeklyPicks", title: "Weekend picks", text: "Three ideas and what's on in your city, once a week on Friday." },
  { key: "friendActivity", title: "Friends", text: "Friend requests, and when a friend is going out, invites you to a plan or a shared board, or says they're in." },
  { key: "email", title: "Also send these by email", text: "Off unless you turn it on. Every email has a link to switch it off." },
];

export default function RemindersForm({ initial, available, emailReady }: { initial: ReminderSettings; available: boolean; emailReady: boolean }) {
  const [s, setS] = useState(initial);
  const [err, setErr] = useState("");
  async function toggle(key: keyof ReminderSettings, value: boolean) {
    const prev = s;
    setS({ ...s, [key]: value });
    setErr("");
    try {
      setS(await call<ReminderSettings>("/api/reminders", { [key]: value }));
    } catch (e) {
      setS(prev);
      setErr((e as Error).message);
    }
  }
  return (
    <div className="panel" id="reminders">
      <h2>Reminders</h2>
      <p className="muted small">Gentle by design: no streaks and no "we miss you" messages.</p>
      {!available && <p className="notice">Reminders switch on after a quick database update.</p>}
      {ROWS.map((r) => (
        <label key={r.key} className="switch-row" style={{ margin: 0, fontWeight: 400 }}>
          <span>
            <b style={{ display: "block", fontSize: 15 }}>{r.title}</b>
            <span className="muted small">{r.key === "email" && !emailReady ? "Email isn't set up on this site yet. Reminders still show in the app." : r.text}</span>
          </span>
          <input type="checkbox" checked={s[r.key]} disabled={!available} onChange={(e) => toggle(r.key, e.target.checked)} />
        </label>
      ))}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
