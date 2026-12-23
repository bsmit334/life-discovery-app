"use client";
import MoreInLively from "../search/MoreInLively";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CityEventView } from "@/lib/cityEvents";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";
import { addDays, dateLabel, KIND_LABEL, monthLabel, weekendRange } from "./format";

type When = "all" | "week" | "weekend" | "month";

export default function WhatsOn({ events, photos = {}, today, cityName = "London", initialWhen = "all" }: { events: CityEventView[]; photos?: Record<string, string>; today: string; cityName?: string; initialWhen?: When }) {
  const [when, setWhen] = useState<When>(initialWhen);
  const [cat, setCat] = useState<Category | "all">("all");
  const [kind, setKind] = useState<"all" | "event" | "promotion" | "class" | "going">("all");
  const [q, setQ] = useState("");
  const cats = CATEGORIES.filter((c) => events.some((e) => e.category === c));

  const shown = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const [ws, we] = when === "week" ? [today, addDays(today, 6)] : when === "weekend" ? weekendRange(today) : when === "month" ? [today, addDays(today, 30)] : [today, "9999-12-31"];
    return events.filter((e) => {
      const end = e.endsOn ?? e.startsOn;
      if (e.startsOn > we || end < ws) return false;
      if (cat !== "all" && e.category !== cat) return false;
      if (kind === "going" ? !e.myRsvp : kind !== "all" && e.kind !== kind) return false;
      const hay = `${e.title} ${e.venue} ${e.summary} ${e.tags.join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [events, when, cat, kind, q, today]);

  let lastMonth = "";
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1 className="page-title">What's on in {cityName}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Concerts, comedy, games, markets, classes and deals. Tap one to say you're going or bring a friend.</p>
        </div>
        <Link href="/events/new" className="btn primary">Post an event</Link>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, venues or artists" aria-label="Search events" />
      <div className="tabs">
        {([["all", "Upcoming"], ["week", "Next 7 days"], ["weekend", "This weekend"], ["month", "Next 30 days"]] as [When, string][]).map(([k, l]) => (
          <button key={k} className={when === k ? "on" : ""} onClick={() => setWhen(k)}>{l}</button>
        ))}
      </div>
      <div className="pills">
        {([["all", "Everything"], ["event", "Events"], ["promotion", "Promotions"], ["class", "Classes"], ["going", "My plans"]] as const).map(([k, l]) => (
          <button key={k} className={`pill ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>{l}</button>
        ))}
        <span style={{ width: 8 }} />
        <button className={`chip ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>All types</button>
        {cats.map((c) => <button key={c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>
      {shown.length === 0 && <p className="muted">Nothing matches yet. Try another filter, or post something yourself.</p>}
      {shown.length === 0 && <MoreInLively q={q} skip="events" />}
      <ul className="ev-list">
        {shown.map((e) => {
          const m = e.startsOn < today ? "On now" : monthLabel(e.startsOn);
          const head = m !== lastMonth ? (lastMonth = m) : "";
          return (
            <li key={e.id}>
              {head && <h2 className="section-title" style={{ margin: "18px 4px 8px" }}>{head}</h2>}
              <Link prefetch={false} href={`/events/${e.id}`} className="ev-row">
                {/* Already running: "13 Nov" looked like it was over, so say when it ends instead. */}
                <div className={`ev-date ${e.startsOn < today ? "now" : ""}`}>
                  {e.startsOn < today && <i>Until</i>}
                  <b>{new Date(`${e.startsOn < today ? e.endsOn ?? e.startsOn : e.startsOn}T12:00:00`).getDate()}</b>
                  <span>{new Date(`${e.startsOn < today ? e.endsOn ?? e.startsOn : e.startsOn}T12:00:00`).toLocaleDateString("en-CA", { month: "short" })}</span>
                </div>
                <div className="ev-main">
                  <b className="ellipsis">{e.title}</b>
                  <span className="muted small ellipsis">{[dateLabel(e.startsOn, e.endsOn), e.timeText, e.venue].filter(Boolean).join(" · ")}</span>
                  <span className="row" style={{ gap: 6, marginTop: 4 }}>
                    <span className="chip mini">{CATEGORY_LABELS[e.category]}</span>
                    {e.kind !== "event" && <span className="chip mini">{KIND_LABEL[e.kind]}</span>}
                    {e.source === "member" && <span className="chip mini">Member post</span>}
                    {e.going > 0 && <span className="muted small">{e.going} going</span>}
                    {e.myRsvp && <span className="chip mini on">{e.myRsvp === "going" ? "You're going" : "Interested"}</span>}
                  </span>
                </div>
                {photos[e.id] && <img className="ev-thumb" src={photos[e.id]} alt="" loading="lazy" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
