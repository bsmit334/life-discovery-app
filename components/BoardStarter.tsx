"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import PinGrid from "./PinGrid";
import type { Recommendation } from "@/lib/recommend";

const GOAL = 3;

/** A new board's first step: save three things from picks chosen for you, right here on the board. */
export default function BoardStarter({ recs, have, welcome, photosOn }: { recs: Recommendation[]; have: number; welcome?: boolean; /** The board is offering your own photos first. */ photosOn?: boolean }) {
  const [count, setCount] = useState(have);
  const done = count >= GOAL;
  // Once three are saved, reload so the board above shows them.
  useEffect(() => {
    if (!done || have >= GOAL) return;
    const t = setTimeout(() => { window.location.href = "/board"; }, 1600);
    return () => clearTimeout(t);
  }, [done, have]);
  return (
    <section className="bstarter">
      <div className="bstarter-head">
        <div>
          <h2>{done ? "Your board has started" : have === 0 && photosOn ? "Or start with ideas: save 3" : welcome ? "Welcome. Save 3 things to start your board" : "Save 3 things to start your board"}</h2>
          <p className="muted">{done ? "Nice. Everything you saved is on your board, ready to plan." : `Tap the bookmark on anything that sparks something.${have === 0 && photosOn ? "" : " These picks are based on what you told us."}`}</p>
        </div>
        <div className="bstarter-count" aria-label={`${Math.min(count, GOAL)} of ${GOAL} saved`}>
          {Array.from({ length: GOAL }, (_, n) => <i key={n} className={n < count ? "on" : ""} />)}
          <span>{Math.min(count, GOAL)} of {GOAL}</span>
        </div>
      </div>
      {done ? (
        <div className="row">
          <button className="btn primary" onClick={() => { window.location.href = "/board"; }}>See my board</button>
          <Link href="/discover" className="btn">Keep exploring</Link>
        </div>
      ) : (
        <>
          <PinGrid recs={recs} onSaved={() => setCount((c) => c + 1)} />
          <div className="center" style={{ margin: "4px 0 10px" }}><Link href="/discover" className="btn">See more ideas</Link></div>
        </>
      )}
    </section>
  );
}
