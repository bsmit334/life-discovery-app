"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PinGrid from "./PinGrid";
import type { Recommendation } from "@/lib/recommend";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export default function Discover({ recs, q, cat }: { recs: Recommendation[]; q: string; cat: Category | "all" }) {
  const router = useRouter();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = recs.filter((r) => {
    const a = r.activity;
    if (cat !== "all" && a.category !== cat) return false;
    if (!terms.length) return true;
    const hay = `${a.title} ${a.summary} ${a.tags.join(" ")} ${CATEGORY_LABELS[a.category]} ${a.location ?? ""}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  const go = (c: Category | "all") => router.push(`/discover?${new URLSearchParams({ ...(q ? { q } : {}), ...(c !== "all" ? { cat: c } : {}) })}`);

  return (
    <>
      <div className="pills">
        <button className={`pill ${cat === "all" ? "on" : ""}`} onClick={() => go("all")}>For you</button>
        {CATEGORIES.map((c) => <button key={c} className={`pill ${cat === c ? "on" : ""}`} onClick={() => go(c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>
      {q && <p className="muted" style={{ margin: "4px 4px 14px" }}>{shown.length} result{shown.length === 1 ? "" : "s"} for “{q}” · <Link href="/discover" style={{ textDecoration: "underline" }}>clear</Link></p>}
      <PinGrid
        recs={shown}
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
