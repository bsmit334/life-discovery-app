"use client";
import Link from "next/link";
import { searchHref, type SearchGroupId } from "@/lib/searchKinds";
import HitRow from "./HitRow";
import { useSearch } from "./useSearch";

/** Under a search box that looks in one section only: what the rest of the app has for the same words. */
export default function MoreInLively({ q, skip }: { q: string; /** What the page above already shows. */ skip?: SearchGroupId }) {
  const { hits } = useSearch(q, { skip });
  const term = q.trim();
  if (!hits.length) return null;
  return (
    <section className="more-lively">
      <h2 className="section-title">Elsewhere in Lively</h2>
      <div className="hit-list">{hits.slice(0, 6).map((h) => <HitRow key={h.key} hit={h} />)}</div>
      <Link className="linkish small" prefetch={false} href={searchHref(term)}>See all results for “{term}”</Link>
    </section>
  );
}
