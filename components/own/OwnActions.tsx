"use client";
import { copyText } from "@/lib/share";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { REPORT_KINDS } from "@/lib/reportKinds";
import { helperHref } from "@/lib/helper/kinds";
import type { OwnKind } from "@/lib/ownKinds";

const NEW = { recipe: "/food/recipes/new", program: "/gym/plans/new" };

/** Your buttons on your own recipe or plan; copy and report on someone else's. */
export default function OwnActions({ id, kind, mine, shared, hidden, admin, guest, back, helper }: { id: string; kind: OwnKind; mine: boolean; shared: boolean; hidden: boolean; admin: boolean; guest: boolean; back: string; /** The AI helper is there for this person. */ helper?: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [reporting, setReporting] = useState(false);
  const [why, setWhy] = useState("other");
  const [note, setNote] = useState("");
  const [onBoard, setOnBoard] = useState(false);
  const word = kind === "recipe" ? "recipe" : "plan";
  async function run(fn: () => Promise<unknown>, said?: string) {
    try { await fn(); if (said) setMsg(said); } catch (e) { setMsg((e as Error).message); }
  }
  async function toBoard() {
    await run(async () => { await call("/api/board/blocks", { section: kind === "recipe" ? "food" : "movement", kind, data: { guideId: id } }); setOnBoard(true); });
  }
  async function copyLink() {
    const url = `${window.location.origin}${window.location.pathname}`;
    setMsg((await copyText(url)) ? "Link copied" : `Copy this link: ${url}`);
  }
  return (
    <div className="own-actions">
      <div className="row">
        {mine ? (
          <>
            <Link className="btn sm dark" href={`${kind === "recipe" ? "/food/recipes" : "/gym/plans"}/${id}/edit`}>Edit</Link>
            {helper && <Link className="btn sm" href={helperHref(id)}>Change it by asking</Link>}
            {onBoard ? <Link className="btn sm" href={`/board?s=${kind === "recipe" ? "food" : "movement"}`}>On your Life Board. See it</Link> : <button type="button" className="btn sm" onClick={toBoard}>Put on my Life Board</button>}
            {shared && <button type="button" className="btn sm" onClick={copyLink}>Copy link</button>}
            <button type="button" className="btn sm" onClick={() => { if (confirm(`Delete this ${word}? You can't get it back.`)) run(async () => { await call(`/api/own-guides/${id}`, undefined, "DELETE"); router.push(back); router.refresh(); }); }}>Delete</button>
          </>
        ) : (
          <>
            {kind === "recipe" && <Link className="btn sm primary" href={guest ? `/signup?next=${encodeURIComponent(`${NEW.recipe}?from=${id}`)}` : `${NEW.recipe}?from=${id}`}>Save my own copy</Link>}
            {!guest && <button type="button" className="btn sm" aria-expanded={reporting} onClick={() => setReporting(!reporting)}>Report</button>}
            {admin && <button type="button" className="btn sm" onClick={() => run(async () => { await call(`/api/own-guides/${id}`, { hidden: !hidden }, "PATCH"); router.refresh(); }, hidden ? "It's showing again" : "Hidden from everyone but the owner")}>{hidden ? "Show again" : "Hide (admin)"}</button>}
          </>
        )}
      </div>
      {reporting && (
        <div className="own-report">
          <select aria-label="Why are you reporting it" value={why} onChange={(e) => setWhy(e.target.value)}>{Object.entries(REPORT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <textarea aria-label="Anything else we should know" rows={2} maxLength={700} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else we should know (optional)" />
          <button type="button" className="btn sm primary" onClick={() => run(async () => { await call(`/api/own-guides/${id}/report`, { kind: why, reason: note }); setReporting(false); }, "Thanks. Someone will look at it.")}>Send report</button>
        </div>
      )}
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
