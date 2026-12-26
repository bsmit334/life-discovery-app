"use client";
import { cityToday } from "@/lib/dates";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { ReferralStats } from "@/lib/affiliateServer";
import type { Placement } from "@/lib/placements";
import type { FlagKey } from "@/lib/flags";
import { PROGRAMS } from "@/lib/affiliate";
import type { LivelyPick } from "@/lib/picks";
import type { AdOrder } from "@/lib/promote";
import { AD_PRODUCTS } from "@/lib/adProducts";

type Data = {
  flags: Record<FlagKey, boolean>;
  referrals: ReferralStats;
  placements: { available: boolean; placements: Placement[] };
  subs: { available: boolean; subs: { userId: string; email: string; plan: string; status: string; endsAt: string | null }[] };
  picks: { available: boolean; picks: LivelyPick[] };
  orders: { available: boolean; orders: AdOrder[] };
  claims: { available: boolean; rows: { month: string; business: string; activityId: string; claims: number; redeemed: number; owedCents: number }[] };
  stripe: boolean;
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const FLAG_TEXT: Record<FlagKey, string> = {
  featured_placements: "Sponsored placements (Home, Explore, Reels)",
  business_pro: "Business Pro plan",
  lively_picks: "Lively Picks (free editorial cards)",
  first_timer_offers: "First-timer offers with claim codes",
  business_promote: "Promote page with checkout for businesses",
  hide_website_photos: "Hide photos from businesses' own websites",
  open_reels: "Let new accounts into Reels without a first check",
};

/** Admin > Revenue: referral link taps and income, featured placements, and the Pro plan. */
export default function RevenuePanel({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const today = cityToday();
  const inMonth = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const [pl, setPl] = useState({ activityId: "", postId: "", advertiser: "", surfaces: ["home", "explore"] as string[], interests: "", city: "", startsOn: today, endsOn: inMonth, fee: "", notes: "" });
  const [pay, setPay] = useState({ program: "ticketmaster", month: today.slice(0, 7), amount: "", note: "" });
  const [plan, setPlan] = useState({ email: "", plan: "pro", months: 3 });
  const [pk, setPk] = useState({ activityId: "", city: "", note: "", startsOn: "", endsOn: "" });
  const [review, setReview] = useState<Record<string, string>>({});

  async function act(payload: Record<string, unknown>, done?: string) {
    setErr(""); setMsg("");
    try {
      setData(await call<Data>("/api/admin/revenue", payload));
      if (done) setMsg(done);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function addPayout() {
    setErr(""); setMsg("");
    try {
      const referrals = await call<ReferralStats>("/api/admin/referrals", pay);
      setData({ ...data, referrals });
      setPay({ ...pay, amount: "", note: "" });
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const r = data.referrals;
  const toggleSurface = (s: string) => setPl({ ...pl, surfaces: pl.surfaces.includes(s) ? pl.surfaces.filter((x) => x !== s) : [...pl.surfaces, s] });

  return (
    <div className="panel stack">
      <h2 style={{ margin: 0 }}>Revenue</h2>
      {!r.available && <p className="notice">Switches on after running supabase/014_monetization.sql in Supabase.</p>}

      <h3 style={{ margin: 0 }}>Referral links (last {r.days} days)</h3>
      <div className="row">
        <div className="stat"><b>{r.totalClicks.toLocaleString()}</b><span className="muted small">paid-link taps</span></div>
        <div className="stat"><b>{money(r.estCents)}</b><span className="muted small">rough estimate</span></div>
        <div className="stat"><b>{money(r.paidCents)}</b><span className="muted small">paid out (all time, entered below)</span></div>
      </div>
      <p className="muted small" style={{ margin: 0 }}>The estimate is taps times a typical amount per tap. Real earnings are in each network's dashboard; enter payouts below to track them here.</p>
      <div className="table-wrap">
        <table className="small" style={{ width: "100%" }}>
          <thead><tr><th align="left">Program</th><th align="left">Status</th><th align="right">Taps</th><th align="right">Est.</th><th align="right">Paid</th></tr></thead>
          <tbody>
            {r.programs.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><div className="muted">{p.network}</div></td>
                <td>{p.active ? <span style={{ color: "var(--good)", fontWeight: 600 }}>Live</span> : <details><summary className="muted" style={{ cursor: "pointer" }}>Not set up</summary><div className="muted" style={{ maxWidth: 360 }}>1. Apply: <a className="linkish" href={p.signup} target="_blank" rel="noopener noreferrer">{p.signup.replace(/^https:\/\//, "")}</a><br />2. In Vercel, add <code>{p.env}</code>. {p.setup}<br />3. Redeploy. {p.terms}</div></details>}</td>
                <td align="right">{p.clicks}</td>
                <td align="right">{money(p.estCents)}</td>
                <td align="right">{money(p.paidCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.bySource.length > 0 && <p className="small muted" style={{ margin: 0 }}>Where taps came from: {r.bySource.map((s) => `${s.src} ${s.clicks}`).join(" · ")}</p>}
      <details>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Record a payout</summary>
        <div className="row" style={{ marginTop: 8 }}>
          <select value={pay.program} onChange={(e) => setPay({ ...pay, program: e.target.value })} aria-label="Program">{PROGRAMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <input value={pay.month} onChange={(e) => setPay({ ...pay, month: e.target.value })} placeholder="2027-01" aria-label="Month" style={{ width: 100 }} />
          <input value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="Amount ($)" aria-label="Amount" style={{ width: 110 }} />
          <input value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="Note" aria-label="Note" />
          <button className="btn sm" onClick={addPayout}>Add</button>
        </div>
        {r.payouts.map((p) => <div key={p.id} className="small">{p.month} · {PROGRAMS.find((x) => x.id === p.program)?.name ?? p.program} · {money(p.amountCents)} {p.note && <span className="muted">({p.note})</span>}</div>)}
      </details>

      <h3 style={{ margin: "12px 0 0" }}>Switches</h3>
      <p className="muted small" style={{ margin: 0 }}>Built but off. While the business switches are off, nobody sees Sponsored cards or Lively Picks and businesses see "coming soon". The photo switch covers places and events; free Wikimedia and stock photos stay.</p>
      {(Object.keys(FLAG_TEXT) as FlagKey[]).map((k) => (
        <label key={k} className="row" style={{ justifyContent: "space-between" }}>
          <span>{FLAG_TEXT[k]}</span>
          <button className={`btn sm ${data.flags[k] ? "dark" : ""}`} onClick={() => act({ action: "flag", key: k, enabled: !data.flags[k] })}>{data.flags[k] ? "On: turn off" : "Off: turn on"}</button>
        </label>
      ))}

      <h3 style={{ margin: "12px 0 0" }}>Ad orders</h3>
      <p className="muted small" style={{ margin: 0 }}>
        {data.stripe ? "Card payments are connected. Paid orders wait here for a quick check before going live." : "Card payments aren't connected (no STRIPE_SECRET_KEY), so businesses can only send requests. Approve one after they pay you another way."}
        {" "}Rejecting a paid order does not refund it: refund it in Stripe.
      </p>
      {!data.orders.available && <p className="muted small">Needs database update 026.</p>}
      {data.orders.available && data.orders.orders.length === 0 && <p className="muted small">No orders yet.</p>}
      {data.orders.orders.map((o) => (
        <div key={o.id} className="dash-listing small">
          <div className="row between">
            <span><b>{AD_PRODUCTS[o.product]?.name}</b> · {money(o.amountCents)}{o.billing === "month" ? "/mo" : ""} · {o.email} <span className="pill static">{o.status}</span></span>
            {(o.status === "in_review" || o.status === "requested") && (
              <span className="row">
                <button className="btn sm dark" onClick={() => act({ action: "order-review", id: o.id, approve: true, note: review[o.id] ?? "" }, "Order is live.")}>Approve</button>
                <button className="btn sm" onClick={() => act({ action: "order-review", id: o.id, approve: false, note: review[o.id] ?? "" }, "Order rejected.")}>Reject</button>
              </span>
            )}
            {o.status === "active" && <button className="btn sm" onClick={() => act({ action: "order-end", id: o.id }, "Order ended.")}>End</button>}
          </div>
          <div className="muted">
            {o.activityId && <Link className="linkish" href={`/activity/${o.activityId}`}>{o.activityTitle ?? o.activityId}</Link>}
            {o.eventId && <Link className="linkish" href={`/events/${o.eventId}`}>{o.eventTitle ?? o.eventId}</Link>}
            {o.interests.length ? ` · for ${o.interests.join(", ")}` : ""}{o.startsOn ? ` · from ${o.startsOn}` : ""} · {o.createdAt.slice(0, 10)}
          </div>
          {o.note && <div className="muted">"{o.note}"</div>}
          {(o.status === "in_review" || o.status === "requested") && <input value={review[o.id] ?? ""} onChange={(e) => setReview({ ...review, [o.id]: e.target.value })} placeholder="Note to keep with the order (optional)" aria-label="Review note" />}
        </div>
      ))}

      <h3 style={{ margin: "12px 0 0" }}>Lively Picks</h3>
      <p className="muted small" style={{ margin: 0 }}>Free cards you choose, labelled "Lively Pick", about 2 in 10 cards in Home and Explore. Never sell these: paid spots must be Sponsored.</p>
      {data.picks.picks.map((x) => (
        <div key={x.id} className="row between small">
          <span><Link className="linkish" href={`/activity/${x.activityId}`}>{x.activityTitle ?? x.activityId}</Link>{x.note ? ` · "${x.note}"` : ""}{x.city ? ` · ${x.city}` : ""}{x.endsOn ? ` · until ${x.endsOn}` : ""}</span>
          <button className="btn sm" onClick={() => act({ action: "pick-remove", id: x.id })}>Remove</button>
        </div>
      ))}
      <div className="row">
        <input value={pk.activityId} onChange={(e) => setPk({ ...pk, activityId: e.target.value })} placeholder="Listing id or /activity/ link" aria-label="Listing" />
        <input value={pk.note} onChange={(e) => setPk({ ...pk, note: e.target.value })} maxLength={120} placeholder="Why (e.g. New this month)" aria-label="Note" />
        <select value={pk.city} onChange={(e) => setPk({ ...pk, city: e.target.value })} aria-label="City"><option value="">Any city</option><option value="london">London</option><option value="toronto">Toronto</option></select>
        <input type="date" value={pk.endsOn} onChange={(e) => setPk({ ...pk, endsOn: e.target.value })} aria-label="Ends" />
        <button className="btn sm" onClick={async () => { await act({ action: "pick", pick: pk }, "Pick added."); setPk({ activityId: "", city: "", note: "", startsOn: "", endsOn: "" }); }}>Add pick</button>
      </div>

      <h3 style={{ margin: "12px 0 0" }}>First-timer offer claims</h3>
      <p className="muted small" style={{ margin: 0 }}>What to bill each business per month ($3 a claim). Send these as invoices until card billing is set up.</p>
      {data.claims.rows.length === 0 && <p className="muted small">No claims yet.</p>}
      {data.claims.rows.map((c) => <div key={c.month + c.activityId} className="small">{c.month} · <Link className="linkish" href={`/activity/${c.activityId}`}>{c.business}</Link> · {c.claims} claimed, {c.redeemed} used · {money(c.owedCents)}</div>)}

      <h3 style={{ margin: "12px 0 0" }}>Sponsored placements</h3>
      <p className="muted small" style={{ margin: 0 }}>Labelled "Sponsored", at most about 1 card in 10, only shown to people whose interests match. Leave interests empty to match the listing's own category. Reels need a post id.</p>
      {data.placements.placements.length === 0 && <p className="muted small">No placements yet.</p>}
      {data.placements.placements.map((p) => (
        <div key={p.id} className="dash-listing small">
          <div className="row between">
            <span><b>{p.advertiser}</b> · {p.activityId && <Link className="linkish" href={`/activity/${p.activityId}`}>{p.activityTitle ?? p.activityId}</Link>} <span className="pill static">{p.status}</span></span>
            <span className="row">
              {p.status !== "active" && p.status !== "ended" && <button className="btn sm" onClick={() => act({ action: "placement-status", id: p.id, status: "active" })}>Run</button>}
              {p.status === "active" && <button className="btn sm" onClick={() => act({ action: "placement-status", id: p.id, status: "paused" })}>Pause</button>}
              {p.status !== "ended" && <button className="btn sm" onClick={() => act({ action: "placement-status", id: p.id, status: "ended" })}>End</button>}
            </span>
          </div>
          <div className="muted">{p.startsOn} to {p.endsOn} · {p.surfaces.join(", ")}{p.interests.length ? ` · for ${p.interests.join(", ")}` : ""}{p.city ? ` · ${p.city}` : ""} · {money(p.feeCents)}/mo · {p.impressions ?? 0} seen, {p.clicks ?? 0} taps{p.impressions ? ` (${(((p.clicks ?? 0) / p.impressions) * 100).toFixed(1)}%)` : ""}</div>
          {p.notes && <div className="muted">"{p.notes}"</div>}
        </div>
      ))}
      <details>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>New placement</summary>
        <div className="stack" style={{ marginTop: 8 }}>
          <input value={pl.activityId} onChange={(e) => setPl({ ...pl, activityId: e.target.value })} placeholder="Listing id (from /activity/<id>)" aria-label="Listing id" />
          <input value={pl.advertiser} onChange={(e) => setPl({ ...pl, advertiser: e.target.value })} placeholder="Business name (optional)" aria-label="Business" />
          <div className="row">
            {["home", "explore", "reels"].map((s) => <label key={s} className="row small"><input type="checkbox" checked={pl.surfaces.includes(s)} onChange={() => toggleSurface(s)} />{s}</label>)}
          </div>
          {pl.surfaces.includes("reels") && <input value={pl.postId} onChange={(e) => setPl({ ...pl, postId: e.target.value })} placeholder="Post id for Reels (from /p/<id>)" aria-label="Post id" />}
          <input value={pl.interests} onChange={(e) => setPl({ ...pl, interests: e.target.value })} placeholder="Interests, comma separated (e.g. food, coffee). Empty = listing's category" aria-label="Interests" />
          <div className="row">
            <select value={pl.city} onChange={(e) => setPl({ ...pl, city: e.target.value })} aria-label="City"><option value="">Any city</option><option value="london">London</option><option value="toronto">Toronto</option></select>
            <input type="date" value={pl.startsOn} onChange={(e) => setPl({ ...pl, startsOn: e.target.value })} aria-label="Starts" />
            <input type="date" value={pl.endsOn} onChange={(e) => setPl({ ...pl, endsOn: e.target.value })} aria-label="Ends" />
            <input value={pl.fee} onChange={(e) => setPl({ ...pl, fee: e.target.value })} placeholder="Monthly fee ($)" aria-label="Fee" style={{ width: 130 }} />
          </div>
          <input value={pl.notes} onChange={(e) => setPl({ ...pl, notes: e.target.value })} placeholder="Notes (contract, contact)" aria-label="Notes" />
          <button className="btn primary sm" onClick={() => act({ action: "placement", placement: { ...pl, interests: pl.interests.split(",").map((s) => s.trim()).filter(Boolean) } }, "Placement saved.")}>Save placement</button>
        </div>
      </details>

      <h3 style={{ margin: "12px 0 0" }}>Business Pro</h3>
      <p className="muted small" style={{ margin: 0 }}>No billing is connected, so nobody can be charged. You can give an account Pro by hand to test it (it only takes effect while the Pro switch is on).</p>
      <div className="row">
        <input value={plan.email} onChange={(e) => setPlan({ ...plan, email: e.target.value })} placeholder="Business account email" aria-label="Email" />
        <select value={plan.plan} onChange={(e) => setPlan({ ...plan, plan: e.target.value })} aria-label="Plan"><option value="pro">Pro</option><option value="free">Free</option></select>
        <input type="number" min={0} max={24} value={plan.months} onChange={(e) => setPlan({ ...plan, months: Number(e.target.value) })} aria-label="Months" style={{ width: 70 }} />
        <span className="muted small">months (0 = no end)</span>
        <button className="btn sm" onClick={() => act({ action: "plan", ...plan }, "Plan saved.")}>Save</button>
      </div>
      {data.subs.subs.map((s) => <div key={s.userId} className="small">{s.email} · {s.plan} ({s.status}){s.endsAt ? ` until ${s.endsAt.slice(0, 10)}` : ""}</div>)}

      {err && <p className="error">{err}</p>}
      {msg && <p className="muted small">{msg}</p>}
    </div>
  );
}
