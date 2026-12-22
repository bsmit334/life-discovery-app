"use client";
import { useEffect, useState } from "react";
import Avatar from "../Avatar";
import Icon from "../Icon";

export type Person = { id: string; username: string; name: string; avatarUrl?: string };

/** Search box plus a list of people (friends and people you follow until you type). Tap to pick. */
export default function PeoplePicker({ multi, picked, onPick, exclude = [] }: { multi?: boolean; picked: Person[]; exclude?: string[]; onPick: (p: Person[]) => void }) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/messages/people?q=${encodeURIComponent(q)}`).then((r) => {
        if (r.status === 401) location.href = `/signup?next=${encodeURIComponent(location.pathname + location.search)}`;
        return r.ok ? r.json() : [];
      }).then((j) => live && setPeople(Array.isArray(j) ? j : [])).catch(() => live && setPeople([]));
    }, q ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const on = (p: Person) => picked.some((x) => x.username === p.username);
  const toggle = (p: Person) => onPick(on(p) ? picked.filter((x) => x.username !== p.username) : multi ? [...picked, p] : [p]);
  return (
    <div className="people-pick">
      <div className="dm-search">
        <Icon name="search" size={16} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search people" />
      </div>
      {multi && picked.length > 0 && (
        <div className="row" style={{ gap: 6 }}>
          {picked.map((p) => <button key={p.username} type="button" className="pill on" onClick={() => toggle(p)}>{p.username} <Icon name="x" size={12} /></button>)}
        </div>
      )}
      {!q && <div className="muted small" style={{ fontWeight: 600 }}>Suggested</div>}
      {people === null && <p className="muted small">Loading...</p>}
      {people?.length === 0 && <p className="muted small">{q ? "No accounts found." : "Follow people to see them here, or search by name."}</p>}
      <div className="people-list">
        {people?.filter((p) => !exclude.includes(p.username)).map((p) => (
          <button key={p.username} type="button" className="dm-person" onClick={() => toggle(p)} aria-pressed={on(p)}>
            <Avatar p={p} size={44} />
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b className="ellipsis">{p.name}</b><span className="muted small ellipsis">{p.username}</span></span>
            <span className={`dm-check ${on(p) ? "on" : ""}`}>{on(p) && <Icon name="check" size={14} />}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
