"use client";
// The first two minutes: your own photos make the board, then what you're into, a few ideas if you
// want them, and a plan. Every step can be skipped.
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
import { sendPhoto } from "./board/Album";
import AddToCalendar from "./calendar/AddToCalendar";
import { iso, niceDay, quickNights } from "./board/PlanIt";
import { boardVars } from "./board/vars";
import type { Item } from "./board/media";
import { sortPhotos, type AlbumPhoto } from "@/lib/albums";

const BUDGET: { v: Preferences["budget"]; l: string }[] = [{ v: "any", l: "Any" }, { v: "free", l: "Free" }, { v: "low", l: "Under $25" }, { v: "medium", l: "Under $75" }];
// These all look full with a handful of photos.
const LOOKS: BoardLookId[] = ["scrapbook", "cutpaste", "bold", "ripped"];
type Step = "photos" | "pick" | "ideas" | "plan" | "done";
/** Ideas shown at once. "Show me others" brings the next few. */
const SHOWN = 5;
const none = () => {};
const noBadge = () => null;

const asOwn = (p: AlbumPhoto): Item => ({
  id: p.id, userId: "", title: p.caption, state: "curious", theme: "", notes: "", links: [], isPrivate: true, createdAt: p.createdAt, updatedAt: p.createdAt, activity: null, own: p,
});

export default function QuickStart({ name, initial, city: initialCity, next, photosOn, photos: before }: {
  name: string;
  initial: Pick<Preferences, "interests" | "budget" | "ageRange">;
  city: CityId;
  /** Where they were headed when they signed up, if anywhere. */
  next: string | null;
  photosOn: boolean;
  /** Already added, if they left halfway and came back. */
  photos: AlbumPhoto[];
}) {
  const STEPS: Step[] = photosOn ? ["photos", "pick", "ideas", "plan"] : ["pick", "ideas", "plan"];
  const [step, setStep] = useState<Step>(STEPS[0]);
  const [photos, setPhotos] = useState(before);
  const [adding, setAdding] = useState<{ n: number; of: number } | null>(null);
  const [failed, setFailed] = useState<{ files: File[]; why: string } | null>(null);
  const [said, setSaid] = useState("");
  const [interests, setInterests] = useState(initial.interests);
  // Things they typed in themselves. They go on the board next to our picks.
  const [mine, setMine] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [budget, setBudget] = useState(initial.budget);
  const [age, setAge] = useState(initial.ageRange);
  const [city, setCity] = useState(initialCity);
  const [ideas, setIdeas] = useState<StarterPick[]>([]);
  const [from, setFrom] = useState(0);
  // Nothing goes on the board unless they tap it.
  const [wanted, setWanted] = useState<string[]>([]);
  const [look, setLook] = useState<BoardLookId>("scrapbook");
  const [saved, setSaved] = useState<BoardItem[]>([]);
  const [chosen, setChosen] = useState("");
  const [date, setDate] = useState("");
  const [inviting, setInviting] = useState(false);
  const [shared, setShared] = useState<GroupPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const head = useRef<HTMLHeadingElement>(null);

  // Each step starts at the top, with its heading read out.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (step !== STEPS[0]) head.current?.focus({ preventScroll: true });
  }, [step]);

  const picks = ideas.filter((p) => wanted.includes(p.activity.id));
  const shown = ideas.slice(from, from + SHOWN);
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
  /** One at a time: phones run out of memory opening several big photos at once. */
  async function addFiles(files: File[]) {
    if (!files.length || adding) return;
    setFailed(null);
    setSaid("");
    const bad: File[] = [];
    let why = "";
    for (const [n, f] of files.entries()) {
      setAdding({ n: n + 1, of: files.length });
      try {
        const p = await sendPhoto<AlbumPhoto>(f, "/api/board/photos", { section: "" });
        setPhotos((xs) => sortPhotos([p, ...xs]));
      } catch (e) { bad.push(f); why = (e as Error).message; }
    }
    setAdding(null);
    if (bad.length) setFailed({ files: bad, why });
  }
  const takeOff = (i: Item) => run(async () => {
    await call(`/api/board/photos/${i.id}`, undefined, "DELETE");
    setPhotos((xs) => xs.filter((p) => p.id !== i.id));
    setSaid("Taken off. It's still on your phone.");
  });
  const showIdeas = () => run(async () => {
    add();
    await switchCity(city);
    const first = next?.match(/^\/activity\/([A-Za-z0-9_-]+)/)?.[1];
    const s = await call<Starter>("/api/quickstart", { interests, budget, first, ageRange: age });
    const all = [...s.board, ...s.spares];
    // Nothing to suggest (very unlikely): the board is ready as it is.
    if (!all.length) return finish();
    setIdeas(all);
    setFrom(0);
    // They signed up from this one, so they already want it.
    setWanted(first && all.some((p) => p.activity.id === first) ? [first] : []);
    setStep("ideas");
  });
  /** Saves everything chosen so far. Safe to run twice. */
  async function save(ids: string[]): Promise<BoardItem[] | null> {
    const own = mine.length > 0 || !!typed.trim();
    // Skipping the interests step still keeps any they'd tapped.
    if (step === "pick") await call("/api/preferences", { interests, budget, ageRange: age });
    await keepMine();
    if (ids.length || photos.length || own) return call<BoardItem[]>("/api/quickstart", { ids, look }, "PUT");
    await call("/api/preferences", { onboarded: true });
    return null;
  }
  /** Done here: straight to the board, or to wherever they were headed. */
  async function finish() {
    const made = await save([]);
    window.location.href = next ?? (made ? "/board" : "/board?welcome=1");
  }
  const keep = () => run(async () => {
    const items = await save(wanted);
    const nights = quickNights();
    const day = (nights.find((n) => n.label === "Saturday") ?? nights[1]).date;
    const ready = plannable(picks, day);
    if (!items || !ready.length) return leave();
    setSaved(items);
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
  const pieces = photos.map((p): Piece => ({ kind: "item", id: p.id, item: asOwn(p) }));
  const now = new Date();
  const year = String(now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear());
  const pick = picks.find((p) => p.activity.id === chosen);
  const at = STEPS.indexOf(step);

  return (
    <main className="qs">
      <div className="qs-top">
        <img src="/brand/lively-logo.png" alt="Lively" />
        {at > 0 && step !== "plan" && <button type="button" className="icon-btn qs-back" aria-label="Back" disabled={busy} onClick={() => setStep(STEPS[at - 1])}><Icon name="back" size={18} /></button>}
        {step !== "done" && (
          <div className="qs-dots" role="img" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
            {STEPS.map((s, n) => <i key={s} className={n <= at ? "on" : ""} />)}
          </div>
        )}
      </div>

      {step === "photos" && (
        <>
          <h1 ref={head} tabIndex={-1}>{photos.length ? "Here's your board" : `Hi ${firstName === "My" ? "there" : firstName}. Make your first board`}</h1>
          <p className="muted qs-live" aria-live="polite">{adding ? `Adding ${adding.n} of ${adding.of}...` : said || (photos.length ? "Pick a look. Tap a photo to take it off." : "Start with photos you love.")}</p>
          {photos.length === 0 ? (
            <>
              <label className={`al-drop qs-drop ${adding ? "busy" : ""}`}>
                <input type="file" accept="image/*" multiple disabled={!!adding} aria-label="Choose photos" onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
                <Icon name="image" size={34} />
                <b>{adding ? "Making your board..." : "Choose your photos"}</b>
                <span>{adding ? "Keep this open until it's done." : "Your friends, a trip, your pet, your goals. Three or more looks best."}</span>
              </label>
              <p className="muted small qs-lock"><Icon name="lock" size={12} /> Only you can see these unless you share them.</p>
            </>
          ) : (
            <>
              <div className="qs-looks" role="group" aria-label="Board look">
                {LOOKS.map((k) => <button type="button" key={k} className={`pill ${look === k ? "on" : ""}`} aria-pressed={look === k} onClick={() => setLook(k)}>{BOARD_LOOKS[k].label}</button>)}
              </div>
              <div className={`lboard shared-lboard qs-board theme-${style.theme} font-${style.font} ${dark ? "dark" : ""}`} style={vars as CSSProperties}>
                {style.layout === "scrapbook" ? <ScrapbookLayout pieces={pieces} photos={{}} onOpen={takeOff} onCard={none} badge={noBadge} />
                  : <CollageLayout layout={isCollageLayout(style.layout) ? style.layout : "layered"} pieces={pieces} photos={{}} shapes={{}} overlap={1} onOpen={takeOff} onCard={none} badge={noBadge} title={title} tagline="Everything I love" year={year} />}
              </div>
              <p className="muted small qs-lock"><Icon name="lock" size={12} /> Only you can see these unless you share them.</p>
            </>
          )}
          {failed && (
            <div role="alert" className="al-failed">
              <p>{failed.files.length === 1 ? "1 photo wasn't added." : `${failed.files.length} photos weren't added.`} {failed.why}</p>
              <button type="button" className="btn sm" onClick={() => void addFiles(failed.files)}>Try again</button>
            </div>
          )}
        </>
      )}

      {step === "pick" && (
        <>
          <h1 ref={head} tabIndex={-1}>What are you into?</h1>
          <p className="muted">Tap a few so Lively shows you things you'll like.</p>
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

      {step === "ideas" && (
        <>
          <h1 ref={head} tabIndex={-1}>Want to add any of these?</h1>
          <p className="muted">Tap what you'd like to try. Nothing goes on your board unless you pick it.</p>
          <div className="qs-list" role="group" aria-label="Ideas to add">
            {shown.map((p) => {
              const on = wanted.includes(p.activity.id);
              return <IdeaRow key={p.activity.id} p={p} on={on} onTap={() => setWanted(on ? wanted.filter((x) => x !== p.activity.id) : [...wanted, p.activity.id])} />;
            })}
          </div>
          {ideas.length > SHOWN && <button type="button" className="btn block" style={{ marginTop: 12 }} onClick={() => setFrom(from + SHOWN >= ideas.length ? 0 : from + SHOWN)}>Show me others</button>}
        </>
      )}

      {step === "plan" && (
        <>
          <h1 ref={head} tabIndex={-1}>Make your first plan</h1>
          <p className="muted">Your board is saved. Choose a day and one thing to try, or skip this.</p>
          <div className="qs-row" role="group" aria-label="Day">
            <b>When</b>
            {quickNights().map((n) => <button type="button" key={n.label} className={`pill ${date === n.date ? "on" : ""}`} aria-pressed={date === n.date} onClick={() => pickDay(n.date)}>{n.label}</button>)}
            <input type="date" aria-label="Or pick a date" value={date} min={iso(new Date())} onChange={(e) => pickDay(e.target.value)} />
          </div>
          <div className="qs-list" role="group" aria-label="What to do first">
            {plannable(picks, date).map((p) => <IdeaRow key={p.activity.id} p={p} on={chosen === p.activity.id} onTap={() => setChosen(p.activity.id)} />)}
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
        {step === "photos" && (photos.length > 0 ? (
          <>
            <button type="button" className="btn primary" disabled={busy || !!adding} onClick={() => setStep("pick")}>Keep this board</button>
            <label className={`btn ${adding ? "off" : ""}`}>
              {adding ? `${adding.n} of ${adding.of}` : "Add more"}
              <input type="file" className="qs-file" accept="image/*" multiple disabled={!!adding} onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
          </>
        ) : <button type="button" className="btn qs-skip" disabled={!!adding} onClick={() => setStep("pick")}>Skip for now</button>)}
        {step === "pick" && (
          <>
            <button type="button" className="btn primary" disabled={busy} onClick={showIdeas}>{busy ? "One moment..." : "Next"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => run(finish)}>Skip</button>
          </>
        )}
        {step === "ideas" && (
          <>
            {wanted.length > 0 && <button type="button" className="btn primary" disabled={busy} onClick={keep}>{busy ? "Saving..." : `Add ${wanted.length} to my board`}</button>}
            <button type="button" className={`btn ${wanted.length ? "" : "qs-skip"}`} disabled={busy} onClick={() => run(finish)}>{wanted.length ? "Skip" : "Skip, show me my board"}</button>
          </>
        )}
        {step === "plan" && (
          <>
            <button type="button" className="btn primary" disabled={busy || !date} onClick={plan}>{busy ? "Saving..." : "Make it a plan"}</button>
            <button type="button" className="btn" disabled={busy} onClick={leave}>Skip</button>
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

function IdeaRow({ p, on, onTap }: { p: StarterPick; on: boolean; onTap: () => void }) {
  return (
    <button type="button" className={`qs-opt ${on ? "on" : ""}`} aria-pressed={on} onClick={onTap}>
      <span className="qs-thumb"><Img media={p.activity.media} className="fill" /></span>
      <span className="qs-opt-text"><b>{p.activity.title}</b><small>{[p.activity.costText, p.activity.timeText].filter(Boolean).join(" · ")}</small></span>
      <span className="qs-tick">{on && <Icon name="check" size={14} />}</span>
    </button>
  );
}

/** What can be a first plan on that day. None: the plan step is left out. */
function plannable(picks: StarterPick[], date: string): StarterPick[] {
  const ready = picks.filter((p) => p.doable);
  const today = date === iso(new Date()) ? ready.filter((p) => p.tonight) : ready;
  return today.length ? today : ready;
}
