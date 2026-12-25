"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "../Icon";
import "./year.css";

/** Listed in components/accounts.ts, so each account on a phone keeps its own. */
const KEY = "lively-hidden-year";

/** The way into the recap from Home, from the last days of December to mid January. Anyone can hide it. */
export default function YearCard({ year }: { year: number }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === String(year)); } catch { /* storage blocked */ } }, [year]);
  if (hidden) return null;
  const hide = () => { setHidden(true); try { localStorage.setItem(KEY, String(year)); } catch { /* hidden until the page reloads */ } };
  return (
    <section className="yr-card">
      <Link href={`/recap/${year}`}><b>{year}</b><span><strong>Your year, ready for your story</strong>Your firsts, favourite places and nights out. Add photos from before you joined.</span><em className="btn yr-lime">Make my {year}</em></Link>
      <button type="button" aria-label="Hide this" title="Hide" onClick={hide}><Icon name="x" size={16} /></button>
    </section>
  );
}
