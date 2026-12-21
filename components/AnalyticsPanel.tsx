"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Analytics } from "@/lib/analytics";
import type { SurveyResults } from "@/lib/survey";

const SLOT_LABEL: Record<string, string> = { familiar: "Familiar (matches interests)", adjacent: "Adjacent (related to what they liked)", surprise: "Something different" };

function Bar({ value, max, color = "var(--accent)" }: { value: number; max: number; color?: string }) {
  return (
    <div style={{ background: "var(--soft)", borderRadius: 999, height: 10, minWidth: 80, flex: 1 }}>
      <div style={{ background: color, borderRadius: 999, height: 10, width: `${max && value ? Math.max(2, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

const Stat = ({ v, l, hint }: { v: React.ReactNode; l: string; hint?: string }) => (
  <div className="stat" title={hint}>
    <b>{v}</b>
    <span className="muted small">{l}</span>
  </div>
);

const MISS_COLOR: Record<string, string> = { very: "var(--accent)", somewhat: "#8fb04a", not: "var(--soft-2)" };

function SurveySection({ s, days }: { s: SurveyResults; days: number }) {
  if (!s.ready) {
    return (
      <>
        <h3>Pilot survey: would they miss it?</h3>
        <p className="muted">The survey isn't switched on in the database yet. Run <code>supabase/009_trust_survey.sql</code> once in the Supabase SQL editor.</p>
      </>
    );
  }
  const maxUse = Math.max(1, ...s.usefulness.map((u) => u.count));
  return (
    <>
      <h3>Pilot survey: would they miss it?</h3>
      <p className="muted small" style={{ margin: 0 }}>Each tester's latest answer in the last {days} days. Testers are asked after 3 days (or their first logged first), then monthly, and can answer any time from Settings.</p>
      {s.responses === 0 ? <p className="muted">No answers yet.</p> : (
        <>
          <div className="stats">
            <Stat v={s.responses} l="Testers answered" />
            <Stat v={`${s.veryDisappointedPct}%`} l="Very disappointed without it" hint="The standard product/market fit test. 40% or more is a strong sign people would genuinely miss the product." />
            <Stat v={`${s.avgUsefulness} / 5`} l="Average usefulness" />
            <Stat v={`${s.tried.find((t) => t.id === "yes")?.pct ?? 0}%`} l="Say they tried something new" />
          </div>
          <div className="stack" style={{ gap: 6 }}>
            {s.miss.map((m) => (
              <div key={m.id} className="row" style={{ flexWrap: "nowrap" }}>
                <span className="small" style={{ width: 210 }}>{m.label}</span>
                <Bar value={m.count} max={s.responses} color={MISS_COLOR[m.id]} />
                <b className="small" style={{ width: 70, textAlign: "right" }}>{m.count} ({m.pct}%)</b>
              </div>
            ))}
          </div>
          <table>
            <thead><tr><th>Has Lively helped them try something new?</th><th>People</th></tr></thead>
            <tbody>{s.tried.map((t) => <tr key={t.id}><td>{t.label}</td><td>{t.count} <span className="muted">({t.pct}%)</span></td></tr>)}</tbody>
          </table>
          <div className="row" style={{ alignItems: "flex-end", gap: 10, height: 90, flexWrap: "nowrap", maxWidth: 360 }}>
            {s.usefulness.map((u) => (
              <div key={u.value} title={`${u.value}: ${u.count}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <span className="small muted">{u.count}</span>
                <div style={{ width: "100%", maxWidth: 34, background: "var(--accent)", borderRadius: 6, height: Math.max(3, (u.count / maxUse) * 50) }} />
                <span className="small muted">{u.value}</span>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ margin: 0 }}>Usefulness, 1 (not useful) to 5 (extremely)</p>
          <h3>What testers said (anonymous, newest first)</h3>
          {s.comments.length === 0 ? <p className="muted">No comments yet.</p> : (
            <div className="stack" style={{ gap: 8 }}>
              {s.comments.map((c, i) => (
                <div key={i} className="ev-note small">
                  <div className="muted" style={{ marginBottom: 4 }}>{new Date(c.at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })} · {s.miss.find((m) => m.id === c.miss)?.label}</div>
                  {c.benefit && <div><b>Gets from it:</b> {c.benefit}</div>}
                  {c.improve && <div><b>Would improve:</b> {c.improve}</div>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function AnalyticsPanel({ initial }: { initial: Analytics }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  async function load(days: number) {
    setLoading(true);
    try {
      setData(await call<Analytics>(`/api/admin/analytics?days=${days}`, undefined, "GET"));
    } finally {
      setLoading(false);
    }
  }

  if (!data.ready) {
    return (
      <div className="panel">
        <h2>Analytics</h2>
        <p className="muted">Analytics isn't switched on in the database yet. Run <code>supabase/004_events.sql</code> once in the Supabase SQL editor, then reload this page.</p>
      </div>
    );
  }
  const f = data.funnel;
  const steps: [string, number][] = [["Shown in feed", f.shown], ["Opened", f.opened], ["Saved", f.saved], ["Planned", f.planned], ["Tried", f.tried]];
  const maxCat = Math.max(1, ...data.categories.map((c) => c.saved + c.tried));
  const maxDay = Math.max(1, ...data.daily.map((d) => d.users));

  return (
    <div className="panel stack" style={{ opacity: loading ? 0.6 : 1 }}>
      <div className="row between">
        <h2>Analytics</h2>
        <div className="row">
          {[7, 28, 90].map((d) => <button key={d} className={`chip ${data.days === d ? "on" : ""}`} onClick={() => load(d)}>Last {d} days</button>)}
        </div>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Real testers only (demo and admin accounts are left out). Counts each person once per idea.</p>

      <h3>People</h3>
      <div className="stats">
        <Stat v={data.people.testers} l="Testers signed up" />
        <Stat v={data.people.active7} l="Active in last 7 days" />
        <Stat v={data.people.returning7} l="Came back on 2+ days this week" />
        <Stat v={`${data.people.weeklyRetention}%`} l={`Week-to-week return (of ${data.people.lastWeekActive})`} hint="Of people active 8–14 days ago, the share who were active again in the last 7 days." />
        <Stat v={data.people.activeWindow} l={`Active in last ${data.days} days`} />
      </div>

      <h3>From idea to doing it</h3>
      <div className="stack" style={{ gap: 6 }}>
        {steps.map(([l, v]) => (
          <div key={l} className="row" style={{ flexWrap: "nowrap" }}>
            <span className="small" style={{ width: 120 }}>{l}</span>
            <Bar value={v} max={Math.max(1, f.shown)} />
            <b className="small" style={{ width: 50, textAlign: "right" }}>{v}</b>
          </div>
        ))}
      </div>
      <div className="stats">
        <Stat v={`${data.conversion.openRate}%`} l="Shown → opened" />
        <Stat v={`${data.conversion.savesToPlans}%`} l="Saved → planned" />
        <Stat v={`${data.conversion.plansToTried}%`} l="Planned → tried" />
      </div>

      <h3>Familiar vs. new: does exploring work?</h3>
      <table>
        <thead><tr><th>Kind of pick</th><th>Shown</th><th>Engaged</th><th>Saved or tried</th><th>Not for me</th></tr></thead>
        <tbody>
          {data.slots.map((s) => (
            <tr key={s.slot}>
              <td>{SLOT_LABEL[s.slot]}</td>
              <td>{s.shown}</td>
              <td>{s.engaged} <span className="muted">({s.engageRate}%)</span></td>
              <td>{s.saved} <span className="muted">({s.saveRate}%)</span></td>
              <td>{s.passed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="stats">
        <Stat v={data.exploration.triedAnything} l="People who tried something" />
        <Stat v={`${data.exploration.branchedPct}%`} l="Of them, tried a new area" hint="Tried something in a category they didn't pick at sign-up." />
        <Stat v={data.exploration.categoriesPerTrier} l="Areas tried per person" />
      </div>

      <h3>By area</h3>
      <table>
        <thead><tr><th>Area</th><th>Shown</th><th>Saved</th><th>Tried</th><th>Not for me</th><th style={{ width: "30%" }}></th></tr></thead>
        <tbody>
          {data.categories.map((c) => (
            <tr key={c.category}>
              <td>{c.label}</td><td>{c.shown}</td><td>{c.saved}</td><td>{c.tried}</td><td>{c.passed}</td>
              <td><Bar value={c.saved + c.tried} max={maxCat} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Most saved ideas</h3>
      {data.top.length === 0 ? <p className="muted">Nothing yet.</p> : (
        <table>
          <thead><tr><th>Idea</th><th>Opened</th><th>Saved</th><th>Tried</th></tr></thead>
          <tbody>
            {data.top.map((t) => (
              <tr key={t.id}><td><Link href={`/activity/${t.id}`}>{t.title}</Link></td><td>{t.opened}</td><td>{t.saved}</td><td>{t.tried}</td></tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Active people per day (last 14 days)</h3>
      {data.daily.length === 0 ? <p className="muted">Nothing yet.</p> : (
        <div className="row" style={{ alignItems: "flex-end", gap: 6, height: 110, flexWrap: "nowrap" }}>
          {data.daily.map((d) => (
            <div key={d.day} title={`${d.day}: ${d.users}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span className="small muted">{d.users}</span>
              <div style={{ width: "100%", maxWidth: 28, background: "var(--accent)", borderRadius: 6, height: Math.max(4, (d.users / maxDay) * 70) }} />
              <span className="small muted">{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
      )}
      <SurveySection s={data.survey} days={data.days} />

      <p className="muted small" style={{ margin: 0 }}>Stored in our own database: no IP addresses, device details, locations or search text. Kept 180 days, deleted with the account, included in “Download my data”.</p>
    </div>
  );
}
