"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { PeopleToInvite, Who } from "@/lib/planInvites";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { Faces } from "../messages/bits";
import type { Person } from "../messages/PeoplePicker";

export const NOBODY: Who = { people: [], groups: [] };
export const whoCount = (w: Who) => w.people.length + w.groups.length;
/** "Invite Marcus", "Invite Saturday crew", "Invite 3": what a button says about who's picked. */
export const whoLabel = (w: Who) => {
  if (w.people.length && w.groups.length) return `${w.groups.length} ${w.groups.length === 1 ? "group" : "groups"} and ${w.people.length} more`;
  if (w.groups.length) return w.groups.length === 1 ? "the group" : `${w.groups.length} groups`;
  return `${w.people.length} ${w.people.length === 1 ? "person" : "people"}`;
};

const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** One list for everyone you might invite: whole group chats, the same people as last time, friends, and anyone by name. */
export default function WhoPicker({ value, onChange, planId, exclude = [] }: { value: Who; onChange: (w: Who) => void; planId?: string; /** Usernames already coming. */ exclude?: string[] }) {
  const [all, setAll] = useState<PeopleToInvite | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch(`/api/plans/people${planId ? `?plan=${encodeURIComponent(planId)}` : ""}`)
      .then((r) => (r.ok ? r.json() : Promise.reject())).then(setAll).catch(() => { setFailed(true); setAll({ groups: [], crews: [], friends: [], following: [] }); });
  }, [planId]);
  const needle = q.trim().toLowerCase();
  useEffect(() => {
    if (!needle) return setFound(null);
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/messages/people?q=${encodeURIComponent(needle)}`).then((r) => (r.ok ? r.json() : [])).then((j) => live && setFound(Array.isArray(j) ? j : [])).catch(() => live && setFound([]));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [needle]);

  const friendNames = useMemo(() => new Set(all?.friends.map((f) => f.username)), [all]);
  if (!all) return <p className="muted small">Loading your friends...</p>;

  const here = new Set(exclude);
  const hit = (...words: string[]) => !needle || words.some((w) => w.toLowerCase().includes(needle));
  const groups = all.groups.filter((g) => hit(g.name));
  const crews = needle ? [] : all.crews.map((c) => ({ ...c, people: c.people.filter((p) => !here.has(p.username)) })).filter((c) => c.people.length > 1);
  const friends = all.friends.filter((p) => !here.has(p.username) && hit(p.name, p.username));
  const others = (needle ? found ?? [] : all.following).filter((p) => !here.has(p.username) && !friendNames.has(p.username));
  const label = (u: string) => names[u] ?? all.friends.find((f) => f.username === u)?.name ?? u;

  const row = (key: string, on: boolean, face: React.ReactNode, name: string, sub: string, tap: () => void) => (
    <button key={key} type="button" className="dm-person" aria-pressed={on} onClick={tap}>
      {face}
      <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b className="ellipsis">{name}</b><span className="muted small ellipsis">{sub}</span></span>
      <span className={`dm-check ${on ? "on" : ""}`}>{on && <Icon name="check" size={14} />}</span>
    </button>
  );
  const pick = (p: Person) => { setNames((n) => ({ ...n, [p.username]: p.name })); onChange({ ...value, people: flip(value.people, p.username) }); };
  const personRow = (p: Person, sub: string) => row(p.username, value.people.includes(p.username), <Avatar p={p} size={44} />, p.name, sub, () => pick(p));
  const nobody = !all.groups.length && !all.friends.length && !all.following.length;

  return (
    <div className="who-pick">
      <div className="dm-search">
        <Icon name="search" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search friends, groups or anyone" aria-label="Search friends, groups or anyone" />
        {q && <button type="button" className="who-clear" aria-label="Clear search" onClick={() => setQ("")}><Icon name="x" size={14} /></button>}
      </div>
      {whoCount(value) > 0 && (
        <div className="who-picked">
          {value.groups.map((id) => <button key={id} type="button" className="pill on" onClick={() => onChange({ ...value, groups: flip(value.groups, id) })}>{all.groups.find((g) => g.id === id)?.name ?? "Group"} <Icon name="x" size={12} /></button>)}
          {value.people.map((u) => <button key={u} type="button" className="pill on" onClick={() => onChange({ ...value, people: flip(value.people, u) })}>{label(u)} <Icon name="x" size={12} /></button>)}
        </div>
      )}
      <div className="who-list">
        {(groups.length > 0 || crews.length > 0) && <h3>Groups</h3>}
        {groups.map((g) => row(g.id, value.groups.includes(g.id), <Faces people={g.faces} size={44} />, g.name, `${g.count} people. Everyone gets invited`, () => onChange({ ...value, groups: flip(value.groups, g.id) })))}
        {crews.map((c) => {
          const us = c.people.map((p) => p.username);
          const on = us.every((u) => value.people.includes(u));
          return row(us.join(), on, <Faces people={c.people} size={44} />, c.people.map((p) => p.name.split(/\s+/)[0]).join(", "), `Same people as ${c.from}`,
            () => onChange({ ...value, people: on ? value.people.filter((u) => !us.includes(u)) : [...new Set([...value.people, ...us])] }));
        })}
        {friends.length > 0 && <h3>Friends</h3>}
        {friends.map((p) => personRow(p, p.username))}
        {others.length > 0 && <h3>{needle ? "Other people on Lively" : "People you follow"}</h3>}
        {others.map((p) => personRow(p, "Gets it as a message"))}
        {needle && found && !groups.length && !friends.length && !others.length && <p className="muted small">Nobody by that name. Text them a link instead, they don&apos;t need an account.</p>}
        {!needle && nobody && <p className="muted small">{failed ? "Your friends didn't load. Search for someone, or text a link." : <>Nobody here yet. Search for someone by name, text a link to anyone, or <Link href="/people" className="linkish">find friends</Link>.</>}</p>}
      </div>
    </div>
  );
}
