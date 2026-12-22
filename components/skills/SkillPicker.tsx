"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { guessSkills, searchSkills } from "@/lib/skillSearch";
import type { SkillOption, VideoKind } from "@/lib/skills";
import Icon from "../Icon";
import { AREAS, ASK, MAX_PICKS } from "@/lib/skillLabels";

let kept: { on: boolean; skills: SkillOption[] } | null = null;
/** The list of skills, fetched once. `on` is false until tagging is switched on. */
export function useSkills() {
  const [data, setData] = useState(kept);
  useEffect(() => {
    if (kept) return;
    let live = true;
    call<{ on: boolean; skills: SkillOption[] }>("/api/skills", undefined, "GET").then((r) => { if (r.on) kept = r; if (live) setData(r); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return data;
}

export interface SkillPick { skills: string[]; kind: VideoKind | "" }

/** "Gym, then Bench press": search, or pick an area and look down its list. */
export default function SkillPicker({ value, onChange, caption = "", options }: { value: SkillPick; onChange: (v: SkillPick) => void; caption?: string; options: SkillOption[] }) {
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [group, setGroup] = useState("");
  const picked = value.skills.map((id) => options.find((s) => s.id === id)).filter((s) => !!s);
  const full = picked.length >= MAX_PICKS;
  const toggle = (id: string) => {
    const skills = value.skills.includes(id) ? value.skills.filter((x) => x !== id) : [...value.skills, id].slice(0, MAX_PICKS);
    const music = skills.some((x) => options.find((s) => s.id === x)?.area === "music");
    onChange({ skills, kind: skills.length && (value.kind !== "song" || music) ? value.kind : "" });
    setQ("");
  };
  const inArea = options.filter((s) => s.area === area);
  const groups = [...new Set(inArea.flatMap((s) => (s.group ? [s.group] : [])))];
  const list = q.trim() ? searchSkills(options, q) : inArea.filter((s) => !groups.length || s.group === group);
  const guesses = picked.length || q || area ? [] : guessSkills(options, caption);
  const kinds: VideoKind[] = picked.some((s) => s.area === "music") ? ["lesson", "song", "doing"] : ["lesson", "doing"];
  const chip = (s: SkillOption) => (
    <button key={s.id} type="button" className={`chip ${value.skills.includes(s.id) ? "on" : ""}`} aria-pressed={value.skills.includes(s.id)} disabled={full && !value.skills.includes(s.id)} onClick={() => toggle(s.id)}>
      {q.trim() ? `${AREAS[s.area]} › ${s.name}` : s.name}
    </button>
  );
  return (
    <div className="skill-pick">
      {picked.length > 0 && (
        <div className="skill-picked">
          {picked.map((s) => (
            <button key={s.id} type="button" className="chip on" aria-label={`Remove ${s.name}`} onClick={() => toggle(s.id)}>{AREAS[s.area]} › {s.name} <Icon name="x" size={12} /></button>
          ))}
        </div>
      )}
      {picked.length > 0 && (
        <div role="group" aria-label="What kind of video is it?">
          <p className="ce-label">What kind of video is it?</p>
          <div className="skill-picked">
            {kinds.map((k) => <button key={k} type="button" className={`chip ${value.kind === k ? "on" : ""}`} aria-pressed={value.kind === k} onClick={() => onChange({ ...value, kind: k })}>{ASK[k]}</button>)}
          </div>
          {value.kind === "lesson" && picked.some((s) => s.area === "gym" || s.area === "sports") && <p className="muted small skill-note">People will copy what you do. Show the safe way, and say what weight or level it&apos;s for.</p>}
        </div>
      )}
      {!full && (
        <>
          {guesses.length > 0 && <div className="skill-picked"><span className="muted small">From your caption:</span>{guesses.map(chip)}</div>}
          <input type="search" aria-label="Search skills" placeholder="Search, like bench press or guitar" value={q} onChange={(e) => setQ(e.target.value)} />
          {!q.trim() && (
            <div className="skill-areas" role="group" aria-label="Areas">
              {Object.entries(AREAS).map(([k, label]) => <button key={k} type="button" className={`chip ${area === k ? "on" : ""}`} aria-pressed={area === k} onClick={() => { setArea(area === k ? "" : k); setGroup(""); }}>{label}</button>)}
            </div>
          )}
          {!q.trim() && groups.length > 0 && (
            <div className="skill-areas sub" role="group" aria-label="Type of move">
              {groups.map((g) => <button key={g} type="button" className={`chip ${group === g ? "on" : ""}`} aria-pressed={group === g} onClick={() => setGroup(group === g ? "" : g)}>{g}</button>)}
            </div>
          )}
          {list.length > 0 && <div className="skill-list" role="group" aria-label="Skills">{list.map(chip)}</div>}
          {q.trim() && !list.length && <p className="muted small skill-note">We don&apos;t have that one yet. Try a wider word, or leave it out.</p>}
        </>
      )}
      {full && <p className="muted small skill-note">That&apos;s the most you can add. Take one off to swap it.</p>}
    </div>
  );
}
