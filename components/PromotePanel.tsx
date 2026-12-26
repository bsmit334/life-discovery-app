"use client";
import { cityToday } from "@/lib/dates";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { AD_PRODUCTS, priceLabel, type AdProductId } from "@/lib/adProducts";
import type { AdOrder } from "@/lib/promote";

const STATUS: Record<AdOrder["status"], string> = {
  pending_payment: "Waiting for payment",
  requested: "Requested, we'll be in touch",
  in_review: "Paid, being checked",
  active: "Live",
  rejected: "Not approved",
  cancelled: "Ended",
};

/** Business dashboard: buy a Sponsored spot, Pro or an event boost. Only shown when switched on. */
export default function PromotePanel({ listings, orders: initial, payments, notice }: { listings: { id: string; title: string }[]; orders: AdOrder[]; payments: boolean; notice?: string }) {
  const [orders, setOrders] = useState(initial);
  const [product, setProduct] = useState<AdProductId>(listings.length ? "sponsored" : "pro");
  const [activityId, setActivityId] = useState(listings[0]?.id ?? "");
  const [eventId, setEventId] = useState("");
  const [interests, setInterests] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(notice ?? "");
  const p = AD_PRODUCTS[product];
  const today = cityToday();

  async function buy() {
    setBusy(true); setMsg("");
    try {
      const r = await call<{ order: AdOrder; checkoutUrl?: string; requested?: boolean }>("/api/business/promote", { product, activityId, eventId, interests, startsOn, agree });
      if (r.checkoutUrl) { window.location.href = r.checkoutUrl; return; }
      setOrders([r.order, ...orders]);
      setMsg("Thanks. We got your request and will email you to set up payment. Nothing has been charged.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function billing() {
    try { window.location.href = (await call<{ url: string }>("/api/business/billing-portal", {})).url; } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="panel stack">
      <h3 style={{ margin: 0 }}>Promote on Lively</h3>
      <p className="muted small" style={{ margin: 0 }}>Paid spots are always labelled Sponsored and only shown to people whose interests match. You see totals (views, taps, saves), never who.</p>
      <div className="stack" role="radiogroup" aria-label="What to buy">
        {Object.values(AD_PRODUCTS).map((x) => (
          <label key={x.id} className="row small" style={{ alignItems: "flex-start" }}>
            <input type="radio" name="ad-product" checked={product === x.id} onChange={() => setProduct(x.id)} disabled={x.needs === "listing" && !listings.length} />
            <span><b>{x.name}</b> · {priceLabel(x)}<span className="muted" style={{ display: "block" }}>{x.blurb}</span></span>
          </label>
        ))}
      </div>
      {p.needs === "listing" && (listings.length
        ? <select value={activityId} onChange={(e) => setActivityId(e.target.value)} aria-label="Listing">{listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
        : <p className="muted small" style={{ margin: 0 }}>Claim your listing first.</p>)}
      {p.needs === "event" && <input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Link to your event on Lively (from What's on)" aria-label="Event link" />}
      {p.needs === "listing" && (
        <>
          <input value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Who should see it? Interests, comma separated (optional)" aria-label="Interests" />
          <div><label htmlFor="promo-start">Start (optional)</label><input id="promo-start" type="date" min={today} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} /></div>
        </>
      )}
      <label className="row small" style={{ alignItems: "flex-start" }}>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I agree to the <Link href="/advertisers" className="linkish" target="_blank">advertiser agreement</Link>. What my ad says is true, and Lively checks every ad before it goes live.</span>
      </label>
      <div className="row">
        <button className="btn primary" disabled={busy || !agree || (p.needs === "listing" && !activityId) || (p.needs === "event" && !eventId.trim())} onClick={buy}>
          {busy ? "One moment..." : payments ? `Continue to payment (${priceLabel(p)})` : `Request ${p.name}`}
        </button>
        {orders.some((o) => o.hasBilling) && <button className="btn" onClick={billing}>Receipts and billing</button>}
      </div>
      {!payments && <p className="muted small" style={{ margin: 0 }}>Card payments aren&apos;t set up yet. Send a request and we&apos;ll follow up by email.</p>}
      {msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
      {orders.length > 0 && (
        <div className="stack">
          {orders.map((o) => (
            <div key={o.id} className="list-row small" style={{ justifyContent: "space-between" }}>
              <span>{AD_PRODUCTS[o.product]?.name}{o.activityTitle ? ` · ${o.activityTitle}` : o.eventTitle ? ` · ${o.eventTitle}` : ""}</span>
              <span className="pill static">{STATUS[o.status]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
