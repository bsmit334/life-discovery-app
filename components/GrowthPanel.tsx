"use client";
import Link from "next/link";
import type { GrowthDashboard } from "@/lib/growth";

const Stat = ({ v, l, prev, hint }: { v: number; l: string; prev?: number; hint?: string }) => {
  const diff = prev === undefined ? null : v - prev;
  return (
    <div className="stat" title={hint}>
      <b>{v}</b>
      <span className="muted small">{l}{diff !== null && diff !== 0 && <> · <span style={{ color: diff > 0 ? "var(--accent)" : "#b04a4a" }}>{diff > 0 ? "+" : ""}{diff} vs last week</span></>}</span>
    </div>
  );
};

const SOURCE: Record<string, string> = { invite: "Invite link", share: "Shared board or plan", event: "Shared event", activity: "Shared place or idea", campus: "Campus or community page", direct: "Direct" };
const weekLabel = (w: string) => new Date(`${w}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const target = (t: string) => {
  const [k, id] = t.split(":");
  const label = { board: "Life Boards", plan: "Plans", event: "Event", activity: "Place or idea", invite: "Invite link", link: "Shared link" }[k] ?? k;
  return k === "event" && id ? <Link href={`/events/${id}`} className="linkish">{label} {id}</Link> : k === "activity" && id ? <Link href={`/activity/${id}`} className="linkish">{label} {id}</Link> : label;
};

/** Admin: the one number that matters (weekly people who save or go), and where new people come from. */
export default function GrowthPanel({ initial: g }: { initial: GrowthDashboard }) {
  if (!g.available) {
    return (
      <section className="panel stack">
        <h2>Growth</h2>
        <p className="muted">Growth tracking isn&apos;t switched on in the database yet. Run <code>supabase/018_growth.sql</code> once in the Supabase SQL editor.</p>
      </section>
    );
  }
  const now = g.weeks[g.weeks.length - 1];
  const last = g.weeks[g.weeks.length - 2];
  const max = Math.max(1, ...g.weeks.map((w) => w.active));
  return (
    <section className="panel stack growth-panel">
      <h2 style={{ margin: 0 }}>Growth</h2>
      <p className="muted small" style={{ margin: 0 }}>Weeks start Monday, London time. Real members only (no demo or admin accounts). Link-preview robots aren&apos;t counted.</p>
      <div className="stats">
        <Stat v={now.active} prev={last?.active} l="Weekly active (saved or going)" hint="The number to grow: people who saved something or said they're going this week." />
        <Stat v={now.savers} prev={last?.savers} l="Saved something" />
        <Stat v={now.goers} prev={last?.goers} l="Going to something" />
        <Stat v={now.signups} prev={last?.signups} l="New members" />
        <Stat v={now.invited} prev={last?.invited} l="Joined from an invite" />
        <Stat v={now.shares} prev={last?.shares} l="Shares" />
        <Stat v={now.opens} prev={last?.opens} l="Shared links opened" />
      </div>
      <div className="growth-chart" aria-label="Weekly active members">
        {g.weeks.map((w) => (
          <div key={w.week} className="growth-col" title={`${w.active} active, week of ${weekLabel(w.week)}`}>
            <span className="small">{w.active}</span>
            <div style={{ height: `${Math.max(2, (w.active / max) * 100)}%` }} />
            <span className="muted small">{weekLabel(w.week)}</span>
          </div>
        ))}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Week of</th><th>Active</th><th>Saved</th><th>Going</th><th>New</th><th>Invited</th><th>Shares</th><th>Opens</th><th>Hosted RSVPs</th></tr></thead>
          <tbody>
            {[...g.weeks].reverse().map((w) => (
              <tr key={w.week}><td>{weekLabel(w.week)}</td><td><b>{w.active}</b></td><td>{w.savers}</td><td>{w.goers}</td><td>{w.signups}</td><td>{w.invited}</td><td>{w.shares}</td><td>{w.opens}</td><td>{w.hostedRsvps}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="growth-grid">
        <div>
          <h3>Where new members came from</h3>
          {g.sources.length === 0 ? <p className="muted small">No signups yet in this period.</p> : (
            <table><tbody>{g.sources.map((s) => <tr key={s.source}><td>{SOURCE[s.source] ?? s.source}</td><td>{s.n}</td></tr>)}</tbody></table>
          )}
          <p className="muted small">All time: {g.totals.members} members, {g.totals.invited} joined from an invite.</p>
        </div>
        <div>
          <h3>Top inviters</h3>
          {g.inviters.length === 0 ? <p className="muted small">Nobody has joined from an invite yet.</p> : (
            <table><tbody>{g.inviters.map((i) => <tr key={i.username || i.name}><td>{i.username ? <Link href={`/u/${i.username}`} className="linkish">{i.name}</Link> : i.name}</td><td>{i.n}</td></tr>)}</tbody></table>
          )}
        </div>
        <div>
          <h3>Schools and communities</h3>
          {g.communities.length === 0 ? <p className="muted small">Nobody has picked one yet.</p> : (
            <table><tbody>{g.communities.map((c) => <tr key={c.slug}><td><Link href={`/c/${c.slug}`} className="linkish">{c.name}</Link></td><td>{c.n}</td></tr>)}</tbody></table>
          )}
          {g.campusOpens.length > 0 && <p className="muted small">Campus page opens: {g.campusOpens.map((c) => `${c.name} ${c.n}`).join(", ")}</p>}
        </div>
        <div>
          <h3>Clubs and teams named</h3>
          {g.clubs.length === 0 ? <p className="muted small">None yet.</p> : (
            <table><tbody>{g.clubs.map((c) => <tr key={c.note}><td>{c.note}</td><td>{c.n}</td></tr>)}</tbody></table>
          )}
        </div>
        <div>
          <h3>Most shared</h3>
          {g.shared.length === 0 ? <p className="muted small">Nothing shared yet.</p> : (
            <table><tbody>{g.shared.map((s) => <tr key={s.target}><td>{target(s.target)}</td><td>{s.n}</td></tr>)}</tbody></table>
          )}
        </div>
      </div>
    </section>
  );
}
