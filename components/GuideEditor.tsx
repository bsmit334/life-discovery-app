"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, uploadFile } from "@/lib/client";

type Stop = { activityId: string; title: string; photo?: string; address?: string; note: string; time: string; photoPath?: string; ownPhoto?: string };
type Result = { id: string; title: string; category: string; address: string; photo: string };
export type EditorGuide = { id?: string; title: string; intro: string; kind: "list" | "day"; sponsored: boolean; status: string; stops: Stop[] };

const MAX_STOPS = 20;

/** Build a guide from Lively places: pick stops, write a note for each, add your own photo if you like. */
export default function GuideEditor({ initial, uploads }: { initial: EditorGuide; uploads: boolean }) {
  const router = useRouter();
  const [g, setG] = useState<EditorGuide>(initial);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setResults([]);
    const t = setTimeout(() => {
      fetch(`/api/places?q=${encodeURIComponent(term)}`).then((r) => r.json()).then((r) => setResults(Array.isArray(r) ? r : [])).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const setStop = (i: number, patch: Partial<Stop>) => setG({ ...g, stops: g.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= g.stops.length) return;
    const stops = [...g.stops];
    [stops[i], stops[j]] = [stops[j], stops[i]];
    setG({ ...g, stops });
  };
  function add(r: Result) {
    if (g.stops.some((s) => s.activityId === r.id)) return setErr(`${r.title} is already in this guide.`);
    if (g.stops.length >= MAX_STOPS) return setErr(`Up to ${MAX_STOPS} stops.`);
    setErr("");
    setG({ ...g, stops: [...g.stops, { activityId: r.id, title: r.title, photo: r.photo, address: r.address, note: "", time: "" }] });
    setQ("");
    setResults([]);
  }
  async function photo(i: number, f?: File) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("Pick a photo.");
    setBusy(true);
    setErr("");
    try {
      const up = await uploadFile(f);
      setStop(i, { photoPath: up.path, ownPhoto: URL.createObjectURL(f) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save(status?: "published" | "draft") {
    setBusy(true);
    setErr("");
    setMsg("");
    const payload = {
      title: g.title, intro: g.intro, kind: g.kind, sponsored: g.sponsored,
      stops: g.stops.map((s) => ({ activityId: s.activityId, note: s.note, time: s.time, photoPath: s.photoPath })),
      ...(status ? { status } : {}),
    };
    try {
      if (!g.id) {
        const made = await call<{ id: string; status: string }>("/api/guides", payload);
        // It's saved now, so if publishing is refused the next try changes this guide instead of making another.
        setG({ ...g, id: made.id, status: made.status });
        const out = status === "published" ? await call<{ status: string }>(`/api/guides/${made.id}`, { status }, "PATCH") : made;
        router.replace(`/studio/guides/${made.id}?saved=${out.status}`);
        return;
      }
      const out = await call<{ status: string }>(`/api/guides/${g.id}`, payload, "PATCH");
      setG({ ...g, status: out.status });
      setMsg(out.status === "published" ? "Saved. Your guide is live." : "Saved as a draft.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!g.id || !window.confirm("Delete this guide? This can't be undone.")) return;
    await call(`/api/guides/${g.id}`, undefined, "DELETE").catch(() => null);
    router.push("/studio");
  }

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="field"><label>Title</label><input value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} maxLength={90} placeholder="e.g. 5 date nights in London under $40" /></div>
        <div className="field"><label>Intro</label><textarea value={g.intro} onChange={(e) => setG({ ...g, intro: e.target.value })} maxLength={600} placeholder="Who it's for, when to go, anything people should know." /></div>
        <div className="row">
          <div className="tabs" role="tablist">
            <button className={g.kind === "list" ? "on" : ""} onClick={() => setG({ ...g, kind: "list" })}>List</button>
            <button className={g.kind === "day" ? "on" : ""} onClick={() => setG({ ...g, kind: "day" })}>Day plan</button>
          </div>
          <label className="check-row small">
            <input type="checkbox" checked={g.sponsored} onChange={(e) => setG({ ...g, sponsored: e.target.checked })} />
            <span>Paid partnership: a business paid you, gifted you something or gave you a discount</span>
          </label>
        </div>
      </div>

      <div className="panel stack">
        <h2 style={{ margin: 0 }}>Stops</h2>
        {g.stops.length === 0 && <p className="muted small" style={{ margin: 0 }}>Search below and add the places in your guide. Lively fills in the address, hours, map and website.</p>}
        {g.stops.map((s, i) => (
          <div key={s.activityId} className="stop-editor">
            <div className="stop-head">
              <b style={{ width: 20 }}>{i + 1}</b>
              {(s.ownPhoto || s.photo) ? <img src={s.ownPhoto || s.photo} alt="" /> : <span style={{ width: 56, height: 56, borderRadius: 8, background: "#eee" }} />}
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", lineHeight: 1.25 }}>{s.title}</b><span className="muted small ellipsis" style={{ display: "block" }}>{s.address}</span></span>
              <button className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button className="icon-btn" aria-label="Move down" disabled={i === g.stops.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button className="icon-btn" aria-label="Remove" onClick={() => setG({ ...g, stops: g.stops.filter((_, j) => j !== i) })}>×</button>
            </div>
            {g.kind === "day" && <input value={s.time} onChange={(e) => setStop(i, { time: e.target.value })} maxLength={20} placeholder="When, e.g. 10:00 or Lunch" />}
            <textarea value={s.note} onChange={(e) => setStop(i, { note: e.target.value })} maxLength={400} placeholder="Your take: what to order, the best seat, when to go." />
            {uploads && (
              <div className="row small">
                <label className="btn sm" style={{ margin: 0 }}>
                  {s.photoPath ? "Change my photo" : "Use my own photo"}
                  <input type="file" accept="image/*" hidden onChange={(e) => photo(i, e.target.files?.[0])} />
                </label>
                {s.photoPath && <button className="btn sm" onClick={() => setStop(i, { photoPath: undefined, ownPhoto: undefined })}>Use the place photo</button>}
              </div>
            )}
          </div>
        ))}
        {g.stops.length < MAX_STOPS && (
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Add a place</label>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, e.g. Covent Garden Market" />
            {results.length > 0 && (
              <div className="place-results">
                {results.map((r) => (
                  <button key={r.id} onClick={() => add(r)}>
                    {r.photo ? <img src={r.photo} alt="" /> : <span style={{ width: 40, height: 40, borderRadius: 6, background: "#eee", flex: "none" }} />}
                    <span style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: "block" }}>{r.title}</b><span className="muted small ellipsis" style={{ display: "block" }}>{r.address}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {err && <p className="error">{err}</p>}
      {msg && <p className="small" style={{ color: "var(--good)", margin: 0 }}>{msg}</p>}
      <div className="row">
        <button className="btn dark" disabled={busy} onClick={() => save(g.status === "published" ? undefined : "published")}>{busy ? "Saving…" : g.status === "published" ? "Save changes" : "Publish"}</button>
        {g.status !== "published" && <button className="btn" disabled={busy} onClick={() => save("draft")}>Save draft</button>}
        {g.status === "published" && <button className="btn" disabled={busy} onClick={() => save("draft")}>Unpublish</button>}
        {g.id && <Link href={`/g/${g.id}`} className="btn">View</Link>}
        {g.id && <Link href={`/studio/guides/${g.id}/kit`} className="btn">Make posts</Link>}
        {g.id && <button className="btn" onClick={remove} style={{ marginLeft: "auto" }}>Delete</button>}
      </div>
    </div>
  );
}
