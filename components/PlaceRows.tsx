"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { call } from "@/lib/client";
import type { Night } from "@/lib/going";
import { SAVED_KINDS, type SavedKind, type SavedPlace } from "@/lib/savedKinds";
import GoingButton from "./GoingButton";
import Icon from "./Icon";
import Img from "./Img";
import { chooseBoards, useSaveChanged } from "./SaveSheet";


/** Your usual spots: one tap to say you're going again. Only you see them. */
export function UsualSpots({ spots, nights, day }: { spots: SavedPlace[]; nights: Night[]; day?: string }) {
  const [list, setList] = useState(spots);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  async function forget(id: string) {
    setErr("");
    try {
      await call(`/api/going/usual?activityId=${encodeURIComponent(id)}`, undefined, "DELETE");
      setList((l) => l.filter((p) => p.activityId !== id));
    } catch (e) { setErr((e as Error).message); }
  }
  if (!list.length) return null;
  return (
    <section className="stack" style={{ gap: 8 }}>
      <div className="usual-head">
        <h2 className="section-title" style={{ margin: 0 }}>Your usual spots</h2>
        <button className="linkish small" onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Where you plan to go most. Only you see this.</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="usual-row">
        {list.map((p) => (
          <div key={p.activityId} className="usual-card">
            <Link prefetch={false} href={`/activity/${p.activityId}`} className="usual-photo"><Img media={p.media} alt={p.title} /></Link>
            {editing && <button className="icon-btn usual-x" onClick={() => forget(p.activityId)} aria-label={`Remove ${p.title} from your usual spots`}><Icon name="x" size={16} /></button>}
            <Link prefetch={false} href={`/activity/${p.activityId}`} className="ellipsis"><b>{p.title}</b></Link>
            <span className="muted small">{p.times} nights</span>
            <GoingButton small activityId={p.activityId} initial={p.going} nights={nights} day={day} signedIn />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Saved places, with chips for the kind and who's going soon on each. */
export function SavedList({ places, nights, chips = true, day }: { places: SavedPlace[]; nights: Night[]; chips?: boolean; day?: string }) {
  const [kind, setKind] = useState<SavedKind | "all">("all");
  const [gone, setGone] = useState<string[]>([]);
  useSaveChanged((t, saved) => { if (t.activityId) setGone((g) => (saved ? g.filter((x) => x !== t.activityId) : [...g, t.activityId!])); });
  const here = useMemo(() => places.filter((p) => !gone.includes(p.activityId)), [places, gone]);
  const kinds = SAVED_KINDS.map((k) => ({ ...k, n: here.filter((p) => p.kind === k.id).length })).filter((k) => k.n);
  const on = kinds.some((k) => k.id === kind) ? kind : "all";
  return (
    <>
      {chips && kinds.length > 1 && (
        <div className="pills" role="group" aria-label="Kind of place">
          <button className={`pill ${on === "all" ? "on" : ""}`} aria-pressed={on === "all"} onClick={() => setKind("all")}>All {here.length}</button>
          {kinds.map((k) => <button key={k.id} className={`pill ${on === k.id ? "on" : ""}`} aria-pressed={on === k.id} onClick={() => setKind(k.id)}>{k.label} {k.n}</button>)}
        </div>
      )}
      <div className="out-list">
        {here.filter((p) => on === "all" || p.kind === on).map((p) => (
          <div key={p.activityId} className="out-card saved-card">
            <Link prefetch={false} href={`/activity/${p.activityId}`} className="out-photo"><Img media={p.media} alt={p.title} /></Link>
            <div className="out-body">
              <Link prefetch={false} href={`/activity/${p.activityId}`} className="ellipsis"><b>{p.title}</b></Link>
              <span className="muted small ellipsis">{[p.city, p.been && "Been", p.address].filter(Boolean).join(" · ")}</span>
              <GoingButton small activityId={p.activityId} initial={p.going} nights={nights} day={day} signedIn />
            </div>
            <button className="icon-btn" onClick={() => chooseBoards({ activityId: p.activityId })} aria-label={`Change where ${p.title} is saved`}><Icon name="bookmarked" size={20} /></button>
          </div>
        ))}
      </div>
    </>
  );
}

/** Places to pick from, saved or not: say you're going right from the list. */
export function PlaceList({ places, nights, day, signedIn }: { places: SavedPlace[]; nights: Night[]; day?: string; signedIn: boolean }) {
  return (
    <div className="out-list">
      {places.map((p) => (
        <div key={p.activityId} className="out-card saved-card">
          <Link prefetch={false} href={`/activity/${p.activityId}`} className="out-photo"><Img media={p.media} alt={p.title} /></Link>
          <div className="out-body">
            <Link prefetch={false} href={`/activity/${p.activityId}`} className="ellipsis"><b>{p.title}</b></Link>
            <span className="muted small ellipsis">{p.address}</span>
            <GoingButton small activityId={p.activityId} initial={p.going} nights={nights} day={day} signedIn={signedIn} />
          </div>
        </div>
      ))}
    </div>
  );
}
