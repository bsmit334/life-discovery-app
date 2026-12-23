"use client";
import Link from "next/link";
import { isCapped, searchHref, type SearchGroup, type SearchGroupId, type SearchHit } from "@/lib/searchKinds";
import HitRow from "./HitRow";

const FEW = 4;

/** Tabs for what a search found, with how many of each. */
export function SearchTabs({ q, kind, groups }: { q: string; kind: SearchGroupId | null; groups: SearchGroup[] }) {
  if (groups.length < 2) return null;
  return (
    <nav className="pills" aria-label="Kinds of results">
      <Link prefetch={false} replace href={searchHref(q)} className={`pill ${kind ? "" : "on"}`} aria-current={kind ? undefined : "page"}>Everything</Link>
      {groups.map((g) => <Link prefetch={false} replace key={g.id} href={searchHref(q, g.id)} className={`pill ${kind === g.id ? "on" : ""}`} aria-current={kind === g.id ? "page" : undefined}>{g.label} {g.hits.length}{isCapped(g) ? "+" : ""}</Link>)}
    </nav>
  );
}

export function TopResult({ hit }: { hit: SearchHit }) {
  return <section className="top-hit"><h2 className="section-title">Top result</h2><HitRow hit={hit} /></section>;
}

/** One kind of result: the best few, with a link to the rest. */
export function ResultGroup({ q, group, all }: { q: string; group: SearchGroup; all?: boolean }) {
  const shown = all ? group.hits : group.hits.slice(0, FEW);
  return (
    <section className="hit-group">
      <h2 className="section-title">{group.label}</h2>
      <div className="hit-list wide">{shown.map((h) => <HitRow key={h.key} hit={h} />)}</div>
      {shown.length < group.hits.length && <Link prefetch={false} href={searchHref(q, group.id)} className="btn sm">See all in {group.label.toLowerCase()}</Link>}
    </section>
  );
}
