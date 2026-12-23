import type { Metadata } from "next";
import Link from "next/link";
import CalendarConnect from "@/components/calendar/CalendarConnect";
import Nav from "@/components/Nav";
import { calendarOf, connection } from "@/lib/calendar";
import { whenText } from "@/lib/calendarKinds";
import { cityToday } from "@/lib/dates";
import { nightLabel } from "@/lib/going";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your calendar · Lively" };

const SHOWN = 30;

/** Connect a calendar once, and see everything that's coming up. */
export default async function Page() {
  const u = await requirePageUser({ next: "/calendar" });
  const c = await connection(u.id);
  const today = cityToday();
  const all = (await calendarOf(u.id, c.include, today)).filter((e) => (e.lastDate ?? e.date) >= today);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <h1 style={{ fontSize: 24, margin: 0 }}>Your calendar</h1>
        <CalendarConnect initial={c} />
        <h2 className="section-title" style={{ margin: "8px 0 0" }}>Coming up</h2>
        {all.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Nothing yet. Tap I&apos;m going on <Link href="/events" className="linkish">an event</Link>, or <Link href="/plan/new" className="linkish">plan a night out</Link>, and it shows up here.</p>
        ) : all.slice(0, SHOWN).map((e) => (
          <Link key={e.uid} href={e.path} className="out-mine cal-row" prefetch={false}>
            <span><b>{e.maybe ? `Maybe: ${e.title}` : e.title}</b>{e.place && <span className="muted small">{e.place}</span>}</span>
            <span className="muted small">{nightLabel(e.date, today).replace("Tonight", "Today")}<br />{whenText(e)}</span>
          </Link>
        ))}
        {all.length > SHOWN && <p className="muted small" style={{ margin: 0 }}>And {all.length - SHOWN} more later on.</p>}
      </div>
    </main>
  );
}
