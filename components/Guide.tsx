"use client";
import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import { useRef, useState } from "react";
import { call } from "@/lib/client";
import { budgetRange, sayRange } from "@/lib/ownRange";
import RangePick from "./RangePick";
import { announceSaved } from "@/components/SaveSheet";
import SupportCard from "./SupportCard";
import { dateLabel } from "./events/format";
import type { GuideAnswers, GuideEvent, GuidePick, GuideResult, GuideWhen } from "@/lib/guide";
import { CATEGORIES, CATEGORY_LABELS, type Budget, type Category, type Social } from "@/lib/types";

type Opt<T extends string> = [T, string][];
const WHEN: Opt<GuideWhen> = [["tonight", "Tonight"], ["weekend", "This weekend"], ["week", "This week"], ["dates", "Pick dates"], ["any", "Just exploring"]];
const BUDGET: { v: Budget; l: string }[] = [{ v: "free", l: "Free" }, { v: "low", l: "Under $25" }, { v: "medium", l: "Up to ~$75" }, { v: "any", l: "Doesn't matter" }];
const sayBudget = (b: Budget) => BUDGET.find((o) => o.v === b)?.l ?? sayRange(budgetRange(b), "$");
const SOCIAL: Opt<Social> = [["solo", "On my own"], ["social", "With people"], ["either", "Either"]];
const ENERGY: Opt<GuideAnswers["energy"]> = [["low", "Chill"], ["medium", "In between"], ["high", "Get me moving"], ["any", "Any"]];

function Pills<T extends string>({ label, showLabel = false, opts, value, onPick }: { label: string; showLabel?: boolean; opts: Opt<T>; value?: T; onPick: (v: T) => void }) {
  return (
    <div className="range" role="group" aria-label={label}>
      {showLabel && <b className="range-label">{label}</b>}
      <div className="range-row">{opts.map(([v, l]) => <button key={v} type="button" className={`pill ${value === v ? "on" : ""}`} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}</div>
    </div>
  );
}

function Bubble({ from, children }: { from: "guide" | "you"; children: React.ReactNode }) {
  return <div className={`gd-bubble ${from}`}>{children}</div>;
}

export default function Guide({ signedIn, initialInterests, cityName = "London" }: { signedIn: boolean; initialInterests: Category[]; cityName?: string }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState<GuideAnswers>({ interests: initialInterests, curious: "", budget: "any", energy: "any", social: "either", when: "weekend" });
  const [res, setRes] = useState<GuideResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<Record<string, string>>({});

  const [odd, setOdd] = useState<GuidePick | null>(null);
  const [looking, setLooking] = useState(false);
  const seen = useRef<string[]>([]);
  const oddCard = useRef<HTMLDivElement>(null);

  const next = () => { setOdd(null); setErr(""); setStep((s) => s + 1); };
  /** One thing they'd never have searched for, straight away. Every tap brings a different one. */
  async function surpriseMe() {
    setLooking(true);
    setErr("");
    try {
      const { pick } = await call<{ pick: GuidePick | null }>("/api/guide", { ...a, surprise: true, seen: seen.current });
      if (!pick) throw new Error("Nothing fits those answers. Try a wider budget, or change who's coming.");
      seen.current = [...seen.current, pick.id].slice(-100);
      setOdd(pick);
      requestAnimationFrame(() => oddCard.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
    } catch (e) { setErr((e as Error).message); }
    setLooking(false);
  }
  async function run(final: GuideAnswers) {
    setBusy(true);
    setErr("");
    setOdd(null);
    try { setRes(await call<GuideResult>("/api/guide", final)); setStep(99); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const mark = (id: string, label: string) => setSaved((s) => ({ ...s, [id]: label }));
  async function savePick(p: GuidePick) {
    await call("/api/board", { activityId: p.id, state: "want_to_try" });
    mark(p.id, "Saved");
    announceSaved({ activityId: p.id });
  }
  async function saveEvent(e: GuideEvent) {
    await call(`/api/city-events/${e.id}/rsvp`, { state: "interested" });
    mark(e.id, "Added to My plans");
  }
  async function savePlan() {
    if (!res?.plan) return;
    for (const s of res.plan.steps) {
      if (s.item.kind === "event") await call(`/api/city-events/${s.item.id}/rsvp`, { state: "interested" });
      else {
        const item = await call<{ id: string }>("/api/board", { activityId: s.item.id, state: "planning" });
        if (res.plan.date) await call(`/api/board/${item.id}`, { planDate: res.plan.date }, "PATCH");
      }
    }
    mark("plan", "Saved. Find it on your Life Board and in What's on under My plans.");
  }
  async function saveAnswers() {
    await call("/api/preferences", { interests: a.interests, curiousAbout: a.curious, budget: a.budget, energy: a.energy, social: a.social });
    mark("prefs", "Saved to your preferences");
  }
  const toggle = (c: Category) => setA({ ...a, interests: a.interests.includes(c) ? a.interests.filter((x) => x !== c) : [...a.interests, c] });

  return (
    <div className="stack gd">
      <div>
        <h1 style={{ margin: 0 }}>Lively Guide</h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>A few quick questions, then three real things to try in {cityName} and a simple plan. Only listings that are actually in Lively.</p>
      </div>

      <Bubble from="guide">What's made you feel most alive lately, or what are you curious about? A word or two is plenty.</Bubble>
      {step === 0 ? (
        <form className="gd-answer" onSubmit={(e) => { e.preventDefault(); next(); }}>
          <input autoFocus value={a.curious} onChange={(e) => setA({ ...a, curious: e.target.value })} placeholder="e.g. live music, being outside" aria-label="What are you curious about" maxLength={300} />
          <div className="row"><button className="btn primary sm">Next</button><button type="button" className="btn sm" onClick={next}>Skip</button><button type="button" className="btn sm" disabled={looking} onClick={surpriseMe}>{looking ? "Looking..." : "Surprise me"}</button></div>
        </form>
      ) : a.curious ? <Bubble from="you">{a.curious}</Bubble> : null}

      {step >= 1 && <Bubble from="guide">What would you like more of? Pick any.</Bubble>}
      {step === 1 && (
        <div className="gd-answer">
          <div className="row">{CATEGORIES.map((c) => <button key={c} type="button" className={`chip ${a.interests.includes(c) ? "on" : ""}`} onClick={() => toggle(c)}>{CATEGORY_LABELS[c]}</button>)}</div>
          <div className="row"><button className="btn primary sm" onClick={next}>{a.interests.length ? "Next" : "Skip"}</button></div>
        </div>
      )}
      {step > 1 && a.interests.length > 0 && <Bubble from="you">{a.interests.map((c) => CATEGORY_LABELS[c]).join(", ")}</Bubble>}

      {step >= 2 && <Bubble from="guide">When are you free?</Bubble>}
      {step === 2 && (
        <div className="gd-answer">
          <Pills label="When" opts={WHEN} value={a.when} onPick={(when) => { setA({ ...a, when }); if (when !== "dates") next(); }} />
          {a.when === "dates" && (
            <form className="range-own" onSubmit={(e) => { e.preventDefault(); next(); }}>
              <label><span>From</span><input type="date" required value={a.from ?? ""} onChange={(e) => setA({ ...a, from: e.target.value })} /></label>
              <label><span>To</span><input type="date" min={a.from} value={a.to ?? ""} onChange={(e) => setA({ ...a, to: e.target.value })} /></label>
              <button className="btn primary sm">Next</button>
            </form>
          )}
        </div>
      )}
      {step > 2 && <Bubble from="you">{a.when === "dates" && a.from ? dateLabel(a.from, a.to || undefined) : WHEN.find(([v]) => v === a.when)?.[1]}</Bubble>}

      {step >= 3 && <Bubble from="guide">Last one. What suits you?</Bubble>}
      {step === 3 && (
        <div className="gd-answer">
          <RangePick label="Budget" unit="$" own="My own budget" presets={BUDGET} value={a.budget} onChange={(budget) => setA({ ...a, budget: budget as Budget })} />
          <Pills label="Who's coming" showLabel opts={SOCIAL} value={a.social} onPick={(social) => setA({ ...a, social })} />
          <Pills label="Energy" showLabel opts={ENERGY} value={a.energy} onPick={(energy) => setA({ ...a, energy })} />
          <div className="gd-go">
            <button className="btn primary" disabled={busy} onClick={() => run(a)}>{busy ? "Finding things..." : "Show me"}</button>
            <button type="button" className="btn" disabled={looking} onClick={surpriseMe}>{looking ? "Looking..." : "Surprise me"}</button>
          </div>
        </div>
      )}
      {step > 3 && <Bubble from="you">{[a.budget === "any" ? "Any budget" : sayBudget(a.budget), a.social === "either" ? "Alone or with people" : SOCIAL.find(([v]) => v === a.social)?.[1], a.energy === "any" ? "Any energy" : ENERGY.find(([v]) => v === a.energy)?.[1]].join(" · ")}</Bubble>}

      {res && step === 99 && (
        <>
          {res.support && <SupportCard />}
          <Bubble from="guide">{res.picks.length ? "Here are three things that fit, including one you might not have thought of." : "I couldn't find a close match. Try fewer filters, or add your own idea to your Life Board."}</Bubble>
          <div className="gd-picks">
            {res.picks.map((p) => (
              <div key={p.id} className="gd-card">
                <Link prefetch={false} href={`/activity/${p.id}`} className="gd-card-link">
                  {p.photo && <img src={smallPhoto(p.photo, 480)} alt="" loading="lazy" />}
                  <div>
                    {p.fresh && <span className="chip mini">Something new</span>}
                    <b>{p.title}</b>
                    <span className="muted small">{[p.costText, p.timeText].filter(Boolean).join(" · ")}</span>
                    {p.why.length > 0 && <span className="small">{p.why.join(" · ")}</span>}
                  </div>
                </Link>
                {saved[p.id] ? <span className="small muted">{saved[p.id]}</span> : <button className="btn sm" onClick={() => savePick(p).catch((e) => setErr(e.message))}>Want to try</button>}
              </div>
            ))}
          </div>

          {res.plan && (
            <>
              <Bubble from="guide">A simple plan for {res.plan.title.toLowerCase()}{res.plan.date ? ` (${dateLabel(res.plan.date)})` : ""}:</Bubble>
              <ol className="gd-plan">
                {res.plan.steps.map((s) => (
                  <li key={s.item.id}>
                    <span className="muted small">{s.label}</span>
                    <Link href={s.item.kind === "event" ? `/events/${s.item.id}` : `/activity/${s.item.id}`}><b>{s.item.title}</b></Link>
                    <span className="muted small">
                      {s.item.kind === "event"
                        ? [dateLabel(s.item.startsOn, s.item.endsOn), s.item.timeText, s.item.venue, s.item.priceText].filter(Boolean).join(" · ")
                        : [s.item.address, s.item.costText].filter(Boolean).join(" · ")}
                      {s.note ? ` · ${s.note}` : ""}
                    </span>
                  </li>
                ))}
              </ol>
              {saved.plan ? <p className="small muted">{saved.plan}</p> : <button className="btn primary sm" onClick={() => savePlan().catch((e) => setErr(e.message))}>{signedIn ? "Save this plan" : "Sign up to save this plan"}</button>}
            </>
          )}

          {res.events.length > 0 && (
            <>
              <Bubble from="guide">{res.window ? "Also on in that window:" : `Coming up in ${cityName}:`}</Bubble>
              <ul className="ev-list">
                {res.events.map((e) => (
                  <li key={e.id} className="row between" style={{ flexWrap: "nowrap" }}>
                    <Link prefetch={false} href={`/events/${e.id}`} className="ev-row" style={{ flex: 1, minWidth: 0 }}>
                      <div className="ev-main">
                        <b className="ellipsis">{e.title}</b>
                        <span className="muted small ellipsis">{[dateLabel(e.startsOn, e.endsOn), e.timeText, e.venue, e.priceText].filter(Boolean).join(" · ")}</span>
                        <span className="small">{e.why}</span>
                      </div>
                    </Link>
                    {saved[e.id] ? <span className="small muted">{saved[e.id]}</span> : <button className="btn sm" onClick={() => saveEvent(e).catch((x) => setErr(x.message))}>Maybe</button>}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="muted small">Prices, dates and times come from each listing. Check the venue's own site before you go.</p>
          <div className="row">
            <button className="btn sm" onClick={() => { setRes(null); setOdd(null); setErr(""); setStep(0); setSaved({}); }}>Start over</button>
            <button type="button" className="btn sm" disabled={looking} onClick={surpriseMe}>{looking ? "Looking..." : "Surprise me"}</button>
            {signedIn && (saved.prefs ? <span className="small muted">{saved.prefs}</span> : <button className="btn sm" onClick={() => saveAnswers().catch((e) => setErr(e.message))}>Use these answers for my feed</button>)}
          </div>
        </>
      )}

      {err && <p className="error" role="alert">{err}</p>}
      {odd && (
        <div className="gd-odd" ref={oddCard} aria-live="polite">
          <Link prefetch={false} href={`/activity/${odd.id}`} className="gd-odd-link">
            {odd.photo && <img key={odd.id} src={smallPhoto(odd.photo, 800)} alt="" />}
            <span className="muted small">{odd.why.join(" · ")}</span>
            <b>{odd.title}</b>
            <span className="muted small">{[odd.costText, odd.timeText].filter(Boolean).join(" · ")}</span>
          </Link>
          <div className="gd-go">
            {saved[odd.id] ? <span className="btn" role="status">{saved[odd.id]}</span> : <button type="button" className="btn primary" onClick={() => savePick(odd).catch((e) => setErr(e.message))}>Want to try</button>}
            <button type="button" className="btn" disabled={looking} onClick={surpriseMe}>{looking ? "Looking..." : "Another one"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
