"use client";
import { daysIn, meets, moneyIn, readRange, type Range } from "@/lib/ownRange";
import RangePick from "./RangePick";
import { cityToday, daysUntil } from "@/lib/dates";
import { CITIES, type CityId } from "@/lib/cities";
import Link from "next/link";
import { useMemo, useState } from "react";
import { call } from "@/lib/client";
import { announceSaved } from "@/components/SaveSheet";
import { unsplash } from "@/lib/photos";
import { photoLayers } from "@/lib/photoSize";
import type { BoardItem } from "@/lib/types";

export interface TripCard {
  id: string;
  title: string;
  summary: string;
  photo: string; // full image url
  sitePhoto?: string;
  credit?: string; // "Photo: site.com" when it is the place's own website photo
  website?: string;
  driveMins: number;
  how: string;
  length: string;
  seasons: string[];
  region: string;
  costText: string;
}
export interface BigTripCard {
  id: string;
  title: string;
  place: string;
  summary: string;
  photo: string;
  days: string;
  budget: string;
  bestTime: string;
  flight: string;
}

export interface MyTrip { id: string; title: string; startDate?: string; days: number; activityId?: string; people: number; photo?: string }

const DRIVES = [{ v: "", l: "Any" }, { v: "0-1", l: "Under 1 h" }, { v: "0-2", l: "Under 2 h" }, { v: "0-3", l: "Under 3 h" }];
const BUDGETS = [{ v: "", l: "Any" }, { v: "0-1000", l: "Under $1,000" }, { v: "1000-2000", l: "$1,000 to $2,000" }, { v: "2000+", l: "$2,000 or more" }];
const DAYS = [{ v: "", l: "Any" }, { v: "0-4", l: "Up to 4 days" }, { v: "5-7", l: "5 to 7 days" }, { v: "8+", l: "8 or more" }];
/** No filter fits everything; a trip that doesn't say fits no filter. */
const fits = (want: string, has: Range | null) => { const w = readRange(want); return !w || (!!has && meets(w, has)); };

const seasonNow = () => ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "fall", "fall", "fall", "winter"][new Date().getMonth()];
const fmtDrive = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}`);

export default function TravelGuide({ trips, bigTrips, plans: initialPlans, mine = [], planner = false, city = "london" }: { /** Trips they are shaping themselves. */ mine?: MyTrip[]; /** Whether the trip planner is switched on. */ planner?: boolean; trips: TripCard[]; bigTrips: BigTripCard[]; plans: (BoardItem & { photo?: string })[]; city?: CityId }) {
  const [tab, setTab] = useState<"near" | "far">(bigTrips.length ? "far" : "near");
  const [season, setSeason] = useState<string>("");
  const [drive, setDrive] = useState("");
  const [budget, setBudget] = useState("");
  const [days, setDays] = useState("");
  const [length, setLength] = useState("");
  const [plans, setPlans] = useState(initialPlans);
  const [planning, setPlanning] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [toast, setToast] = useState("");
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2000); };

  const shown = useMemo(
    () => trips
      .filter((t) => (!season || t.seasons.includes(season)) && fits(drive, { min: t.driveMins / 60, max: t.driveMins / 60 }) && (!length || t.length === length))
      .sort((a, b) => a.driveMins - b.driveMins),
    [trips, season, drive, length],
  );
  const far = useMemo(() => bigTrips.filter((t) => fits(budget, moneyIn(t.budget)) && fits(days, daysIn(t.days))), [bigTrips, budget, days]);
  const now = seasonNow();
  const planned = new Set(mine.map((t) => t.activityId).filter(Boolean));
  // A trip with its own plan shows once, as the plan. Finished ones drop off a week later.
  const trips2 = mine.filter((t) => !t.startDate || daysUntil(t.startDate) > -(t.days + 7));
  const upcoming = plans.filter((p) => p.planDate && !planned.has(p.activityId) && daysUntil(p.planDate) >= 0).sort((a, b) => a.planDate!.localeCompare(b.planDate!));

  async function plan(id: string, title: string, photo: string) {
    if (!date) return say("Pick a date first");
    try {
      const item = await call<BoardItem>("/api/board", { activityId: id, state: "planning" });
      const updated = await call<BoardItem>(`/api/board/${item.id}`, { planDate: date }, "PATCH");
      setPlans((ps) => [...ps.filter((p) => p.id !== updated.id), { ...updated, title, photo }]);
      setPlanning(null);
      setDate("");
      say(daysUntil(date) > 1 ? `Planned! ${daysUntil(date)} days to go` : "Planned!");
    } catch (e) {
      say((e as Error).message);
    }
  }
  async function save(id: string) {
    try {
      await call("/api/feedback", { activityId: id, action: "want_to_try" });
      announceSaved({ activityId: id });
    } catch (e) {
      say((e as Error).message);
    }
  }
  const planBox = (id: string, title: string, photo: string) =>
    planning === id ? (
      <div className="plan-box">
        <input type="date" value={date} min={cityToday()} onChange={(e) => setDate(e.target.value)} aria-label="Trip date" />
        <button className="btn primary sm" onClick={() => plan(id, title, photo)}>Set date</button>
        <button className="btn sm" onClick={() => setPlanning(null)}>Cancel</button>
      </div>
    ) : (
      <div className="row">
        {planner ? <Link prefetch={false} className="btn primary sm" href={`/trip/new?from=${id}`}>Plan it</Link> : <button className="btn primary sm" onClick={() => { setPlanning(id); setDate(""); }}>Plan it</button>}
        <button className="btn sm" onClick={() => save(id)}>Save</button>
        <Link prefetch={false} className="btn sm" href={`/activity/${id}`}>Details</Link>
      </div>
    );

  return (
    <>
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.1),rgba(0,0,0,.6)),url(${unsplash("1517935706615-2717063c2225", 1400, 0.4)})` }}>
        <div>
          <span className="guide-kicker">Travel · from {CITIES[city].full}</span>
          <h1>Where to next?</h1>
          <p>Day trips under three hours, weekend escapes, and bigger trips worth saving up for. {planner ? "Make any of them your own." : "Pick a date and we'll count it down."}</p>
        </div>
      </section>

      {planner && (
        <div className="row between" style={{ margin: "14px 0" }}>
          <span className="muted small">Going somewhere else? Plan any trip, day by day.</span>
          <Link prefetch={false} className="btn sm" href="/trip/new">Plan your own trip</Link>
        </div>
      )}

      {upcoming.length + trips2.length > 0 && (
        <section className="countdowns">
          <h2 className="section-title">Your trips</h2>
          <div className="countdown-row">
            {trips2.map((t) => {
              const n = t.startDate ? daysUntil(t.startDate) : null;
              return (
                <Link prefetch={false} key={t.id} href={`/trip/${t.id}`} className="countdown blank" style={t.photo ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.7)),url(${t.photo})` } : undefined}>
                  {n !== null && n > 0 && <><b className="countdown-n">{n}</b><span>day{n === 1 ? "" : "s"} to go</span></>}
                  {n !== null && n <= 0 && <b>{n === 0 ? "Today!" : n > -t.days ? "Happening now" : "How was it?"}</b>}
                  <span className="ellipsis">{t.title}</span>
                  {n === null && <span>No dates yet</span>}
                </Link>
              );
            })}
            {upcoming.map((p) => {
              const n = daysUntil(p.planDate!);
              return (
                <Link key={p.id} href={p.activityId ? `/activity/${p.activityId}` : "/board"} className="countdown" style={p.photo ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.7)),url(${p.photo})` } : undefined}>
                  <b className="countdown-n">{n === 0 ? "Today!" : n}</b>
                  {n > 0 && <span>day{n === 1 ? "" : "s"} to go</span>}
                  <span className="ellipsis">{p.title}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="tabs">
        <button className={tab === "far" ? "on" : ""} onClick={() => setTab("far")} disabled={!bigTrips.length}>Big trips</button>
        <button className={tab === "near" ? "on" : ""} onClick={() => setTab("near")}>Day & weekend trips</button>
      </div>

      {tab === "near" && (
        <>
          <div className="pills">
            {["", "spring", "summer", "fall", "winter"].map((s) => (
              <button key={s} className={`pill ${season === s ? "on" : ""}`} onClick={() => setSeason(s)}>
                {s ? `${s[0].toUpperCase()}${s.slice(1)}${s === now ? " (now)" : ""}` : "Any season"}
              </button>
            ))}
          </div>
          <div className="pills">
            {["", "Half day", "Full day", "Weekend"].map((l) => (
              <button key={l} className={`pill ${length === l ? "on" : ""}`} onClick={() => setLength(l)}>{l || "Any length"}</button>
            ))}
          </div>
          <div className="range-set"><RangePick label="How long to get there" unit="h" own="My own" presets={DRIVES} value={drive} onChange={setDrive} /></div>
          <div className="trip-grid">
            {shown.map((t) => (
              <article key={t.id} className="trip-card">
                <Link prefetch={false} href={`/activity/${t.id}`} className="trip-photo" style={{ backgroundImage: photoLayers(t.sitePhoto, t.photo) }}>
                  <span className="trip-badge">{t.how === "Train" ? "Train" : "Drive"} {fmtDrive(t.driveMins)}</span>
                  <span className="trip-len">{t.length}</span>
                  {t.credit && <span className="eat-credit" style={{ top: "auto", bottom: 6 }}>Photo: {t.credit}</span>}
                </Link>
                <div className="trip-body">
                  <span className="muted small">{t.region} · {t.seasons.map((s) => s[0].toUpperCase() + s.slice(1)).join(", ")}</span>
                  <h2>{t.title}</h2>
                  <p className="small">{t.summary}</p>
                  <span className="muted small">{t.costText}</span>
                  {planBox(t.id, t.title, t.photo)}
                </div>
              </article>
            ))}
          </div>
          {!shown.length && <p className="muted center" style={{ padding: 30 }}>No trips match. Try another season or distance.</p>}
        </>
      )}

      {tab === "far" && (
        <>
        <div className="range-set">
          <RangePick label="Rough budget" unit="$" presets={BUDGETS} value={budget} onChange={setBudget} />
          <RangePick label="Days away" unit="days" presets={DAYS} value={days} onChange={setDays} />
        </div>
        {!far.length && <p className="muted center" style={{ padding: 30 }}>No trips match. Try a wider budget or more days.</p>}
        <div className="trip-grid">
          {far.map((t) => (
            <article key={t.id} className="trip-card big">
              <Link prefetch={false} href={`/activity/${t.id}`} className="trip-photo" style={{ backgroundImage: `url(${t.photo})` }}>
                <span className="trip-badge">{t.flight}</span>
                <span className="trip-len">{t.days}</span>
              </Link>
              <div className="trip-body">
                <span className="muted small">{t.place} · Best: {t.bestTime}</span>
                <h2>{t.title}</h2>
                <p className="small">{t.summary}</p>
                <span className="muted small">Rough budget: {t.budget}</span>
                {planBox(t.id, t.title, t.photo)}
              </div>
            </article>
          ))}
        </div>
        </>
      )}
      <p className="muted small center" style={{ margin: "24px 8px" }}>Drive times are rough, from {CITIES[city].centerLabel}. Prices, hours and entry rules change, so check each official site before you go.</p>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
