"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ANY_TIME, occasionById, occasionHref, type Coming } from "@/lib/occasions";
import Icon from "../Icon";
import DayCard from "./DayCard";
import "./occasions.css";

/** Listed in components/accounts.ts, so each account on a phone keeps its own. */
const KEY = "lively-hidden-days";
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

/** Big days coming up within a month, on Home. Anyone can hide one; it's back the next year. */
export default function HomeDays({ days }: { days: Coming[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => setHidden(read()), []);
  const idOf = (c: Coming) => `${c.id}:${c.date}`;
  const hide = (c: Coming) => {
    const next = [...read().filter((x) => x.slice(-10) >= days[0].date), idOf(c)];
    setHidden(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: hidden until the page reloads */ }
  };
  const shown = days.filter((c) => !hidden.includes(idOf(c)));
  return (
    <section className="oc-home">
      <div className="row between"><h2 className="section-title">{shown.length ? "Coming up. What are you doing?" : "Planning something?"}</h2><Link href="/occasions" className="btn sm">See all</Link></div>
      {shown.length > 0 && (
        <div className={`oc-row ${shown.length === 1 ? "one" : ""}`}>
          {shown.map((c) => (
            <div className="oc-hold" key={idOf(c)}>
              <DayCard c={c} big={shown.length === 1} />
              <button type="button" className="oc-hide" aria-label={`Hide ${occasionById(c.id)!.name}`} title="Hide" onClick={() => hide(c)}><Icon name="x" size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="pills oc-quick">{ANY_TIME.map((o) => <Link prefetch={false} key={o.id} href={occasionHref(o.id)} className="pill">{o.name}</Link>)}</div>
    </section>
  );
}
