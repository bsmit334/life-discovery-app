"use client";
import type { Slide } from "@/lib/postMedia";
import VideoStill from "./VideoStill";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { CATEGORY_LABELS, type Activity, type Report } from "@/lib/types";

type UserReport = { id: string; kind: string; reason: string; username: string; name: string; reporter: string };
type PostReport = { id: string; reason: string; kind?: string; postId: string; slide: Slide; caption: string; status: string; username: string };

export default function AdminPanel({ initial }: { initial: { pending: Activity[]; activities: Activity[]; total: number; reports: (Report & { title: string })[]; stats: Record<string, number>; postReports: PostReport[]; userReports?: UserReport[]; suspended?: { username: string; name: string }[] } }) {
  const [data, setData] = useState(initial);
  const [q, setQ] = useState("");

  async function setStatus(id: string, status: Activity["status"]) {
    const a = await call<Activity>("/api/admin/activity", { activityId: id, status });
    setData((d) => ({ ...d, pending: d.pending.filter((p) => p.id !== id || status === "pending"), activities: d.activities.map((x) => (x.id === id ? a : x)) }));
  }
  async function saveMeta(id: string, tags: string, quality: string) {
    const a = await call<Activity>("/api/admin/activity", { activityId: id, tags: tags.split(","), quality: Number(quality) });
    setData((d) => ({ ...d, activities: d.activities.map((x) => (x.id === id ? a : x)), pending: d.pending.map((x) => (x.id === id ? a : x)) }));
  }
  async function resolve(id: string, hide: boolean) {
    await call("/api/admin/report", { reportId: id, hide });
    setData((d) => ({ ...d, reports: d.reports.filter((r) => r.id !== id) }));
  }
  async function resolvePost(id: string, hide: boolean, untag = false) {
    await call("/api/admin/post-report", { reportId: id, hide, untag });
    const post = data.postReports.find((r) => r.id === id)?.postId;
    setData((d) => ({ ...d, postReports: d.postReports.filter((r) => r.id !== id && !(untag && r.postId === post && r.kind === "wrong")) }));
  }
  async function resolveUser(id: string) {
    await call("/api/admin/user-report", { reportId: id });
    setData((d) => ({ ...d, userReports: (d.userReports ?? []).filter((r) => r.id !== id) }));
  }
  async function suspend(username: string, name: string, on: boolean) {
    if (on && !confirm(`Suspend @${username}? They're signed out and everything they posted is hidden.`)) return;
    await call("/api/admin/user-report", on ? { suspend: username } : { restore: username });
    setData((d) => ({
      ...d,
      userReports: on ? (d.userReports ?? []).filter((r) => r.username !== username) : d.userReports,
      suspended: on ? [{ username, name }, ...(d.suspended ?? [])] : (d.suspended ?? []).filter((x) => x.username !== username),
    }));
  }
  const s = data.stats;
  // Search runs on the server, a moment after you stop typing.
  const searched = useRef(false);
  useEffect(() => {
    if (!q && !searched.current) return;
    searched.current = true;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await call<{ activities: Activity[]; total: number }>(`/api/admin/activity?q=${encodeURIComponent(q)}`, undefined, "GET").catch(() => null);
      if (r && !stale) setData((d) => ({ ...d, ...r }));
    }, 300);
    return () => { stale = true; clearTimeout(t); };
  }, [q]);

  return (
    <div className="stack">
      <div className="panel">
        <h2>Pilot metrics</h2>
        <div className="stats">
          {[
            ["Users", s.users], ["Active this week", s.activeThisWeek], ["Feedback taps", s.feedbackEvents], ["Board saves", s.saved],
            ["Saves → plans", `${s.savesToPlans}%`], ["Plans → tried", `${s.plansToTried}%`], ["Reflections", s.reflections], ["Categories tried", s.categoriesTried],
            ["Businesses", s.businesses], ["Live activities", s.publishedActivities],
          ].map(([l, v]) => <div key={l as string} className="stat"><b>{v}</b><span className="muted small">{l}</span></div>)}
        </div>
      </div>

      <div className="panel">
        <h2>Review queue ({data.pending.length})</h2>
        {data.pending.length === 0 && <p className="muted">Nothing waiting.</p>}
        {data.pending.map((a) => (
          <div key={a.id} className="stack" style={{ marginTop: 10, padding: 16, background: "var(--soft)", borderRadius: 16 }}>
            <h3>{a.title}</h3>
            <div className="muted small">{[CATEGORY_LABELS[a.category], a.costText, a.timeText, a.location, `rights: ${a.permission}`].filter(Boolean).join(" · ")}</div>
            <p>{a.summary}</p>
            {a.bookingUrl && <a href={a.bookingUrl} target="_blank" rel="noopener noreferrer" className="small">{a.bookingUrl}</a>}
            <MetaEditor a={a} onSave={saveMeta} />
            <div className="row">
              <button className="btn primary sm" onClick={() => setStatus(a.id, "published")}>Approve & publish</button>
              <button className="btn sm" onClick={() => setStatus(a.id, "rejected")}>Reject</button>
            </div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Open reports ({data.reports.length})</h2>
        {data.reports.length === 0 && <p className="muted">No open reports.</p>}
        {data.reports.map((r) => (
          <div key={r.id} className="row between" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
            <div><b>{r.title}</b><div className="muted small">{r.reason || "(no reason given)"}</div></div>
            <div className="row">
              <button className="btn danger sm" onClick={() => resolve(r.id, true)}>Hide content</button>
              <button className="btn sm" onClick={() => resolve(r.id, false)}>Dismiss</button>
            </div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Reported posts ({data.postReports.length})</h2>
        {data.postReports.length === 0 && <p className="muted">No reported posts.</p>}
        {data.postReports.map((r) => (
          <div key={r.id} className="row between" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", flexWrap: "nowrap" }}>
            <a href={`/p/${r.postId}`} className="row" style={{ flexWrap: "nowrap", minWidth: 0 }}>
              {r.slide.kind === "video" ? <VideoStill s={r.slide} className="thumb" /> : <img className="thumb" src={r.slide.url} alt="" />}
              <div style={{ minWidth: 0 }}><b>@{r.username}</b><div className="muted small ellipsis">{r.caption || "(no caption)"}</div><div className="small">{r.kind && r.kind !== "other" && <b style={{ color: "var(--bad)" }}>{({ copyright: "Copyright", privacy: "Privacy", unsafe: "Unsafe", wrong: "Wrong or unsafe how-to", clip: "Clip, meme or brainrot", fake: "Fake account", spam: "Spam or undisclosed ad" } as Record<string, string>)[r.kind]}: </b>}Reason: {r.reason || "(none given)"}</div></div>
            </a>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <button className="btn danger sm" onClick={() => resolvePost(r.id, true)}>Hide post</button>
              {r.kind === "wrong" && <button className="btn sm" onClick={() => resolvePost(r.id, false, true)}>Take off skill pages</button>}
              <button className="btn sm" onClick={() => resolvePost(r.id, false)}>Dismiss</button>
            </div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h2>Reported accounts ({data.userReports?.length ?? 0})</h2>
        {!data.userReports?.length && <p className="muted">No reported accounts.</p>}
        {data.userReports?.map((r) => (
          <div key={r.id} className="row between" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", flexWrap: "nowrap" }}>
            <a href={`/u/${r.username}`} style={{ minWidth: 0 }}>
              <b>@{r.username}</b> <span className="muted small">{r.name}</span>
              <div className="small"><b>{r.kind}</b>: {r.reason || "(no details)"} <span className="muted">· from @{r.reporter}</span></div>
            </a>
            {/^Album photo \/api\/board\/photos\/[A-Za-z0-9_-]+\/full/.test(r.reason) && <a className="btn sm" href={r.reason.split(" ")[2]} target="_blank" rel="noreferrer">See the photo</a>}
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <button className="btn danger sm" onClick={() => suspend(r.username, r.name, true)}>Suspend account</button>
              <button className="btn sm" onClick={() => resolveUser(r.id)}>Done</button>
            </div>
          </div>
        ))}
        {!!data.suspended?.length && <h3 style={{ marginTop: 16 }}>Suspended</h3>}
        {data.suspended?.map((x) => (
          <div key={x.username} className="row between" style={{ padding: "8px 0" }}>
            <span><b>@{x.username}</b> <span className="muted small">{x.name}</span></span>
            <button className="btn sm" onClick={() => suspend(x.username, x.name, false)}>Lift suspension</button>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="row between"><h2>All content ({data.total.toLocaleString("en-CA")})</h2><input style={{ maxWidth: 220 }} type="search" aria-label="Search all content" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <table>
          <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Tags · quality</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            {data.activities.map((a) => (
              <tr key={a.id}>
                <td><div className="row" style={{ flexWrap: "nowrap" }}>{a.media.url ? <img className="thumb" src={a.media.url} alt="" /> : <span className="thumb" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{a.media.emoji}</span>}<span>{a.title}{a.isDemo && <span className="muted small"> (demo)</span>}</span></div></td>
                <td>{CATEGORY_LABELS[a.category]}</td>
                <td>{a.status}</td>
                <td><MetaEditor a={a} onSave={saveMeta} compact /></td>
                <td>
                  {a.status === "published"
                    ? <button className="btn sm" onClick={() => setStatus(a.id, "hidden")}>Hide</button>
                    : <button className="btn dark sm" onClick={() => setStatus(a.id, "published")}>Publish</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.total > data.activities.length && <p className="muted small" style={{ marginTop: 10 }}>Showing {data.activities.length} of {data.total.toLocaleString("en-CA")}. Search to find a specific one.</p>}
      </div>
    </div>
  );
}

function MetaEditor({ a, onSave, compact }: { a: Activity; onSave: (id: string, tags: string, q: string) => void; compact?: boolean }) {
  const [tags, setTags] = useState(a.tags.join(", "));
  const [q, setQ] = useState(String(a.quality));
  return (
    <div className="row" style={{ flexWrap: compact ? "nowrap" : "wrap" }}>
      <input value={tags} onChange={(e) => setTags(e.target.value)} aria-label={`Tags for ${a.title}`} placeholder="tags, comma separated" style={{ padding: "6px 10px", fontSize: 12, minWidth: 140, borderRadius: 10 }} />
      <input value={q} onChange={(e) => setQ(e.target.value)} type="number" aria-label={`Quality of ${a.title}, 0 to 1`} min={0} max={1} step={0.1} style={{ padding: "6px 8px", fontSize: 12, width: 70, borderRadius: 10 }} title="Quality 0–1" />
      <button className="btn sm" onClick={() => onSave(a.id, tags, q)}>Save</button>
    </div>
  );
}
