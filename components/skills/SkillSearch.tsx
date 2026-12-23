"use client";
import MoreInLively from "../search/MoreInLively";
import Link from "next/link";
import { useState } from "react";
import { AREAS } from "@/lib/skillLabels";
import { searchSkills } from "@/lib/skillSearch";
import type { SkillArea, SkillOption } from "@/lib/skills";

/** Every skill, by area. The ones with videos come first and say how many. */
export default function SkillSearch({ options, counts }: { options: SkillOption[]; counts: Record<string, number> }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<SkillArea[]>([]);
  const row = (list: SkillOption[]) => (
    <div className="skill-list">
      {list.map((s) => <Link key={s.id} prefetch={false} className="chip" href={`/skills/${s.id}`}>{s.name}{counts[s.id] ? <span className="skill-n"> {counts[s.id]}</span> : null}</Link>)}
    </div>
  );
  const hits = searchSkills(options, q, 40);
  return (
    <>
      <input type="search" aria-label="Search skills" placeholder="Search, like bench press or guitar" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim() ? (hits.length ? row(hits) : <><p className="muted small skill-note">No skill matches that. Try a wider word.</p><MoreInLively q={q} /></>) : (Object.keys(AREAS) as SkillArea[]).map((a) => {
        const all = options.filter((s) => s.area === a).sort((x, y) => (counts[y.id] ?? 0) - (counts[x.id] ?? 0));
        const list = open.includes(a) ? all : all.slice(0, 12);
        return (
          <section key={a} aria-label={AREAS[a]}>
            <h2 className="section-title">{AREAS[a]}</h2>
            {row(list)}
            {list.length < all.length && <button type="button" className="linkish small" onClick={() => setOpen([...open, a])}>Show all {all.length}</button>}
          </section>
        );
      })}
    </>
  );
}
