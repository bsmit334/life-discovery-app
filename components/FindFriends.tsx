"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { FoundPerson, PeopleSuggestions, Relation } from "@/lib/people";
import Avatar from "./Avatar";
import Icon from "./Icon";
import MoreInLively from "./search/MoreInLively";
import { say } from "./live";

const LABEL: Record<Relation, string> = { friends: "Friends", following: "Following", follows_you: "Follow back", none: "Follow" };
const FLIP: Record<Relation, Relation> = { friends: "follows_you", following: "none", follows_you: "friends", none: "following" };

function why(p: FoundPerson, relation: Relation): string {
  if (relation === "friends") return "You're friends";
  if (relation === "follows_you") return "Follows you";
  if (p.invite) return p.invite === "invited_you" ? "Invited you to Lively" : "Joined from your invite";
  if (p.mutuals) return `${p.mutuals} friend${p.mutuals === 1 ? "" : "s"} in common`;
  return p.accountType === "creator" ? "Creator" : "";
}

function Person({ p, relation, onChange }: { p: FoundPerson; relation: Relation; onChange: (r: Relation) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const follows = relation === "friends" || relation === "following";
  async function toggle() {
    setBusy(true);
    setError("");
    onChange(FLIP[relation]);
    try {
      const r = await call<{ notice?: string }>(`/api/users/${p.username}/follow`, { follow: !follows });
      if (r.notice) say(r.notice);
    } catch (e) {
      onChange(relation);
      setError((e as Error).message);
    }
    setBusy(false);
  }
  const note = why(p, relation);
  return (
    <li className="found-person">
      <Link prefetch={false} href={`/u/${p.username}`} className="found-who">
        <Avatar p={p} size={48} />
        <span>
          <b className="ellipsis">{p.name}</b>
          <span className="muted small ellipsis">@{p.username}</span>
          {note && <span className="muted small ellipsis">{note}</span>}
          {error && <span className="small" role="alert">{error}</span>}
        </span>
      </Link>
      <button type="button" className={`btn sm ${follows ? "" : "primary"}`} onClick={toggle} disabled={busy} aria-label={follows ? `${LABEL[relation]}. Unfollow ${p.name}` : `${LABEL[relation]}: ${p.name}`}>{LABEL[relation]}</button>
    </li>
  );
}

/** Search people by name or username and follow them right from the list. Before a search: people you probably know. */
export default function FindFriends({ initialQ, initialFound, suggestions, children }: { initialQ: string; initialFound: FoundPerson[]; suggestions: PeopleSuggestions; /** Inviting someone who isn't here yet. */ children: React.ReactNode }) {
  const [q, setQ] = useState(initialQ);
  // What the list answers, so "nobody found" never flashes for a word that's still being typed.
  const [found, setFound] = useState<{ q: string; people: FoundPerson[] }>({ q: initialQ, people: initialFound });
  const [failed, setFailed] = useState("");
  // Changes made here win over what the server said when the list was loaded.
  const [now, setNow] = useState<Record<string, Relation>>({});
  const first = useRef(true);
  const term = q.trim();
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // Keeps the search in the address, so Back from a profile returns to it.
    window.history.replaceState(null, "", term ? `/people?q=${encodeURIComponent(term)}` : "/people");
    setFailed("");
    if (!term) { setFound({ q: "", people: [] }); return; }
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        const people = await call<FoundPerson[]>(`/api/people?q=${encodeURIComponent(term)}`, undefined, "GET");
        if (stop.signal.aborted) return;
        setNow({});
        setFound({ q: term, people });
      } catch (e) {
        if (!stop.signal.aborted) setFailed((e as Error).message);
      }
    }, 250);
    return () => { stop.abort(); clearTimeout(t); };
  }, [term]);
  const list = (people: FoundPerson[]) => (
    <ul className="found-list">
      {people.map((p) => <Person key={p.id} p={p} relation={now[p.id] ?? p.relation} onChange={(r) => setNow((n) => ({ ...n, [p.id]: r }))} />)}
    </ul>
  );
  const { followsYou, mayKnow } = suggestions;
  const waiting = !!term && found.q !== term && !failed;
  return (
    <>
      <form className="dm-search find-box" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <Icon name="search" size={20} />
        <input type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or username" aria-label="Search for people by name or username" />
        {q && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQ("")}><Icon name="x" size={16} /></button>}
      </form>
      {term ? (
        <section className="stack" aria-busy={waiting}>
          {failed ? <p className="notice" role="alert">{failed}</p>
            : found.people.length > 0 ? list(found.people)
            : waiting ? <p className="muted">Searching...</p>
            : <p className="muted" role="status">Nobody called “{term}” yet. Check the spelling or try their username. If they aren&apos;t on Lively, send them your invite link.</p>}
        </section>
      ) : (
        <>
          {followsYou.length > 0 && <section><h2 className="section-title">Follow back</h2>{list(followsYou)}</section>}
          {mayKnow.length > 0 && <section><h2 className="section-title">People you may know</h2>{list(mayKnow)}</section>}
        </>
      )}
      {term && !waiting && <MoreInLively q={term} skip="people" />}
      {(!term || (!waiting && found.people.length < 5)) && children}
      <p className="muted small center" style={{ margin: 0 }}>
        When you follow each other, you&apos;re friends. Friends can invite each other to plans and share boards. <Link href="/settings#sharing" className="linkish">Who can find you</Link>
      </p>
    </>
  );
}
