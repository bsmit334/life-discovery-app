"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, uploadFile } from "@/lib/client";
import type { AddKind } from "@/lib/community";
import type { Activity } from "@/lib/types";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";
import Icon from "./Icon";

const KINDS: { id: AddKind | "event"; label: string; hint: string }[] = [
  { id: "place", label: "Place", hint: "A spot you love: cafe, shop, trail, studio, court" },
  { id: "activity", label: "Activity", hint: "Something to try: a hobby, a club, a thing to do" },
  { id: "skill", label: "Skill", hint: "Something worth learning, with how to start" },
  { id: "event", label: "Event", hint: "Happening on a date: a show, a class, a deal" },
];

export default function AddForm({ kind: start, cityName, uploads, placeKinds }: { kind: AddKind; cityName: string; uploads: boolean; placeKinds: { id: string; label: string }[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<AddKind>(start);
  const [f, setF] = useState({ title: "", summary: "", category: "", placeKind: "venue", address: "", website: "", costText: "", timeText: "", tags: "", review: "" });
  const [steps, setSteps] = useState(["", "", ""]);
  const [stars, setStars] = useState(0);
  const [photo, setPhoto] = useState<{ path: string; preview: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErr("Pick a photo (JPG, PNG or WebP).");
    if (file.size > 15 * 1024 * 1024) return setErr("That photo is over 15 MB.");
    setErr("");
    try {
      setProgress(0);
      const up = await uploadFile(file, setProgress);
      setPhoto({ path: up.path, preview: URL.createObjectURL(file) });
    } catch (e) { setErr((e as Error).message); }
    setProgress(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const a = await call<Activity>("/api/community", {
        kind, ...f, category: f.category || undefined, steps: steps.filter((s) => s.trim()), photoPath: photo?.path,
        stars: kind === "place" && stars ? stars : undefined, review: f.review,
      });
      router.push(`/activity/${a.id}`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  const isPlace = kind === "place";
  return (
    <form onSubmit={submit} className="panel stack">
      <h1 style={{ fontSize: 28, margin: 0 }}>Add to Lively</h1>
      <p className="muted small" style={{ margin: 0 }}>Know something people in {cityName} should try? Add it. It goes live right away with your username on it. Anyone can report it, and anything that breaks the rules is removed.</p>
      <div className="add-kinds">
        {KINDS.map((k) => k.id === "event"
          ? <Link key={k.id} href="/events/new" className="add-kind"><b>{k.label}</b><span>{k.hint}</span></Link>
          : <button type="button" key={k.id} className={`add-kind ${kind === k.id ? "on" : ""}`} onClick={() => setKind(k.id as AddKind)}><b>{k.label}</b><span>{k.hint}</span></button>)}
        <Link href="/food/recipes/new" className="add-kind"><b>Recipe</b><span>Your own, private unless you share it</span></Link>
        <Link href="/gym/plans/new" className="add-kind"><b>Fitness plan</b><span>Your workouts and days, private unless you share it</span></Link>
      </div>

      <div className="field"><label htmlFor="t">{isPlace ? "Name of the place" : kind === "skill" ? "Skill" : "What is it?"}</label>
        <input id="t" value={f.title} onChange={set("title")} maxLength={100} required placeholder={isPlace ? "e.g. Fire Roasted Coffee" : kind === "skill" ? "e.g. Bike repair basics" : "e.g. Sunday morning run club"} /></div>
      <div className="field"><label htmlFor="s">{isPlace ? "Why go?" : "Tell people about it"}</label>
        <textarea id="s" value={f.summary} onChange={set("summary")} maxLength={1200} required
          placeholder={isPlace ? "What's it like, what's it good for, who would love it?" : kind === "skill" ? "What you can do once you've learned it, and who it suits" : "What happens, who it's for, what it's like the first time"} /></div>

      {isPlace ? (
        <>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div className="field" style={{ flex: 2, minWidth: 220 }}><label htmlFor="a">Address</label><input id="a" value={f.address} onChange={set("address")} required maxLength={160} placeholder={`Street address in ${cityName}`} /></div>
            <div className="field" style={{ flex: 1, minWidth: 160, marginTop: 0 }}><label htmlFor="pk">Kind of place</label>
              <select id="pk" value={f.placeKind} onChange={set("placeKind")}>{placeKinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></div>
          </div>
          <div className="field"><label htmlFor="w">Website or Instagram (optional)</label><input id="w" value={f.website} onChange={set("website")} placeholder="https://" /></div>
        </>
      ) : (
        <>
          <div className="field"><label htmlFor="hb">{kind === "skill" ? "How to start (up to 3 steps)" : "How to begin (optional)"}</label>
            {steps.map((s, i) => <input key={i} value={s} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} maxLength={160} placeholder={`Step ${i + 1}`} style={{ marginTop: i ? 6 : 0 }} id={i === 0 ? "hb" : undefined} />)}
          </div>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div className="field" style={{ flex: 2, minWidth: 200 }}><label htmlFor="w">{kind === "skill" ? "Best free resource (optional)" : "Link to sign up or learn more (optional)"}</label><input id="w" value={f.website} onChange={set("website")} placeholder="https://" /></div>
            <div className="field" style={{ flex: 1, minWidth: 160, marginTop: 0 }}><label htmlFor="loc">Where (optional)</label><input id="loc" value={f.address} onChange={set("address")} maxLength={120} placeholder="At home, a park, online…" /></div>
          </div>
        </>
      )}

      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="field" style={{ flex: 1, minWidth: 130 }}><label htmlFor="c">Cost (optional)</label><input id="c" value={f.costText} onChange={set("costText")} maxLength={60} placeholder="Free, about $15…" /></div>
        <div className="field" style={{ flex: 1, minWidth: 130, marginTop: 0 }}><label htmlFor="tm">{kind === "skill" ? "Time to learn" : "Time"} (optional)</label><input id="tm" value={f.timeText} onChange={set("timeText")} maxLength={60} placeholder={kind === "skill" ? "A few weekends" : "Weekday evenings"} /></div>
        {kind !== "skill" && (
          <div className="field" style={{ flex: 1, minWidth: 160, marginTop: 0 }}><label htmlFor="cat">Type</label>
            <select id="cat" value={f.category} onChange={set("category")}><option value="">Community</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></div>
        )}
      </div>
      <div className="field"><label htmlFor="tg">Tags (optional)</label><input id="tg" value={f.tags} onChange={set("tags")} placeholder="coffee, study spot, patio" /></div>

      {uploads && (
        <div className="field">
          <label>Photo (optional, one you took)</label>
          {photo ? (
            <div className="row"><img src={photo.preview} alt="" className="add-photo" /><button type="button" className="btn sm" onClick={() => setPhoto(null)}>Remove</button></div>
          ) : (
            <label className="btn" style={{ alignSelf: "flex-start" }}>
              <Icon name="image" size={18} /> {progress != null ? `Uploading ${progress}%` : "Add a photo"}
              <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
            </label>
          )}
        </div>
      )}

      {isPlace && (
        <div className="field">
          <label>Your rating (optional)</label>
          <div className="rate-stars" role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={stars >= n ? "on" : ""} onClick={() => setStars(stars === n ? 0 : n)}>
                <Icon name="star" size={28} />
              </button>
            ))}
          </div>
          {stars > 0 && <textarea value={f.review} onChange={set("review")} maxLength={600} placeholder="Your recommendation: what to order, try or know (optional)" style={{ marginTop: 8 }} />}
        </div>
      )}

      {err && <p className="error">{err}</p>}
      <button className="btn primary block" disabled={busy || progress != null}>{busy ? "Adding…" : `Add ${kind === "place" ? "this place" : kind === "skill" ? "this skill" : "this activity"}`}</button>
      <p className="muted small" style={{ margin: 0 }}>Only add things you've done or been to. Photos must be your own.</p>
    </form>
  );
}
