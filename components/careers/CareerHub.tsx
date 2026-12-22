"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CAREERS, CREDENTIAL_KINDS, FIELDS, ROUTES, STYLES, matchCareers } from "@/lib/careers/data";
import type { FieldId, Route, Style } from "@/lib/careers/types";
import CareerCard from "./CareerCard";
import { usePlans } from "./usePlans";
import { progress } from "@/lib/careers/roadmap";
import { unsplash } from "@/lib/photos";
import { fieldPhoto } from "@/lib/careers/photos";
import { outHref, outRel } from "@/lib/affiliate";

type GuideLite = { id: string; kind: string; title: string; summary: string };

export default function CareerHub({ guides = [], nocCount = 515 }: { guides?: GuideLite[]; nocCount?: number }) {
  const [styles, setStyles] = useState<Style[]>([]);
  const [route, setRoute] = useState<Route | "any">("any");
  const [remote, setRemote] = useState(false);
  const [field, setField] = useState<FieldId | "all">("all");
  const { plans, ready } = usePlans();

  const matches = useMemo(() => (styles.length ? matchCareers({ styles, route, remote }) : []), [styles, route, remote]);
  const browse = field === "all" ? CAREERS : CAREERS.filter((c) => c.field === field);
  const active = Object.entries(plans).map(([id, p]) => ({ c: CAREERS.find((x) => x.id === id), p })).filter((x) => x.c);
  const toggleStyle = (s: Style) => setStyles((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <div className="careers">
      <section className="guide-hero" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.2),rgba(0,0,0,.72)),url(${unsplash("1522071820081-009f0129c71c", 1400, 0.4)})` }}>
        <div>
        <span className="guide-kicker">Careers · Ontario</span>
        <h1>Find work that actually fits you</h1>
        <p>{CAREERS.length} careers across {FIELDS.length} fields, with the real Ontario route in: the courses, licences, certifications and a first step you can take this week.</p>
        </div>
      </section>

      <Link href="/careers/all" className="cbig-link">
        <span><b>Every job in Canada, A to Z</b><br /><span className="muted small">All {nocCount} official occupations: search any job, see the training it takes, and find openings and people near you.</span></span>
        <span className="btn sm primary" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>Browse all</span>
      </Link>

      {ready && active.length > 0 && (
        <section>
          <h2 className="section-title">Your paths in progress</h2>
          <div className="cgrid">
            {active.map(({ c, p }) => (
              <CareerCard key={c!.id} c={c!} progress={progress(c!, p).pct} reason={`${progress(c!, p).done} of ${progress(c!, p).total} steps done`} />
            ))}
          </div>
        </section>
      )}

      <section className="panel cmatch">
        <h2>Quick match</h2>
        <p className="muted small">Pick what sounds like a good day. No wrong answers.</p>
        <div className="cchips">
          {STYLES.map((s) => (
            <button key={s.id} type="button" className={`chip ${styles.includes(s.id) ? "on" : ""}`} aria-pressed={styles.includes(s.id)} onClick={() => toggleStyle(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="muted small" style={{ margin: "14px 0 6px" }}>How long do you want to train?</p>
        <div className="cchips">
          <button type="button" className={`chip ${route === "any" ? "on" : ""}`} onClick={() => setRoute("any")}>Not sure</button>
          {ROUTES.map((r) => (
            <button key={r.id} type="button" className={`chip ${route === r.id ? "on" : ""}`} aria-pressed={route === r.id} onClick={() => setRoute(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <label className="cremote">
          <input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} /> I'd like the option to work from home
        </label>
        {styles.length > 0 && (
          <>
            <h3 style={{ marginTop: 18 }}>Your top matches</h3>
            {matches.length ? (
              <div className="cgrid">
                {matches.map((m) => (
                  <CareerCard key={m.career.id} c={m.career} reason={`Matches: ${m.shared.map((s) => STYLES.find((x) => x.id === s)!.label.toLowerCase()).join(", ") || "your training time"}`} />
                ))}
              </div>
            ) : (
              <p className="muted">No close matches. Try picking another style.</p>
            )}
          </>
        )}
      </section>

      <section>
        <h2 className="section-title">Browse by field</h2>
        <div className="cfields" role="tablist">
          <button type="button" role="tab" aria-selected={field === "all"} className={`cfield ${field === "all" ? "on" : ""}`} onClick={() => setField("all")} style={{ background: "var(--accent)" }}>
            <span>All fields</span>
          </button>
          {FIELDS.map((f) => {
            const ph = fieldPhoto(f.id);
            return (
              <button key={f.id} type="button" role="tab" aria-selected={field === f.id} className={`cfield ${field === f.id ? "on" : ""}`} onClick={() => setField(f.id)} style={{ background: f.gradient }}>
                {ph && <img src={ph} alt="" loading="lazy" />}
                <span>{f.name}</span>
              </button>
            );
          })}
        </div>
        {field !== "all" && <p className="muted">{FIELDS.find((f) => f.id === field)!.blurb}</p>}
        <div className="cgrid">
          {browse.map((c) => <CareerCard key={c.id} c={c} />)}
        </div>
      </section>

      <section>
        <h2 className="section-title">Four ways in</h2>
        <p className="muted" style={{ marginTop: -6 }}>Every career above uses one of these routes. Knowing which one fits your life matters as much as the job.</p>
        <div className="croutes">
          {ROUTES.map((r) => (
            <div key={r.id} className="croute">
              <div className="croute-head"><div><b>{r.label}</b><div className="muted small">{r.short}</div></div></div>
              <p className="small">{r.what}</p>
              <p className="small"><b>Good:</b> {r.pros}</p>
              <p className="small"><b>Watch for:</b> {r.watch}</p>
              <div className="clinks">{r.links.map((l) => <a key={l.url} href={outHref(l.url, { src: "career" })} target="_blank" rel={outRel(l.url)} className="link">{l.label} ↗︎</a>)}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="row between">
          <h2 className="section-title">Certifications, licences and tickets, explained</h2>
        </div>
        <div className="ckinds">
          {CREDENTIAL_KINDS.map((k) => (
            <Link key={k.id} href={`/careers/certifications#${k.id}`} className="ckind">
              
              <b>{k.name}</b>
              <span className="muted small">{k.what}</span>
            </Link>
          ))}
        </div>
        <Link href="/careers/certifications" className="btn dark" style={{ marginTop: 14 }}>See every certification by career</Link>
      </section>

      {guides.some((g) => g.kind === "business") && (
        <section>
          <h2 className="section-title">Side businesses you could start this month</h2>
          <p className="muted" style={{ marginTop: -6 }}>Earn on your own terms while you train, or test if you like running something. Each has a step-by-step start guide.</p>
          <div className="ckinds">
            {guides.filter((g) => g.kind === "business").map((g) => (
              <Link prefetch={false} key={g.id} href={`/activity/${g.id}`} className="ckind"><b>{g.title}</b><span className="muted small">{g.summary}</span></Link>
            ))}
          </div>
        </section>
      )}

      {guides.some((g) => g.kind === "skill") && (
        <section>
          <h2 className="section-title">Skill paths</h2>
          <div className="ckinds">
            {guides.filter((g) => g.kind === "skill").map((g) => (
              <Link prefetch={false} key={g.id} href={`/activity/${g.id}`} className="ckind"><b>{g.title}</b><span className="muted small">{g.summary}</span></Link>
            ))}
          </div>
        </section>
      )}

      <section className="notice" style={{ marginTop: 28 }}>
        Not sure where to start? Employment Ontario offers free one-on-one career and training help.{" "}
        <a className="link" href="https://www.ontario.ca/page/employment-ontario" target="_blank" rel="noopener noreferrer">Find a centre ↗︎</a>
        {" "}Wages and job outlooks change; each career links to the Government of Canada's Job Bank for current Ontario figures.
      </section>
    </div>
  );
}
