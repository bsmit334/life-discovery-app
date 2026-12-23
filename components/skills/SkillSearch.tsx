"use client";
import { useState, type ReactNode } from "react";
import HitRow from "../search/HitRow";
import MoreInLively from "../search/MoreInLively";
import { AREAS } from "@/lib/skillLabels";
import { skillPhoto } from "@/lib/skillPhotos";
import { searchSkills } from "@/lib/skillSearch";
import type { SkillOption } from "@/lib/skills";

/** The search box, and the page under it until someone types. */
export default function SkillSearch({ options, counts, children }: { options: SkillOption[]; counts: Record<string, number>; children: ReactNode }) {
  const [q, setQ] = useState("");
  const hits = searchSkills(options, q, 40);
  const sub = (s: SkillOption) => [AREAS[s.area], s.group, counts[s.id] && `${counts[s.id]} video${counts[s.id] === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  return (
    <>
      <input type="search" aria-label="Search skills" placeholder="Search, like bench press or guitar" value={q} onChange={(e) => setQ(e.target.value)} />
      {!q.trim() ? children : hits.length ? (
        <div className="hit-list">{hits.map((s) => <HitRow key={s.id} hit={{ key: s.id, title: s.name, sub: sub(s), href: `/skills/${s.id}`, image: skillPhoto(s.id, 160, 1), icon: "star", group: "learn", score: 1 }} />)}</div>
      ) : <><p className="muted small skill-note">No skill matches that. Try a wider word.</p><MoreInLively q={q} /></>}
    </>
  );
}
