"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { CAREERS } from "@/lib/careers/data";
import { daysUntil, progress } from "@/lib/careers/roadmap";
import { usePlans } from "./careers/usePlans";
import { hustleByPlanId, hustleProgress } from "@/lib/hustles";

// Life Board "design your life" area: a vision for each part of life, short and long-term goals,
// inspirations, and career roadmaps. Private to the user, saved to their account.

type Kind = "vision" | "short" | "long" | "inspiration";
export interface Goal {
  id: string;
  kind: Kind;
  area: string;
  title: string;
  detail: string;
  url: string | null;
  targetDate: string | null;
  done: boolean;
  createdAt: string;
}
type Area = { id: string; label: string };
type Tab = "vision" | "goals" | "inspiration" | "careers" | "hustles" | "training";

const PROMPTS: Record<string, string> = {
  career: "What work do you want to be doing, and what does a good workday feel like?",
  money: "How much freedom do you want money to give you?",
  health: "How do you want to feel in your body day to day?",
  relationships: "Who's around you, and how do you spend time together?",
  home: "Where do you live and what does it look like?",
  learning: "What do you want to be really good at?",
  adventure: "Where have you been, and where are you going next?",
  fun: "What fills your weekends and evenings?",
  community: "How do you want to show up for other people?",
};

function due(d: string | null) {
  if (!d) return null;
  const n = daysUntil(d);
  const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return n < 0 ? `${label} (passed)` : n === 0 ? "Today" : n <= 60 ? `${label} · ${n} days` : label;
}

function GoalList({ goals, areas, onToggle, onDelete }: { goals: Goal[]; areas: Area[]; onToggle: (g: Goal) => void; onDelete: (g: Goal) => void }) {
  if (!goals.length) return <p className="muted small">Nothing yet.</p>;
  const sorted = [...goals].sort((a, b) => Number(a.done) - Number(b.done) || (a.targetDate ?? "9").localeCompare(b.targetDate ?? "9"));
  return (
    <ul className="goal-list">
      {sorted.map((g) => (
        <li key={g.id} className={g.done ? "done" : ""}>
          <button type="button" className="cstep-check" aria-pressed={g.done} aria-label={g.done ? `Mark "${g.title}" not done` : `Mark "${g.title}" done`} onClick={() => onToggle(g)}>{g.done ? "✓" : ""}</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{g.title}</b>
            <div className="muted small">
              {[areas.find((a) => a.id === g.area)?.label, due(g.targetDate)].filter(Boolean).join(" · ")}
            </div>
          </div>
          <button type="button" className="goal-x" aria-label={`Delete "${g.title}"`} onClick={() => onDelete(g)}>Remove</button>
        </li>
      ))}
    </ul>
  );
}

export default function LifeDesign({ initial, available, areas }: { initial: Goal[]; available: boolean; areas: Area[] }) {
  const [goals, setGoals] = useState(initial);
  const [tab, setTab] = useState<Tab>(!available ? "careers" : initial.some((g) => g.kind === "short" || g.kind === "long") ? "goals" : "vision");
  const [form, setForm] = useState({ title: "", area: "", targetDate: "", kind: "short" as Kind, detail: "", url: "" });
  const [error, setError] = useState("");
  const { plans, ready } = usePlans();
  const roadmaps = Object.entries(plans).map(([id, p]) => ({ c: CAREERS.find((x) => x.id === id), p })).filter((x) => x.c);
  const hustles = Object.entries(plans).map(([id, p]) => ({ h: hustleByPlanId(id), p })).filter((x) => x.h);
  // The training programs are a big file, so they load only for someone who has started one.
  const [prog, setProg] = useState<typeof import("@/lib/programs") | null>(null);
  const trainingIds = Object.keys(plans).filter((id) => id.startsWith("program-"));
  const ownTraining = Object.entries(plans).flatMap(([id, p]) => (p.own ? [{ id, ...p.own }] : []));
  const hasTraining = trainingIds.length > 0;
  useEffect(() => { if (hasTraining) import("@/lib/programs").then(setProg).catch(() => {}); }, [hasTraining]);

  async function run<T>(fn: () => Promise<T>) {
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function add(kind: Kind, extra: Partial<Goal> = {}) {
    const g = await run(() => call<Goal>("/api/goals", { kind, title: form.title, area: form.area, targetDate: form.targetDate || null, detail: form.detail, url: form.url, ...extra }));
    if (g) {
      setGoals((xs) => [...xs, g]);
      setForm((f) => ({ ...f, title: "", targetDate: "", detail: "", url: "" }));
    }
  }
  async function patch(g: Goal, p: Partial<Goal>) {
    setGoals((xs) => xs.map((x) => (x.id === g.id ? { ...x, ...p } : x)));
    await run(() => call(`/api/goals/${g.id}`, p, "PATCH"));
  }
  async function remove(g: Goal) {
    setGoals((xs) => xs.filter((x) => x.id !== g.id));
    await run(() => call(`/api/goals/${g.id}`, undefined, "DELETE"));
  }
  async function saveVision(area: string, text: string) {
    const cur = goals.find((g) => g.kind === "vision" && g.area === area);
    const t = text.trim();
    if (cur && !t) return remove(cur);
    if (cur && cur.title !== t) return patch(cur, { title: t });
    if (!cur && t) {
      const g = await run(() => call<Goal>("/api/goals", { kind: "vision", area, title: t }));
      if (g) setGoals((xs) => [...xs, g]);
    }
  }

  const vision = (area: string) => goals.find((g) => g.kind === "vision" && g.area === area)?.title ?? "";
  const short = goals.filter((g) => g.kind === "short");
  const long = goals.filter((g) => g.kind === "long");
  const inspo = goals.filter((g) => g.kind === "inspiration");
  const tabs: { id: Tab; label: string; n?: number }[] = [
    { id: "vision", label: "My vision" },
    { id: "goals", label: "Goals", n: short.length + long.length },
    { id: "inspiration", label: "Inspiration", n: inspo.length },
    { id: "careers", label: "Career roadmaps", n: roadmaps.length },
    { id: "hustles", label: "Side hustles", n: hustles.length },
    { id: "training", label: "Training", n: trainingIds.length + ownTraining.length },
  ];

  return (
    <section className="life-design" id="roadmaps" aria-label="Design your life">
      <div className="life-design-head">
        <div>
          <h2>Design your life</h2>
          <p className="muted small" style={{ margin: 0 }}>What you want your life to look like, the goals that get you there, and what inspires you. Only you can see this.</p>
        </div>
      </div>
      <div className="pills" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`pill ${tab === t.id ? "on" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}{t.n ? <span style={{ opacity: 0.6 }}> {t.n}</span> : null}
          </button>
        ))}
      </div>

      {!available && tab !== "careers" && (
        <p className="ld-note small">Vision and goals are almost ready: they switch on with the next site update. Career roadmaps already work.</p>
      )}
      {error && <p className="small" style={{ color: "var(--bad)" }}>{error}</p>}

      {available && tab === "vision" && (
        <>
          <div className="field">
            <label htmlFor="ld-life">My life in one sentence</label>
            <textarea id="ld-life" style={{ minHeight: 60 }} defaultValue={vision("")} placeholder="In five years I want to…" onBlur={(e) => saveVision("", e.target.value)} />
          </div>
          <div className="ld-areas">
            {areas.map((a) => (
              <div key={a.id} className="ld-area">
                <label htmlFor={`ld-${a.id}`}>{a.label}</label>
                <textarea id={`ld-${a.id}`} defaultValue={vision(a.id)} placeholder={PROMPTS[a.id]} onBlur={(e) => saveVision(a.id, e.target.value)} />
                <span className="muted small">{goals.filter((g) => g.area === a.id && g.kind !== "vision").length || "No"} goals here</span>
              </div>
            ))}
          </div>
          <p className="muted small">Saves when you click away. Then turn each one into goals in the Goals tab.</p>
        </>
      )}

      {available && tab === "goals" && (
        <>
          <form className="ld-form" onSubmit={(e) => { e.preventDefault(); add(form.kind); }}>
            <input aria-label="Goal" placeholder="A goal, e.g. Run a 5K or Get my first co-op job" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
            <select aria-label="Short or long term" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Kind })}>
              <option value="short">Short-term (this year)</option>
              <option value="long">Long-term (1 to 10 years)</option>
            </select>
            <select aria-label="Part of life" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
              <option value="">Part of life (optional)</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <input aria-label="Target date" type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
            <button className="btn primary" disabled={!form.title.trim()}>Add goal</button>
          </form>
          <div className="ld-cols">
            <div>
              <h3>Short-term</h3>
              <GoalList goals={short} areas={areas} onToggle={(g) => patch(g, { done: !g.done })} onDelete={remove} />
            </div>
            <div>
              <h3>Long-term</h3>
              <GoalList goals={long} areas={areas} onToggle={(g) => patch(g, { done: !g.done })} onDelete={remove} />
            </div>
          </div>
        </>
      )}

      {available && tab === "inspiration" && (
        <>
          <form className="ld-form" onSubmit={(e) => { e.preventDefault(); add("inspiration"); }}>
            <input aria-label="Inspiration" placeholder="A quote, a person, a place or a life you admire" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
            <input aria-label="Why it inspires you" placeholder="Why it inspires you (optional)" value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
            <input aria-label="Link" placeholder="Link (optional) https://…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <button className="btn primary" disabled={!form.title.trim()}>Add</button>
          </form>
          {inspo.length === 0 ? (
            <p className="muted small">Add people whose path you'd love to follow, quotes that push you, or places you want to end up.</p>
          ) : (
            <div className="ld-inspo">
              {inspo.map((g) => (
                <figure key={g.id} className="ld-quote">
                  <blockquote>{g.title}</blockquote>
                  {g.detail && <figcaption className="small">{g.detail}</figcaption>}
                  <div className="row between">
                    {g.url ? <a className="link small" href={g.url} target="_blank" rel="noopener noreferrer nofollow">Open link ↗︎</a> : <span />}
                    <button type="button" className="goal-x" onClick={() => remove(g)} aria-label={`Delete "${g.title}"`}>Remove</button>
                  </div>
                </figure>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "careers" && (
        !ready ? <p className="muted small">Loading…</p> : roadmaps.length === 0 ? (
          <div className="ld-empty">
            <p className="small">No career roadmaps yet. Open any career, pick the type you want and press <b>Build my plan</b>.</p>
            <Link href="/careers" className="btn primary">Explore careers</Link>
          </div>
        ) : (
          <div className="ld-roadmaps">
            {roadmaps.map(({ c, p }) => {
              const pr = progress(c!, p);
              const type = c!.specialties?.find((s) => s.id === p.specialtyId);
              return (
                <Link key={c!.id} href={`/careers/${c!.id}#roadmap`} className="ld-roadmap">
                  <span className="muted small">{type ? type.name : "Career roadmap"}</span>
                  <b>{c!.title}</b>
                  <span className="cprog big"><span style={{ width: `${pr.pct}%` }} /></span>
                  <span className="small">{pr.done} of {pr.total} steps{p.targetDate ? ` · aiming for ${due(p.targetDate)}` : ""}</span>
                  {pr.next && <span className="small muted">Next: {pr.next.title}</span>}
                </Link>
              );
            })}
          </div>
        )
      )}
      {tab === "hustles" && (
        !ready ? <p className="muted small">Loading…</p> : hustles.length === 0 ? (
          <div className="ld-empty">
            <p className="small">No side hustle or skill roadmaps yet. Open any idea and press <b>Start my roadmap</b>.</p>
            <Link href="/hustles" className="btn primary">Explore side hustles</Link>
          </div>
        ) : (
          <div className="ld-roadmaps">
            {hustles.map(({ h, p }) => {
              const pr = hustleProgress(h!, p.done);
              return (
                <Link key={h!.id} href={`/hustles/${h!.id}#roadmap`} className="ld-roadmap">
                  <span className="muted small">{h!.kind === "skill" ? "New skill" : "Side hustle"}</span>
                  <b>{h!.title}</b>
                  <span className="cprog big"><span style={{ width: `${pr.pct}%` }} /></span>
                  <span className="small">{pr.done} of {pr.total} steps{p.targetDate ? ` · aiming for ${due(p.targetDate)}` : ""}</span>
                  {pr.next && <span className="small muted">Next: {pr.next.title}</span>}
                </Link>
              );
            })}
          </div>
        )
      )}
      {tab === "training" && (
        !ready || (hasTraining && !prog) ? <p className="muted small">Loading…</p> : !hasTraining && !ownTraining.length ? (
          <div className="ld-empty">
            <p className="small">No training program yet. Tell us your goal and how many days you have, and we'll suggest one.</p>
            <div className="row" style={{ justifyContent: "center" }}><Link href="/gym" className="btn primary">Find my program</Link><Link href="/gym/plans/new" className="btn">Make my own</Link></div>
          </div>
        ) : (
          <div className="ld-roadmaps">
            {ownTraining.map((p) => (
              <Link key={p.id} href={`${p.href}#plan`} className="ld-roadmap">
                <span className="muted small">{p.next ? `Week ${p.week} of ${p.weeks}` : "Finished"} · Your own plan</span>
                <b>{p.title}</b>
                <span className="cprog big"><span style={{ width: `${Math.round((p.done / Math.max(1, p.total)) * 100)}%` }} /></span>
                <span className="small">{p.done} of {p.total} sessions done</span>
                {p.next && <span className="small muted">Next: {p.next}</span>}
              </Link>
            ))}
            {trainingIds.map((id) => {
              const p = prog!.programByPlanId(id);
              if (!p) return null;
              const pr = prog!.programProgress(p, plans[id].done);
              return (
                <Link key={id} href={`${prog!.programHref(p)}#plan`} className="ld-roadmap">
                  <span className="muted small">{pr.next ? `Week ${pr.week} of ${p.weeks.length}` : "Finished"}</span>
                  <b>{p.title}</b>
                  <span className="cprog big"><span style={{ width: `${pr.pct}%` }} /></span>
                  <span className="small">{pr.done} of {pr.total} sessions done</span>
                  {pr.next && <span className="small muted">Next: {pr.next.title}</span>}
                </Link>
              );
            })}
          </div>
        )
      )}
    </section>
  );
}
