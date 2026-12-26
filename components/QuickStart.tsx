"use client";
// The first two minutes: tap a few interests, get a filled Life Board, make one plan.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { call } from "@/lib/client";
import type { GroupPlan } from "@/lib/friends";
import { CATEGORY_PHOTOS } from "@/lib/photos";
import { BOARD_LOOKS, DEFAULT_STYLE, isCollageLayout, type BoardLookId } from "@/lib/boardTheme";
import { CITIES, CITY_IDS, type CityId } from "@/lib/cities";
import InviteSheet from "./invite/InviteSheet";
import { CATEGORIES, CATEGORY_LABELS, type BoardItem, type Category, type Preferences } from "@/lib/types";
import type { Starter, StarterPick } from "@/lib/quickstart";
import { switchCity } from "./CitySwitcher";
import Icon from "./Icon";
import { AGE_RANGES } from "@/lib/ageRange";
import RangePick from "./RangePick";
import Img from "./Img";
import { CollageLayout } from "./board/Collage";
import { ScrapbookLayout, type Piece } from "./board/Looks";
import AddToCalendar from "./calendar/AddToCalendar";
import { iso, niceDay, quickNights } from "./board/PlanIt";
import { boardVars } from "./board/vars";
import type { Item } from "./board/media";

const BUDGET: { v: Preferences["budget"]; l: string }[] = [{ v: "any", l: "Any" }, { v: "free", l: "Free" }, { v: "low", l: "Under $25" }, { v: "medium", l: "Under $75" }];
// Scrapbook first: it names every idea, so people can see what they are swapping. These all look full with six.
const LOOKS: BoardLookId[] = ["scrapbook", "cutpaste", "bold", "ripped"];
type Step = "pick" | "board" | "plan" | "done";
const STEPS: Step[] = ["pick", "board", "plan"];
const none = () => {};
const noBadge = () => null;

const asItem = (p: StarterPick): Item => ({
  id: p.activity.id, userId: "", activityId: p.activity.id, title: p.activity.title, state: "curious", theme: p.activity.category,
  notes: "", links: [], isPrivate: true, createdAt: "", updatedAt: "", activity: p.activity as Item["activity"],
});

export default function QuickStart({ name, initial, city: initialCity, next }: {
  name: string;
  initial: Pick<Preferences, "interests" | "budget" | "ageRange">;
  city: CityId;
  /** Where they were headed when they signed up, if anywhere. */
  next: string | null;
}) {
  const [step, setStep] = useState<Step>("pick");
  const [interests, setInterests] = useState(initial.interests);
  // Things they typed in themselves. They go on the board next to our picks.
  const [mine, setMine] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [budget, setBudget] = useState(initial.budget);
  const [age, setAge] = useState(initial.ageRange);
  const [city, setCity] = useState(initialCity);
  const [picks, setPicks] = useState<StarterPick[]>([]);
  const [spares, setSpares] = useState<StarterPick[]>([]);
  const [look, setLook] = useState<BoardLookId>("scrapbook");
  const [saved, setSaved] = useState<BoardItem[]>([]);
  const [chosen, setChosen] = useState("");
  const [date, setDate] = useState("");
  const [inviting, setInviting] = useState(false);
  const [shared, setShared] = useState<GroupPlan | null>(null);
  const [swapped, setSwapped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const head = useRef<HTMLHeadingElement>(null);

  // Each step starts at the top, with its heading read out.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (step !== "pick") head.current?.focus({ preventScroll: true });
  }, [step]);

  const firstName = name.trim().split(/\s+/)[0] || "My";
  const title = firstName === "My" ? "My Life Board" : `${firstName}'s Life Board`;
  const leave = () => { window.location.href = next ?? "/board"; };

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const add = () => {
    const t = typed.trim();
    if (t && !mine.some((m) => m.toLowerCase() === t.toLowerCase())) setMine([...mine, t].slice(0, 6));
    setTyped("");
  };
  /** Saves what they typed. Runs once: the list empties as each one is kept. */
  async function keepMine() {
    for (const title of typed.trim() ? [...mine, typed.trim()] : mine) {
      await call("/api/board", { title });
      setMine((xs) => xs.filter((x) => x !== title));
    }
    setTyped("");
  }
  const build = () => run(async () => {
    add();
    await switchCity(city);
    const first = next?.match(/^\/activity\/([A-Za-z0-9_-]+)/)?.[1];
    const s = await call<Starter>("/api/quickstart", { interests, budget, first, ageRange: age });
    // Nothing to suggest (very unlikely): the normal board page has its own first steps.
    if (!s.board.length) return skip();
    setPicks(s.board);
    setSpares(s.spares);
    setSwapped("");
    setStep("board");
  });
  async function skip() {
    await keepMine();
    await call("/api/preferences", { interests, budget, ageRange: age, onboarded: true });
    window.location.href = next ?? "/board?welcome=1";
  }
  /** Tap a piece to trade it for another, from the same area when there is one. */
  function swap(i: Item) {
    const at = picks.findIndex((p) => p.activity.id === i.id);
    if (at < 0 || !spares.length) return;
    const k = Math.max(0, spares.findIndex((s) => s.activity.category === picks[at].activity.category));
    const incoming = spares[k];
    setSpares([...spares.filter((_, n) => n !== k), picks[at]]);
    setPicks(picks.map((p, n) => (n === at ? incoming : p)));
    setSwapped(`Swapped in: ${incoming.activity.title}`);
  }
  const keep = () => run(async () => {
    await keepMine();
    setSaved(await call<BoardItem[]>("/api/quickstart", { ids: picks.map((p) => p.activity.id), look }, "PUT"));
    const nights = quickNights();
    const day = (nights.find((n) => n.label === "Saturday") ?? nights[1]).date;
    const ready = plannable(picks, day);
    // Something to go out for, when there is one, rather than a recipe.
    setChosen((ready.find((p) => !p.activity.id.startsWith("gd_recipe-")) ?? ready[0]).activity.id);
    setDate(day);
    setStep("plan");
  });
  /** A day trip isn't offered for tonight, so changing the day can change what's chosen. */
  function pickDay(d: string) {
    setDate(d);
    const ready = plannable(picks, d);
    if (ready.length && !ready.some((p) => p.activity.id === chosen)) setChosen(ready[0].activity.id);
  }
  const plan = () => run(async () => {
    const item = saved.find((b) => b.activityId === chosen);
    if (!item) throw new Error("Pick something to do first.");
    if (!date) throw new Error("Pick a day first.");
    await call(`/api/board/${item.id}`, { state: "planning", planDate: date }, "PATCH");
    setStep("done");
  });

  const style = useMemo(() => ({ ...DEFAULT_STYLE, ...BOARD_LOOKS[look] }), [look]);
  const { vars, dark } = boardVars(style);
  const pieces = picks.map((p): Piece => ({ kind: "item", id: p.activity.id, item: asItem(p) }));
  const now = new Date();
  const year = String(now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear());
  const pick = picks.find((p) => p.activity.id === chosen);
  const at = STEPS.indexOf(step);

  return (
    <main className="qs">
      <div className="qs-top">
        <img src="/brand/lively-logo.png" alt="Lively" />
        {step !== "done" && (
          <div className="qs-dots" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((s, n) => <i key={s} className={n <= at ? "on" : ""} />)}
          </div>
        )}
      </div>

      {step === "pick" && (
        <>
          <h1 ref={head} tabIndex={-1}>Hi {firstName === "My" ? "there" : firstName}. What sounds fun?</h1>
          <p className="muted">Tap a few and we'll make you a board.</p>
          <div className="tiles qs-tiles">
            {CATEGORIES.map((c) => {
              const on = interests.includes(c);
              return (
                <button type="button" key={c} className={`tile-pick ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((x) => x !== c) : [...interests, c])}>
                  <img src={CATEGORY_PHOTOS[c]} alt="" />
                  <span>{CATEGORY_LABELS[c]}</span>
                  <i className="check"><Icon name="check" size={14} /></i>
                </button>
              );
            })}
          </div>
          <form className="qs-own" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <label htmlFor="qs-own">Something of your own?</label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input id="qs-own" value={typed} maxLength={80} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. Learn to surf, see Japan" />
              <button className="btn" disabled={!typed.trim() || mine.length >= 6}>Add</button>
            </div>
            {mine.length > 0 && <div className="pills">{mine.map((m) => <button type="button" key={m} className="pill on" aria-label={`Take off ${m}`} onClick={() => setMine(mine.filter((x) => x !== m))}>{m} <Icon name="x" size={12} /></button>)}</div>}
          </form>
          <div className="qs-row" role="group" aria-label="City">
            <b>City</b>
            {CITY_IDS.map((c) => <button type="button" key={c} className={`pill ${city === c ? "on" : ""}`} aria-pressed={city === c} onClick={() => setCity(c)}>{CITIES[c].name}</button>)}
          </div>
          <div className="qs-budget"><RangePick label="Budget" unit="$" own="My own" presets={BUDGET} value={budget} onChange={(v) => setBudget(v as Preferences["budget"])} /></div>
          {age !== undefined && (
            <>
              <div className="qs-row" role="group" aria-label="Age range, optional">
                <b>Age</b>
                {AGE_RANGES.map((r) => <button type="button" key={r.v} className={`pill ${age === r.v ? "on" : ""}`} aria-pressed={age === r.v} onClick={() => setAge(age === r.v ? null : r.v)}>{r.l}</button>)}
              </div>
              <p className="muted small" style={{ marginTop: 8 }}>Age is optional and only nudges a few ideas up. You always see everything.</p>
            </>
          )}
        </>
      )}

      {step === "board" && (
        <>
          <h1 ref={head} tabIndex={-1}>Here's your first board</h1>
          <p className="muted qs-live" aria-live="polite">{swapped || (mine.length ? "Tap to swap. Your own ideas go on it too." : "Tap anything to swap it for something else.")}</p>
          <div className="qs-looks" role="group" aria-label="Board look">
            {LOOKS.map((k) => <button type="button" key={k} className={`pill ${look === k ? "on" : ""}`} aria-pressed={look === k} onClick={() => setLook(k)}>{BOARD_LOOKS[k].label}</button>)}
          </div>
          <div className={`lboard shared-lboard qs-board theme-${style.theme} font-${style.font} ${dark ? "dark" : ""}`} style={vars as CSSProperties}>
            {style.layout === "scrapbook" ? <ScrapbookLayout pieces={pieces} photos={{}} onOpen={swap} onCard={none} badge={noBadge} />
              : <CollageLayout layout={isCollageLayout(style.layout) ? style.layout : "layered"} pieces={pieces} photos={{}} shapes={{}} overlap={1} onOpen={swap} onCard={none} badge={noBadge} title={title} tagline="Things to try" year={year} />}
          </div>
        </>
      )}

      {step === "plan" && (
        <>
          <h1 ref={head} tabIndex={-1}>Make your first plan</h1>
          <p className="muted">Your board is saved. Choose a day and one thing to try.</p>
          <div className="qs-row" role="group" aria-label="Day">
            <b>When</b>
            {quickNights().map((n) => <button type="button" key={n.label} className={`pill ${date === n.date ? "on" : ""}`} aria-pressed={date === n.date} onClick={() => pickDay(n.date)}>{n.label}</button>)}
            <input type="date" aria-label="Or pick a date" value={date} min={iso(new Date())} onChange={(e) => pickDay(e.target.value)} />
          </div>
          <div className="qs-list" role="group" aria-label="What to do first">
            {plannable(picks, date).map((p) => {
              const on = chosen === p.activity.id;
              return (
                <button type="button" key={p.activity.id} className={`qs-opt ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setChosen(p.activity.id)}>
                  <span className="qs-thumb"><Img media={p.activity.media} className="fill" /></span>
                  <span className="qs-opt-text"><b>{p.activity.title}</b><small>{[p.activity.costText, p.activity.timeText].filter(Boolean).join(" · ")}</small></span>
                  <span className="qs-tick">{on && <Icon name="check" size={14} />}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {step === "done" && pick && (
        <>
          <h1 ref={head} tabIndex={-1}>It's a plan</h1>
          <div className="qs-ticket">
            <Img media={pick.activity.media} large className="qs-ticket-photo" />
            <div className="planit-done">
              <span className="planit-day">{niceDay(date)}</span>
              <b>{pick.activity.title}</b>
              <span className="muted small">{[pick.activity.costText, pick.activity.address].filter(Boolean).join(" · ")}</span>
            </div>
          </div>
          <div className="stack">
            <button type="button" className="btn block" onClick={() => setInviting(true)}><Icon name="people" size={16} /> {shared ? "Invite more friends" : "Invite friends"}</button>
            <AddToCalendar className="btn block" entry={{ uid: `board-${pick.activity.id}`, title: pick.activity.title, date, place: pick.activity.address, path: `/activity/${pick.activity.id}` }} />
            <a className="btn block" href={`/activity/${pick.activity.id}`}>How to do it</a>
          </div>
          {inviting && <InviteSheet title={pick.activity.title} source={{ activityId: chosen, planDate: date }} askWhen={false} plan={shared ?? undefined} exclude={shared?.members.map((m) => m.username)} onPlan={setShared} onClose={() => setInviting(false)} />}
        </>
      )}

      <div className="qs-bar">
        {error && <p className="error" role="alert">{error}</p>}
        {step === "pick" && (
          <>
            <button type="button" className="btn primary" disabled={busy} onClick={build}>{busy ? "Making your board..." : interests.length ? "Make my board" : "Surprise me"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(skip)}>Skip</button>
          </>
        )}
        {step === "board" && (
          <>
            <button type="button" className="btn primary" disabled={busy} onClick={keep}>{busy ? "Saving..." : "Keep this board"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setStep("pick")}>Back</button>
          </>
        )}
        {step === "plan" && (
          <>
            <button type="button" className="btn primary" disabled={busy || !date} onClick={plan}>{busy ? "Saving..." : "Make it a plan"}</button>
            <button type="button" className="btn" disabled={busy} onClick={leave}>Not yet</button>
          </>
        )}
        {step === "done" && (
          <>
            <a className="btn primary" href="/board">See my board</a>
            {next && <a className="btn" href={next}>Back to where I was</a>}
          </>
        )}
      </div>
    </main>
  );
}

/** What can be a first plan: things you could do this week, or everything if none qualify. */
function plannable(picks: StarterPick[], date: string): StarterPick[] {
  const ready = picks.filter((p) => p.doable);
  const today = date === iso(new Date()) ? ready.filter((p) => p.tonight) : ready;
  return today.length ? today : ready.length ? ready : picks;
}
