"use client";
import MoreInLively from "../search/MoreInLively";
import { useState } from "react";
import type { SkillVideo } from "@/lib/skillVideos";
import MoveVideos from "../skills/MoveVideos";
import { EXERCISES, MOVE_GROUPS, watchUrl } from "@/lib/programs/exercises";

const ALL = Object.entries(EXERCISES);
const slug = (g: string) => g.toLowerCase().replace(/[^a-z]+/g, "-");

/** Every move used in the programs: what it works, how to do it, what to swap in. */
export default function ExerciseGuide({ videos = {}, guest = true }: { /** Members' videos by skill id. */ videos?: Record<string, SkillVideo[]>; guest?: boolean }) {
  const [open, setOpen] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const words = q.toLowerCase().trim();
  const hits = ALL.filter(([, e]) => (!group || e.group === group) && (!words || `${e.name} ${e.works}`.toLowerCase().includes(words)));
  return (
    <div className="gym-moves">
      <label className="sr-only" htmlFor="move-q">Search exercises</label>
      <input id="move-q" className="input" type="search" placeholder="Search a move or a muscle, like glutes" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="cchips" role="group" aria-label="Type of move">
        <button type="button" className={`chip ${!group ? "on" : ""}`} aria-pressed={!group} onClick={() => setGroup("")}>All ({ALL.length})</button>
        {MOVE_GROUPS.map((g) => <button key={g} type="button" className={`chip ${group === g ? "on" : ""}`} aria-pressed={group === g} onClick={() => setGroup(group === g ? "" : g)}>{g}</button>)}
      </div>
      {!hits.length && <p className="muted small">No moves match that. Try a muscle, like back or calves.</p>}
      {!hits.length && <MoreInLively q={q} />}
      {MOVE_GROUPS.map((g) => {
        const list = hits.filter(([, e]) => e.group === g);
        return list.length > 0 && (
          <section key={g} aria-labelledby={`mg-${slug(g)}`}>
            <h2 id={`mg-${slug(g)}`} className="section-title">{g}</h2>
            <ul className="moves">
              {list.map(([id, e]) => (
                <li key={id}>
                  <details onToggle={(ev) => { const on = ev.currentTarget.open; setOpen((xs) => (on ? [...xs.filter((x) => x !== id), id] : xs.filter((x) => x !== id))); }}>
                    <summary><span className="move-name"><b>{e.name}</b><span className="small muted">{e.works}</span></span>{videos[`gym-${id}`] && <span className="chip static mini">Video</span>}</summary>
                    <div className="move-more">
                      <p>{e.how}</p>
                      <p>{e.swap}</p>
                      {open.includes(id) && <MoveVideos skillId={`gym-${id}`} name={e.name} videos={videos[`gym-${id}`]} guest={guest} />}
                      <a className="linkish small" href={watchUrl(e.name)} target="_blank" rel="noopener noreferrer">Find a video on YouTube ↗︎</a>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
