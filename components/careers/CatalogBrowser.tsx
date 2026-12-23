"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { announceSaved } from "@/components/SaveSheet";
import type { Occupation } from "@/lib/careers/catalog";

type Props = {
  occupations: Occupation[];
  categories: Record<string, string>;
  teer: Record<number, { short: string; what: string }>;
  city: { id: "london" | "toronto"; name: string };
  /** A search elsewhere in the app opens the list on one job. */
  initialQ?: string;
};
const q = encodeURIComponent;
const PAGE = 60;

export default function CatalogBrowser({ occupations, categories, teer, city, initialQ = "" }: Props) {
  const [text, setText] = useState(initialQ);
  const [cat, setCat] = useState<string>("all");
  const [level, setLevel] = useState<number | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState("");

  const list = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return occupations
      .filter((o) => (cat === "all" || o.category === cat) && (level === "all" || o.teer === level))
      .filter((o) => {
        if (!words.length) return true;
        const hay = `${o.title} ${o.also.join(" ")} ${o.code}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .sort((a, b) => Number(!!b.careerId) - Number(!!a.careerId) || a.title.localeCompare(b.title));
  }, [occupations, text, cat, level]);

  const place = city.id === "london" ? "London, Ontario, Canada" : "Toronto, Ontario, Canada";
  const short = city.id === "london" ? "London, ON" : "Toronto, ON";
  async function save(o: Occupation) {
    try {
      const item = await call<{ id: string }>("/api/board", { title: `Career: ${o.title}`, theme: "career", notes: `NOC ${o.code} · ${teer[o.teer].short}\n${teer[o.teer].what}`, state: "curious" });
      setSaved((s) => ({ ...s, [o.code]: true }));
      announceSaved({ itemId: item.id });
    } catch (e) {
      setToast((e as Error).message);
    }
    setTimeout(() => setToast(""), 2200);
  }

  return (
    <div>
      <input type="search" placeholder="Search any job: e.g. pilot, dietitian, game developer, crane" value={text} onChange={(e) => { setText(e.target.value); setShown(PAGE); }} aria-label="Search occupations" />
      <div className="pills" style={{ marginTop: 10 }}>
        <button type="button" className={`pill ${cat === "all" ? "on" : ""}`} onClick={() => { setCat("all"); setShown(PAGE); }}>All areas</button>
        {Object.entries(categories).map(([id, name]) => (
          <button key={id} type="button" className={`pill ${cat === id ? "on" : ""}`} onClick={() => { setCat(id); setShown(PAGE); }}>{name}</button>
        ))}
      </div>
      <div className="pills">
        <button type="button" className={`chip ${level === "all" ? "on" : ""}`} onClick={() => { setLevel("all"); setShown(PAGE); }}>Any training</button>
        {[5, 4, 3, 2, 1, 0].map((t) => (
          <button key={t} type="button" className={`chip ${level === t ? "on" : ""}`} onClick={() => { setLevel(t); setShown(PAGE); }}>{teer[t].short}</button>
        ))}
      </div>
      <p className="muted small">{list.length} occupations{list.some((o) => o.careerId) ? ". Ones with a full step-by-step guide come first." : "."}</p>

      <ul className="noc-list">
        {list.slice(0, shown).map((o) => {
          const isOpen = open === o.code;
          const term = o.also[0] && o.title.length > 50 ? o.also[0] : o.title;
          return (
            <li key={o.code} className={isOpen ? "open" : ""}>
              <button type="button" className="noc-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : o.code)}>
                <span className="noc-title">
                  <b>{o.title}</b>
                  <span className="muted small">{categories[o.category]} · {teer[o.teer].short}</span>
                </span>
                {o.careerId && <span className="noc-guide">Full guide</span>}
              </button>
              {isOpen && (
                <div className="noc-body">
                  <p className="small" style={{ margin: 0 }}><b>Training:</b> {teer[o.teer].what}</p>
                  {o.also.length > 0 && <p className="small" style={{ margin: 0 }}><b>Also called:</b> {o.also.join(", ")}</p>}
                  <div className="row" style={{ gap: 6 }}>
                    {o.careerId && <Link prefetch={false} className="btn sm primary" href={`/careers/${o.careerId}`}>Open the full guide</Link>}
                    <a className="chip" href={`https://www.linkedin.com/jobs/search/?keywords=${q(term)}&location=${q(place)}`} target="_blank" rel="noopener noreferrer">LinkedIn jobs in {city.name} ↗︎</a>
                    <a className="chip" href={`https://www.linkedin.com/search/results/people/?keywords=${q(`${term} ${city.name}`)}`} target="_blank" rel="noopener noreferrer">People doing it ↗︎</a>
                    <a className="chip" href={`https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${q(term)}&locationstring=${q(short)}`} target="_blank" rel="noopener noreferrer">Job Bank openings ↗︎</a>
                    <a className="chip" href={`https://www.jobbank.gc.ca/trend-analysis/search-occupations?searchKeyword=${q(o.title)}`} target="_blank" rel="noopener noreferrer">Wages and outlook ↗︎</a>
                    <button type="button" className="chip" disabled={saved[o.code]} onClick={() => save(o)}>{saved[o.code] ? "On your Life Board" : "Save to Life Board"}</button>
                  </div>
                  <span className="muted small">NOC {o.code}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {shown < list.length && (
        <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setShown((n) => n + PAGE * 2)}>Show more ({list.length - shown} left)</button>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
