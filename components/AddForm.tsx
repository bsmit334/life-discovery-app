"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { AddInput, AddKind } from "@/lib/community";
import type { Activity } from "@/lib/types";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";
import Icon from "./Icon";
import OnePhoto from "./OnePhoto";

const KINDS: { id: AddKind | "event"; label: string; hint: string }[] = [
  { id: "place", label: "Place", hint: "A spot you love: cafe, shop, trail, studio, court" },
  { id: "activity", label: "Activity", hint: "Something to try: a hobby, a club, a thing to do" },
  { id: "skill", label: "Skill", hint: "Something worth learning, with how to start" },
  { id: "event", label: "Event", hint: "Happening on a date: a show, a class, a deal" },
];

export type Editing = AddInput & { id: string; photo?: string };

export default function AddForm({ kind: start, cityName, uploads, placeKinds, editing }: { editing?: Editing; kind: AddKind; cityName: string; uploads: boolean; placeKinds: { id: string; label: string }[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<AddKind>(editing?.kind ?? start);
  const [f, setF] = useState({
    title: editing?.title ?? "", summary: editing?.summary ?? "", category: editing?.category ?? "", placeKind: editing?.placeKind ?? "venue", ownKind: "", address: editing?.address ?? "", unit: "",
    website: editing?.website ?? "", costText: editing?.costText ?? "", timeText: editing?.timeText ?? "", tags: editing?.tags ?? "", review: "",
  });
  const [steps, setSteps] = useState([...(editing?.steps ?? []), "", "", ""].slice(0, Math.max(3, editing?.steps?.length ?? 0)));
  const [stars, setStars] = useState(0);
  const [photo, setPhoto] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const a = await call<Activity>("/api/community", {
        ...(editing ? { id: editing.id, removePhoto: photo === "" } : {}),
        kind, ...f, placeKind: f.placeKind === "other" ? "venue" : f.placeKind, ownKind: f.placeKind === "other" && kind === "place" ? f.ownKind : f.category === "other" && kind === "activity" ? f.ownKind : undefined,
        category: f.category === "other" ? undefined : f.category || undefined, steps: steps.filter((s) => s.trim()), photoPath: photo || undefined,
        stars: kind === "place" && stars ? stars : undefined, review: f.review,
      }, editing ? "PATCH" : "POST");
      router.push(`/activity/${a.id}`);
      router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  const isPlace = kind === "place";
  return (
    <form onSubmit={submit} className="panel stack">
      <h1 style={{ fontSize: 28, margin: 0 }}>{editing ? `Edit ${editing.title}` : "Add to Lively"}</h1>
      {!editing && <p className="muted small" style={{ margin: 0 }}>Know something people in {cityName} should try? Add it. It goes live right away with your username on it. Anyone can report it, and anything that breaks the rules is removed.</p>}
      {!editing && <div className="add-kinds">
        {KINDS.map((k) => k.id === "event"
          ? <Link key={k.id} href="/events/new" className="add-kind"><b>{k.label}</b><span>{k.hint}</span></Link>
          : <button type="button" key={k.id} className={`add-kind ${kind === k.id ? "on" : ""}`} onClick={() => setKind(k.id as AddKind)}><b>{k.label}</b><span>{k.hint}</span></button>)}
        <Link href="/food/recipes/new" className="add-kind"><b>Recipe</b><span>Your own, private unless you share it</span></Link>
        <Link href="/gym/plans/new" className="add-kind"><b>Fitness plan</b><span>Your workouts and days, private unless you share it</span></Link>
      </div>}

      <div className="field"><label htmlFor="t">{isPlace ? "Name of the place" : kind === "skill" ? "Skill" : "What is it?"}</label>
        <input id="t" value={f.title} onChange={set("title")} maxLength={100} required placeholder={isPlace ? "e.g. Fire Roasted Coffee" : kind === "skill" ? "e.g. Bike repair basics" : "e.g. Sunday morning run club"} /></div>
      <div className="field"><label htmlFor="s">{isPlace ? "Why go?" : "Tell people about it"}</label>
        <textarea id="s" value={f.summary} onChange={set("summary")} maxLength={1200} required
          placeholder={isPlace ? "What's it like, what's it good for, who would love it?" : kind === "skill" ? "What you can do once you've learned it, and who it suits" : "What happens, who it's for, what it's like the first time"} /></div>

      {isPlace ? (
        <>
          <div className={`placef-pair ${editing ? "one" : ""}`}>
            <div className="field"><label htmlFor="a">Address</label><input id="a" value={f.address} onChange={set("address")} required maxLength={160} placeholder={`Street address in ${cityName}`} autoComplete="off" /></div>
            {!editing && <div className="field" style={{ marginTop: 0 }}><label htmlFor="un">Unit (optional)</label><input id="un" value={f.unit} onChange={set("unit")} maxLength={40} placeholder="Suite, floor" autoComplete="off" /></div>}
          </div>
          <div className="field"><label htmlFor="pk">Kind of place</label>
              <select id="pk" value={f.placeKind} onChange={set("placeKind")}>{placeKinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}<option value="other">Something else</option></select></div>
          {f.placeKind === "other" && <div className="field"><label htmlFor="ok">What kind of place is it?</label><input id="ok" value={f.ownKind} onChange={set("ownKind")} maxLength={24} placeholder="e.g. makerspace, arcade, cottage rental" /></div>}
          <p className="muted small" style={{ margin: 0 }}>Everyone can see this, so don't add someone's home.</p>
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
            <select id="cat" value={f.category} onChange={set("category")}><option value="">Not sure</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}<option value="other">Something else</option></select></div>
        )}
      </div>
      {f.category === "other" && kind === "activity" && <div className="field"><label htmlFor="oc">What would you call it?</label><input id="oc" value={f.ownKind} onChange={set("ownKind")} maxLength={24} placeholder="e.g. birdwatching, volunteering" /></div>}
      <div className="field"><label htmlFor="tg">Tags (optional)</label><input id="tg" value={f.tags} onChange={set("tags")} placeholder="coffee, study spot, patio" /></div>

      {uploads && <OnePhoto current={editing?.photo} onChange={setPhoto} onBusy={setUploading} onError={setErr} />}

      {isPlace && !editing && (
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
      <button className="btn primary block" disabled={busy || uploading}>{editing ? (busy ? "Saving…" : "Save changes") : busy ? "Adding…" : `Add ${kind === "place" ? "this place" : kind === "skill" ? "this skill" : "this activity"}`}</button>
      <p className="muted small" style={{ margin: 0 }}>Only add things you've done or been to. Photos must be your own.</p>
    </form>
  );
}
