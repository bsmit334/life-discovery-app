"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Idea, OccasionIdeas } from "@/lib/occasionIdeas";
import { detailsQuery, MAX_LIKES, MOODS, WHO, type Details } from "@/lib/occasions";
import { readRange, sayRange } from "@/lib/ownRange";
import { dateLabel } from "../events/format";
import Icon from "../Icon";
import Img from "../Img";
import RangePick from "../RangePick";
import PlanSheet from "./PlanSheet";

const EACH = [{ v: "", l: "Any" }, { v: "0-25", l: "Up to $25" }, { v: "25-60", l: "$25 to $60" }, { v: "60-120", l: "$60 to $120" }];
const FIRST = 4;
const keyOf = (x: { kind: string; id: string }) => `${x.kind}:${x.id}`;

/** One occasion: details if they want to give any, then events, offers and places to pick from. The details live in the address, so a reload or a shared link keeps them. */
export default function OccasionPage({ occasion, details, ideas, today, city }: {
  occasion: { id: string; name: string; dated: boolean; tips: string[] }; details: Details; ideas: OccasionIdeas; today: string; city: string;
}) {
  const router = useRouter();
  const path = usePathname();
  const [waiting, go] = useTransition();
  const [d, setD] = useState(details);
  const [more, setMore] = useState(false);
  const [like, setLike] = useState("");
  const [near, setNear] = useState(details.near ?? "");
  const [size, setSize] = useState(details.size ? String(details.size) : "");
  const [picks, setPicks] = useState<Idea[]>([]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [planning, setPlanning] = useState(false);

  const set = (patch: Partial<Details>) => {
    const next = { ...d, ...patch };
    setD(next);
    const q = detailsQuery(next);
    go(() => router.replace(`${path}${q ? `?${q}` : ""}`, { scroll: false }));
  };
  const flip = <K extends "who" | "mood">(k: K, v: Details[K]) => set({ [k]: d[k] === v ? undefined : v } as Partial<Details>);
  const addLikes = () => {
    const typed = like.split(",").map((x) => x.replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40)).filter(Boolean);
    if (typed.length) set({ likes: [...new Set([...d.likes, ...typed])].slice(0, MAX_LIKES) });
    setLike("");
  };
  const pick = (x: Idea) => setPicks((p) => (p.some((y) => keyOf(y) === keyOf(x)) ? p.filter((y) => keyOf(y) !== keyOf(x)) : p.length >= 12 ? p : [...p, x]));

  const each = readRange(d.budget);
  const chips: [string, Partial<Details>][] = [
    ...(d.who ? [[WHO.find(([id]) => id === d.who)![1], { who: undefined }] as [string, Partial<Details>]] : []),
    ...(d.size ? [[`${d.size} people`, { size: undefined }] as [string, Partial<Details>]] : []),
    ...(each ? [[`${sayRange(each, "$")} each`, { budget: undefined }] as [string, Partial<Details>]] : []),
    ...(d.mood ? [[MOODS.find(([id]) => id === d.mood)![1], { mood: undefined }] as [string, Partial<Details>]] : []),
    ...(d.near ? [[`Near ${d.near}`, { near: undefined }] as [string, Partial<Details>]] : []),
    ...(d.kids ? [["Kids are coming", { kids: undefined }] as [string, Partial<Details>]] : []),
    ...(d.dry ? [["No bars", { dry: undefined }] as [string, Partial<Details>]] : []),
  ];
  const drop = (patch: Partial<Details>) => { if ("near" in patch) setNear(""); if ("size" in patch) setSize(""); set(patch); };

  const row = (x: Idea) => {
    const on = picks.some((p) => keyOf(p) === keyOf(x));
    return (
      <div className="oc-idea" key={keyOf(x)}>
        <Link prefetch={false} href={x.kind === "event" ? `/events/${x.id}` : `/activity/${x.id}`}>
          <span className="night-photo">{x.media && <Img media={x.media} />}</span>
          <span>
            <b>{x.title}</b>
            <span className="muted small oc-sub">{[x.day && dateLabel(x.day, x.endsOn), x.sub, x.price, x.near].filter(Boolean).join(" · ")}</span>
            {x.why && <span className="oc-why">{x.why}</span>}
          </span>
        </Link>
        <button type="button" className={`btn sm oc-add ${on ? "on" : ""}`} aria-pressed={on} aria-label={on ? `Take ${x.title} off` : `Add ${x.title}`} onClick={() => pick(x)}>{on ? <><Icon name="check" size={14} /> Added</> : "Add"}</button>
      </div>
    );
  };
  const list = (id: string, title: string, items: Idea[]) => items.length > 0 && (
    <section key={id}>
      <h2 className="section-title">{title}</h2>
      <div className="oc-list">{(open.has(id) ? items : items.slice(0, FIRST)).map(row)}</div>
      {items.length > FIRST && !open.has(id) && <button type="button" className="btn sm" style={{ marginTop: 12 }} onClick={() => setOpen(new Set([...open, id]))}>Show {items.length - FIRST} more</button>}
    </section>
  );
  const none = !ideas.events.length && !ideas.sections.length;

  return (
    <>
      <section className="oc-fit" aria-label="Details">
        <div className="oc-likes">
          {d.likes.map((l) => <button type="button" key={l} className="pill on" aria-label={`Remove ${l}`} onClick={() => set({ likes: d.likes.filter((x) => x !== l) })}>{l} <Icon name="x" size={12} /></button>)}
          {d.likes.length < MAX_LIKES && (
            <form onSubmit={(e) => { e.preventDefault(); addLikes(); }}>
              <input value={like} maxLength={120} onChange={(e) => setLike(e.target.value)} aria-label="What do they like?" placeholder={d.likes.length ? "Anything else they like?" : "What do they like? Sushi, bowling..."} />
              <button className="btn" disabled={!like.trim()}>Add</button>
            </form>
          )}
        </div>
        <div className="row">
          {!more && chips.map(([label, patch]) => <button type="button" key={label} className="pill" aria-label={`Remove ${label}`} onClick={() => drop(patch)}>{label} <Icon name="x" size={12} /></button>)}
          <button type="button" className="btn sm" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="filter" size={14} /> {more ? "Hide details" : "Add details"}</button>
          {!more && !chips.length && <span className="muted small">Optional: who, budget, where</span>}
        </div>
        {more && (
          <div className="oc-more">
            {!occasion.dated && (
              <div>
                <label className="oc-l" htmlFor="oc-date">What day?</label>
                <input id="oc-date" type="date" min={today} value={d.date ?? ""} onChange={(e) => set({ date: e.target.value || undefined })} />
              </div>
            )}
            <fieldset>
              <legend>Who&apos;s it for?</legend>
              <div className="oc-pills">
                {WHO.map(([id, label]) => <button type="button" key={id} className={`pill ${d.who === id ? "on" : ""}`} aria-pressed={d.who === id} onClick={() => flip("who", id)}>{label}</button>)}
                <button type="button" className={`pill ${d.kids ? "on" : ""}`} aria-pressed={!!d.kids} onClick={() => set({ kids: d.kids ? undefined : true })}>Kids are coming</button>
                <button type="button" className={`pill ${d.dry ? "on" : ""}`} aria-pressed={!!d.dry} onClick={() => set({ dry: d.dry ? undefined : true })}>No bars</button>
              </div>
            </fieldset>
            <fieldset>
              <legend>What kind of time?</legend>
              <div className="oc-pills">{MOODS.map(([id, label]) => <button type="button" key={id} className={`pill ${d.mood === id ? "on" : ""}`} aria-pressed={d.mood === id} onClick={() => flip("mood", id)}>{label}</button>)}</div>
            </fieldset>
            <RangePick label="Budget each" unit="$" own="My own" presets={EACH} value={d.budget ?? ""} onChange={(v) => set({ budget: v || undefined })} />
            <form className="oc-two" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
              <div><label className="oc-l" htmlFor="oc-size">How many people?</label><input id="oc-size" type="number" inputMode="numeric" min={1} max={200} value={size} onChange={(e) => setSize(e.target.value)} onBlur={() => { const n = Math.round(Number(size)); const v = n > 0 && n <= 200 ? n : undefined; if (v !== d.size) set({ size: v }); }} /></div>
              <div><label className="oc-l" htmlFor="oc-near">Near where?</label><input id="oc-near" value={near} maxLength={60} placeholder="Area or place" onChange={(e) => setNear(e.target.value)} onBlur={() => { const v = near.trim() || undefined; if (v !== d.near) set({ near: v }); }} /></div>
              <button className="sr-only" tabIndex={-1}>Update</button>
            </form>
            <button type="button" className="btn primary block" onClick={() => setMore(false)}>Show ideas</button>
          </div>
        )}
      </section>

      <div className={`oc-results ${waiting ? "wait" : ""}`} aria-busy={waiting}>
        {ideas.near === null && <p className="muted" role="status">We couldn&apos;t find &quot;{d.near}&quot; in {city}, so these are around downtown.</p>}
        {ideas.game && (
          <div className="oc-game">
            <span><b>{ideas.game.title}</b><br />Kickoff {ideas.game.time}{ideas.game.on && `, on ${ideas.game.on}`}</span>
            <Link href={`/watch/new?game=${ideas.game.id}`} className="btn primary">Host a watch party</Link>
          </div>
        )}
        {list("events", occasion.dated ? `What's on around ${occasion.name}` : ideas.date ? "What's on that day" : "On in the next week", ideas.events)}
        {occasion.dated && !ideas.events.length && <p className="muted" style={{ marginTop: 20 }}>Nothing is listed for it in {city} yet. Events are usually announced a few weeks before, so check back closer to the day.</p>}
        {ideas.offers.length > 0 && (
          <section>
            <h2 className="section-title">Offers and promotions</h2>
            <div className="oc-list">{ideas.offers.map((o) => <Link prefetch={false} key={o.id} href={o.href} className="oc-offer"><b>{o.title}</b><span className="muted small">{[o.where, o.detail, o.until && `Until ${dateLabel(o.until)}`].filter(Boolean).join(" · ")}</span></Link>)}</div>
          </section>
        )}
        {ideas.sections.map((s) => list(s.id, s.title, s.ideas))}
        {none && <p className="muted">Nothing fits all of that. Take a detail off to see more.</p>}
        {ideas.hours
          ? <p className="muted small" style={{ marginTop: 14 }}>Opening hours are from <a href={ideas.hours.url} target="_blank" rel="noreferrer" className="linkish">{ideas.hours.source}</a>. Call to confirm before you go.</p>
          : ideas.sections.length > 0 && <p className="muted small" style={{ marginTop: 14 }}>We don&apos;t have hours or prices for every place, so call or check their site before you go.</p>}
        {ideas.recipes.length > 0 && (
          <section>
            <h2 className="section-title">Having people over? Cook one of these</h2>
            <div className="shelf oc-cook">{ideas.recipes.map((r) => <Link prefetch={false} key={r.id} href={`/activity/${r.id}`} className="shelf-card"><img src={r.photo} alt="" loading="lazy" /><div className="pin-title">{r.title}</div></Link>)}</div>
          </section>
        )}
        <section>
          <h2 className="section-title">Good to know</h2>
          <ul className="oc-tips">{(d.size ?? 0) >= 8 && !occasion.tips.some((t) => t.startsWith("More than eight")) && <li><Icon name="check" size={16} /><span>For {d.size} people, call the restaurant. Big tables usually can&apos;t be booked online.</span></li>}{occasion.tips.map((t) => <li key={t}><Icon name="check" size={16} /><span>{t}</span></li>)}</ul>
        </section>
      </div>

      {!more && <div className="oc-tray">
        <span className="ellipsis">{picks.length ? `${picks.length} picked` : "Add a few you like"}</span>
        <button type="button" className="btn" onClick={() => setPlanning(true)}>{picks.length ? "Make the plan" : "Start a plan"}</button>
      </div>}
      {planning && <PlanSheet occasion={occasion} date={picks.find((p) => p.day && !p.endsOn)?.day ?? ideas.date} today={today} budget={d.budget} picks={picks} onDrop={pick} onClose={() => setPlanning(false)} />}
    </>
  );
}
