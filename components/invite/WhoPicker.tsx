"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { PeopleToInvite } from "@/lib/planInvites";
import { looksLikePhone, readPhone, showPhone, type Invitees } from "@/lib/textInvite";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { Faces } from "../messages/bits";
import type { Person } from "../messages/PeoplePicker";

export const NOBODY: Invitees = { people: [], groups: [] };
export const whoCount = (w: Invitees) => w.people.length + w.groups.length + (w.phones?.length ?? 0);
/** "Invite Marcus", "Invite Saturday crew", "Invite 3": what a button says about who's picked. */
export const whoLabel = (w: Invitees) => {
  const n = w.people.length + (w.phones?.length ?? 0);
  if (n && w.groups.length) return `${w.groups.length} ${w.groups.length === 1 ? "group" : "groups"} and ${n} more`;
  if (w.groups.length) return w.groups.length === 1 ? "the group" : `${w.groups.length} groups`;
  return `${n} ${n === 1 ? "person" : "people"}`;
};

const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** One list for everyone you might invite: whole group chats, the same people as last time, friends, anyone by name, and anyone by phone number. */
export default function WhoPicker({ value, onChange, planId, exclude = [] }: { value: Invitees; onChange: (w: Invitees) => void; planId?: string; /** Usernames already coming. */ exclude?: string[] }) {
  const [all, setAll] = useState<PeopleToInvite | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [phoneErr, setPhoneErr] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch(`/api/plans/people${planId ? `?plan=${encodeURIComponent(planId)}` : ""}`)
      .then((r) => (r.ok ? r.json() : Promise.reject())).then(setAll).catch(() => { setFailed(true); setAll({ groups: [], crews: [], friends: [], following: [] }); });
  }, [planId]);
  const needle = q.trim().toLowerCase();
  // A number typed in the search box stays on this phone too.
  const dialing = looksLikePhone(needle);
  useEffect(() => {
    if (!needle || dialing) return setFound(null);
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/messages/people?q=${encodeURIComponent(needle)}`).then((r) => (r.ok ? r.json() : [])).then((j) => live && setFound(Array.isArray(j) ? j : [])).catch(() => live && setFound([]));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [needle, dialing]);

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
  const phones = value.phones ?? [];
  const addPhone = (typed: string) => {
    const n = readPhone(typed);
    if (!n) return setPhoneErr("Type the whole number, with the area code.");
    onChange({ ...value, phones: [...new Set([...phones, n])].slice(0, 10) });
    setPhone(null);
    setPhoneErr("");
    setQ("");
  };
  const typed = dialing ? readPhone(needle) : null;
  const nobody = !all.groups.length && !all.friends.length && !all.following.length;

  return (
    <div className="who-pick">
      <div className="dm-search">
        <Icon name="search" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anyone on Lively" aria-label="Search anyone on Lively" />
        {q && <button type="button" className="who-clear" aria-label="Clear search" onClick={() => setQ("")}><Icon name="x" size={14} /></button>}
      </div>
      {phone === null ? !needle && (
        <button type="button" className="dm-person who-text" onClick={() => setPhone("")}>
          <span className="who-ic"><Icon name="chat" size={20} /></span>
          <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b className="ellipsis">Text a phone number</b><span className="muted small ellipsis">They don&apos;t need Lively</span></span>
        </button>
      ) : (
        <div>
          <div className="who-phone">
            <input autoFocus type="tel" inputMode="tel" autoComplete="off" value={phone} maxLength={24} placeholder="Phone number" aria-label="Phone number to text" onChange={(e) => { setPhone(e.target.value); setPhoneErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPhone(phone); } }} onBlur={() => { if (readPhone(phone)) addPhone(phone); }} />
            <button type="button" className="btn primary" onClick={() => addPhone(phone)}>Add</button>
            <button type="button" className="who-clear" aria-label="Cancel the phone number" onClick={() => { setPhone(null); setPhoneErr(""); }}><Icon name="x" size={16} /></button>
          </div>
          {phoneErr ? <p className="error small" role="alert">{phoneErr}</p> : <p className="muted small">You send the text from your own phone. Lively doesn&apos;t keep the number.</p>}
        </div>
      )}
      {whoCount(value) > 0 && (
        <div className="who-picked">
          {value.groups.map((id) => <button key={id} type="button" className="pill on" onClick={() => onChange({ ...value, groups: flip(value.groups, id) })}>{all.groups.find((g) => g.id === id)?.name ?? "Group"} <Icon name="x" size={12} /></button>)}
          {value.people.map((u) => <button key={u} type="button" className="pill on" onClick={() => onChange({ ...value, people: flip(value.people, u) })}>{label(u)} <Icon name="x" size={12} /></button>)}
          {phones.map((p) => <button key={p} type="button" className="pill on" onClick={() => onChange({ ...value, phones: phones.filter((x) => x !== p) })}>{showPhone(p)} <Icon name="x" size={12} /></button>)}
        </div>
      )}
      <div className="who-list">
        {typed && row(typed, phones.includes(typed), <span className="who-ic"><Icon name="chat" size={20} /></span>, `Text ${showPhone(typed)}`, "They don't need Lively", () => addPhone(needle))}
        {dialing && !typed && <p className="muted small">Keep going, with the area code, to text this number.</p>}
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
        {needle && !dialing && found && !groups.length && !friends.length && !others.length && <p className="muted small">Nobody by that name. Clear the search to text their phone number instead. They don&apos;t need an account.</p>}
        {!needle && nobody && <p className="muted small">{failed ? "Your friends didn't load. Search for someone, or text a phone number." : <>Nobody here yet. Search for someone by name, text a phone number, or <Link href="/people" className="linkish">find friends</Link>.</>}</p>}
      </div>
    </div>
  );
}
