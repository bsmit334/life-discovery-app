"use client";
import { cityToday } from "@/lib/dates";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call, uploadFile } from "@/lib/client";
import type { Deal, ListingStats } from "@/lib/business";
import { takePhotos } from "@/lib/postMedia";

type Clip = { id: string; kind: "image" | "video"; url: string };

function Stat({ n, label }: { n: number; label: string }) {
  return <div className="stat"><b>{n.toLocaleString()}</b><span className="muted small">{label}</span></div>;
}

/** One listing the business manages: numbers, deals and clips. */
export function ListingPanel({ activity, stats, deals: initialDeals, clips: initialClips, uploads, offers = false }: { activity: { id: string; title: string; address?: string }; stats: ListingStats; deals: Deal[]; clips: Clip[]; uploads: boolean; offers?: boolean }) {
  const [deals, setDeals] = useState(initialDeals);
  const [clips, setClips] = useState(initialClips);
  const [deal, setDeal] = useState({ title: "", detail: "", url: "", endsOn: "", firstTimer: false });
  const [code, setCode] = useState("");
  const [redeemMsg, setRedeemMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [caption, setCaption] = useState("");
  const [rights, setRights] = useState(false);
  const today = cityToday();

  async function addDeal() {
    setErr("");
    try {
      const d = await call<Deal>("/api/business/deals", { activityId: activity.id, ...deal });
      setDeals([d, ...deals]);
      setDeal({ title: "", detail: "", url: "", endsOn: "", firstTimer: false });
      setAdding(false);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  /** One clip, or up to 10 photos shared together as one post. */
  async function upload(picked: File[]) {
    if (!picked.length) return;
    setErr("");
    if (picked.length > 1 && picked.some((f) => f.type.startsWith("video/"))) return setErr("Share one clip on its own, or up to 10 photos together.");
    const { keep: files, note } = takePhotos(0, picked);
    if (files.some((f) => f.size > 50 * 1024 * 1024)) return setErr("Each file can be up to 50 MB. Try a shorter clip.");
    try {
      setProgress(0);
      const slides: { path: string }[] = [];
      for (let n = 0; n < files.length; n++) {
        const up = await uploadFile(files[n], (pct) => setProgress(Math.round(((n + pct / 100) / files.length) * 100)));
        slides.push({ path: up.path });
      }
      const p = await call<{ id: string; mediaKind: "image" | "video"; mediaUrl: string }>("/api/posts", { path: slides[0].path, slides, caption, activityId: activity.id, rightsConfirmed: rights });
      setClips([{ id: p.id, kind: p.mediaKind, url: p.mediaUrl }, ...clips]);
      setCaption("");
      setErr(note);
    } catch (e) {
      setErr((e as Error).message);
    }
    setProgress(null);
  }

  return (
    <div className="panel stack">
      <div className="row between">
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0 }}>{activity.title}</h2>
          {activity.address && <span className="muted small">{activity.address}</span>}
        </div>
        <Link href={`/activity/${activity.id}`} className="btn sm">View listing</Link>
      </div>
      <div className="stats">
        <Stat n={stats.views7} label="views, last 7 days" />
        <Stat n={stats.views30} label="views, last 30 days" />
        <Stat n={stats.saves30} label="saves, 30 days" />
        <Stat n={stats.plans30} label="planned it, 30 days" />
        <Stat n={stats.taps30} label="website, booking or directions taps" />
        <Stat n={stats.likes} label={`likes on ${stats.posts} posts`} />
      </div>

      <div>
        <h3>Deals</h3>
        {deals.length === 0 && !adding && <p className="muted small">Post an offer for Lively members, like a free first class or 2-for-1 on Tuesdays. It shows at the top of your listing.</p>}
        {deals.map((d) => {
          const ended = !!d.endsOn && d.endsOn < today;
          return (
            <div key={d.id} className="deal-box row between" style={{ marginBottom: 8, opacity: ended ? 0.6 : 1 }}>
              <span style={{ minWidth: 0 }}><b>{d.title}</b>{d.detail && <span className="small" style={{ display: "block" }}>{d.detail}</span>}<span className="muted small">{ended ? "Ended" : d.endsOn ? `Until ${d.endsOn}` : "No end date"}{d.firstTimer && ` · First-timer offer: ${d.claims ?? 0} claimed, ${d.redeemed ?? 0} used`}</span></span>
              <button className="btn sm" onClick={async () => { await call(`/api/business/deals/${d.id}`, undefined, "DELETE"); setDeals(deals.filter((x) => x.id !== d.id)); }}>{ended ? "Remove" : "End deal"}</button>
            </div>
          );
        })}
        {adding ? (
          <div className="stack">
            <input placeholder="Deal, e.g. First class free for new students" value={deal.title} maxLength={80} onChange={(e) => setDeal({ ...deal, title: e.target.value })} />
            <input placeholder="Details (optional), e.g. Mention Lively at the front desk" value={deal.detail} maxLength={400} onChange={(e) => setDeal({ ...deal, detail: e.target.value })} />
            <input placeholder="Link (optional), https://" value={deal.url} onChange={(e) => setDeal({ ...deal, url: e.target.value })} />
            <div><label htmlFor={`end-${activity.id}`}>Ends (optional)</label><input id={`end-${activity.id}`} type="date" min={today} value={deal.endsOn} onChange={(e) => setDeal({ ...deal, endsOn: e.target.value })} /></div>
            {offers && (
              <label className="row small" style={{ alignItems: "flex-start" }}>
                <input type="checkbox" checked={deal.firstTimer} onChange={(e) => setDeal({ ...deal, firstTimer: e.target.checked })} />
                <span>First-timer offer: members tap Claim and get a code to show you. Lively charges $3 per claim, billed monthly.</span>
              </label>
            )}
            <div className="row"><button className="btn primary" disabled={!deal.title.trim()} onClick={addDeal}>Post deal</button><button className="btn" onClick={() => setAdding(false)}>Cancel</button></div>
          </div>
        ) : (
          <button className="btn" onClick={() => setAdding(true)}>Add a deal</button>
        )}
        {offers && deals.some((d) => d.firstTimer) && (
          <div className="row" style={{ marginTop: 10 }}>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} placeholder="Customer's code" aria-label="Customer's offer code" style={{ width: 150, letterSpacing: 2 }} />
            <button className="btn sm" disabled={code.trim().length < 6} onClick={async () => {
              setRedeemMsg("");
              try {
                const r = await call<{ title: string; alreadyUsed: boolean }>("/api/business/offers", { activityId: activity.id, code });
                setRedeemMsg(r.alreadyUsed ? `Already used: ${r.title}` : `Good to go: ${r.title}`);
                setCode("");
              } catch (e) { setRedeemMsg((e as Error).message); }
            }}>Check code</button>
            {redeemMsg && <span className="small">{redeemMsg}</span>}
          </div>
        )}
      </div>

      <div>
        <h3>Clips and photos</h3>
        <p className="muted small">Short vertical videos of what a first visit looks like work best. They show on your listing and in Reels.</p>
        {clips.length > 0 && (
          <div className="post-strip" style={{ marginBottom: 10 }}>
            {clips.map((c) => (
              <Link key={c.id} href={`/p/${c.id}`} className="tile">{c.kind === "video" ? <video src={`${c.url}#t=0.1`} muted playsInline preload="metadata" /> : <img src={c.url} alt="" loading="lazy" />}</Link>
            ))}
          </div>
        )}
        {uploads ? (
          <div className="stack">
            <input placeholder="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} />
            <label className="row" style={{ fontWeight: 400, flexWrap: "nowrap", alignItems: "flex-start", margin: 0 }}>
              <input type="checkbox" style={{ width: "auto" }} checked={rights} onChange={(e) => setRights(e.target.checked)} />
              <span className="small">We made this or have permission to use it, including any music, and anyone shown agreed.</span>
            </label>
            <label className="btn dark" style={{ margin: 0, alignSelf: "flex-start", opacity: rights ? 1 : 0.5 }}>
              {progress === null ? "Upload a clip or photos" : `Uploading ${progress}%`}
              <input type="file" accept="image/*,video/*" multiple hidden disabled={progress !== null || !rights} onChange={(e) => { const picked = [...(e.target.files ?? [])]; e.target.value = ""; upload(picked); }} />
            </label>
            <p className="muted small" style={{ margin: 0 }}>Pick up to 10 photos to share together, or one clip. Up to 50 MB each.</p>
          </div>
        ) : (
          <p className="notice">Uploads switch on once the site's storage keys are added.</p>
        )}
      </div>
      {err && <p className="error">{err}</p>}
    </div>
  );
}

type Place = { id: string; title: string; address?: string };

/** Find your place and ask to manage it. An admin confirms before anything changes. */
export function ClaimForm({ prefill, username }: { prefill: Place | null; username: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(prefill);
  const [f, setF] = useState({ businessName: prefill?.title ?? "", roleTitle: "", contactEmail: "", phone: "", note: "", confirm: false });
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    const t = setTimeout(() => fetch(`/api/business/claims?q=${encodeURIComponent(q)}`).then((r) => r.json()).then((j) => setResults(Array.isArray(j) ? j : [])).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);

  if (sent) return <div className="panel"><h3>Thanks, we got your claim</h3><p className="muted">Next, prove it&apos;s yours. It takes a few minutes if you can edit your website.</p><a href="#prove" className="btn primary">See how</a></div>;

  return (
    <div className="panel stack" id="claim">
      <h2>Claim your location</h2>
      {!place ? (
        <>
          <p className="muted small">Lively already lists many local places. Find yours to make this account its official one.</p>
          <input placeholder="Search your business name or street" value={q} onChange={(e) => setQ(e.target.value)} />
          {results.map((r) => (
            <button key={r.id} className="list-row btn block" style={{ justifyContent: "flex-start", borderRadius: 16, textAlign: "left" }} onClick={() => { setPlace(r); setF({ ...f, businessName: r.title }); }}>
              <span style={{ minWidth: 0 }}><b className="ellipsis">{r.title}</b><span className="muted small ellipsis">{r.address}</span></span>
            </button>
          ))}
          {q.trim().length >= 2 && !results.length && <p className="muted small">No unclaimed listing matches. Submit a new activity below instead.</p>}
        </>
      ) : (
        <>
          <div className="list-row" style={{ justifyContent: "space-between", padding: 0 }}>
            <span style={{ minWidth: 0 }}><b className="ellipsis">{place.title}</b><span className="muted small ellipsis">{place.address}</span></span>
            <button className="btn sm" onClick={() => setPlace(null)}>Change</button>
          </div>
          <div className="field"><label htmlFor="cb">Business name</label><input id="cb" value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} /></div>
          <div className="field"><label htmlFor="cr">Your role</label><input id="cr" placeholder="e.g. Owner, manager" value={f.roleTitle} onChange={(e) => setF({ ...f, roleTitle: e.target.value })} /></div>
          <div className="field"><label htmlFor="ce">Work email</label><input id="ce" type="email" placeholder="An address at your business's website domain is fastest" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} /></div>
          <div className="field"><label htmlFor="cp">Phone (optional)</label><input id="cp" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div className="field"><label htmlFor="cn">Anything that helps us check (optional)</label><textarea id="cn" placeholder="e.g. I'm listed on the About page of our website" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
          <label className="row" style={{ fontWeight: 400, flexWrap: "nowrap", alignItems: "flex-start" }}>
            <input type="checkbox" style={{ width: "auto" }} checked={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.checked })} />
            I own or work for this business and I'm allowed to represent it.
          </label>
          <p className="notice">If we approve this, <b>@{username}</b> becomes the official account for {place.title}. It turns into a business account, so its profile and all its posts can be seen by anyone, even without logging in. If this is your personal account, make a separate one for the business first.</p>
          {err && <p className="error">{err}</p>}
          <button className="btn primary" onClick={async () => {
            setErr("");
            try {
              await call("/api/business/claims", { activityId: place.id, ...f });
              setSent(true);
              router.refresh();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}>Send claim</button>
        </>
      )}
    </div>
  );
}
