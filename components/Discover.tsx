"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fmtKm, km, locate } from "@/lib/geo";
import { CITIES, type CityId } from "@/lib/cities";
import PinGrid from "./PinGrid";
import StoryRow from "./StoryRow";
import Avatar from "./Avatar";
import { RatingBadge } from "./Stars";
import Icon from "./Icon";
import type { Recommendation } from "@/lib/recommend";
import { CATEGORIES, CATEGORY_LABELS, type Category, type Profile } from "@/lib/types";

export interface TopRatedItem { id: string; title: string; photo?: string; sub: string; avg: number; count: number }

export default function Discover({ recs, q, cat, accounts = [], city = "london", top = [] }: { recs: Recommendation[]; q: string; cat: Category | "all"; accounts?: (Profile & { followers: number })[]; city?: CityId; top?: TopRatedItem[] }) {
  const router = useRouter();
  const [near, setNear] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [radius, setRadius] = useState(10);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const saved = sessionStorage.getItem("near");
    if (saved) setNear(JSON.parse(saved));
  }, []);
  const setNearAndSave = (v: typeof near) => {
    setNear(v);
    if (v) sessionStorage.setItem("near", JSON.stringify(v));
    else sessionStorage.removeItem("near");
  };
  async function nearMe() {
    if (near) return setNearAndSave(null);
    setAsking(true);
    const here = await locate();
    setAsking(false);
    setNearAndSave(here ? { ...here, label: "you" } : { ...CITIES[city].center, label: CITIES[city].centerLabel });
  }
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = recs.filter((r) => {
    const a = r.activity;
    if (cat !== "all" && a.category !== cat) return false;
    if (!terms.length) return true;
    const hay = `${a.title} ${a.summary} ${a.tags.join(" ")} ${CATEGORY_LABELS[a.category]} ${a.location ?? ""}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  const located = near
    ? shown
        .filter((r) => r.activity.lat != null && r.activity.lng != null)
        .map((r) => ({ r, d: km(near, { lat: r.activity.lat!, lng: r.activity.lng! }) }))
        .filter((x) => x.d <= radius)
        .sort((a, b) => a.d - b.d)
        .map(({ r, d }) => ({ ...r, reasons: [`${fmtKm(d)}${r.activity.address ? ` · ${r.activity.address}` : ""}`, ...r.reasons] }))
    : shown;
  const go = (c: Category | "all") => router.push(`/discover?${new URLSearchParams({ ...(q ? { q } : {}), ...(c !== "all" ? { cat: c } : {}) })}`);

  return (
    <>
      <StoryRow />
      <div className="pills">
        <button className={`pill ${near ? "on" : ""}`} onClick={nearMe} disabled={asking}>{asking ? "Finding you…" : "Near me"}</button>
        <button className={`pill ${cat === "all" ? "on" : ""}`} onClick={() => go("all")}>For you</button>
        {CATEGORIES.map((c) => <button key={c} className={`pill ${cat === c ? "on" : ""}`} onClick={() => go(c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>
      {accounts.length > 0 && (
        <section style={{ margin: "4px 0 18px" }}>
          <h2 className="section-title" style={{ margin: "6px 4px 10px" }}>Accounts</h2>
          <div className="accounts-shelf">
            {accounts.map((a) => (
              <Link key={a.id} href={`/u/${a.username}`} className="account-card">
                <Avatar p={a} size={64} />
                <b className="ellipsis">{a.username}</b>
                <span className="muted small ellipsis">{a.accountType === "business" ? "Business" : a.name}</span>
                <span className="muted small">{a.followers} follower{a.followers === 1 ? "" : "s"}</span>
              </Link>
            ))}
          </div>
          <h2 className="section-title" style={{ margin: "18px 4px 6px" }}>Ideas</h2>
        </section>
      )}
      {near && (
        <div className="row" style={{ margin: "0 4px 12px" }}>
          <span className="muted small">Real places within</span>
          {[2, 5, 10, 25].map((r) => <button key={r} className={`chip ${radius === r ? "on" : ""}`} onClick={() => setRadius(r)}>{r} km</button>)}
          <span className="muted small">of {near.label}</span>
          {near.label !== "you" && <span className="muted small">(location off, so we used downtown)</span>}
        </div>
      )}
      {cat === "all" && !q && !near && (
        <section className="top-rated">
          <div className="row between" style={{ margin: "4px 4px 10px" }}>
            <h2 className="section-title" style={{ margin: 0 }}>{top.length ? "Top rated by members" : "Know a great spot?"}</h2>
            <Link href="/add" className="btn sm"><Icon name="plus" size={16} /> Add a place</Link>
          </div>
          {top.length > 0 ? (
            <div className="place-row">
              {top.map((t) => (
                <Link key={t.id} href={`/activity/${t.id}#ratings`} className="place-chip">
                  {t.photo ? <img src={t.photo} alt="" loading="lazy" /> : <span className="chip-fallback" />}
                  <span>
                    <b className="ellipsis">{t.title}</b>
                    <RatingBadge avg={t.avg} count={t.count} size={12} />
                    <span className="muted small ellipsis">{t.sub}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted small" style={{ margin: "0 4px 14px" }}>Add places, activities and skills you love, and rate what you've tried with stars. The best rated show up here.</p>
          )}
        </section>
      )}
      {q && <p className="muted" style={{ margin: "4px 4px 14px" }}>{shown.length} result{shown.length === 1 ? "" : "s"} for “{q}” · <Link href="/discover" style={{ textDecoration: "underline" }}>clear</Link></p>}
      <PinGrid
        recs={located}
        empty={
          <div className="center" style={{ padding: "60px 20px" }}>
            <h2>Nothing here yet</h2>
            <p className="muted">Try another topic or search. New things get added as local partners join.</p>
            <Link href="/board" className="btn dark">Open my Life Board</Link>
          </div>
        }
      />
    </>
  );
}
