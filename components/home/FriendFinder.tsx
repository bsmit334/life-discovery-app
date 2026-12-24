"use client";
import "./friend-finder.css";
import Link from "next/link";
import { useState } from "react";
import type { FoundPerson } from "@/lib/people";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { FOLLOW_LABEL, useFollow, why } from "../useFollow";

function PersonCard({ p }: { p: FoundPerson }) {
  const [relation, setRelation] = useState(p.relation);
  const { busy, error, follows, label, toggle } = useFollow(p, relation, setRelation);
  return (
    <li className="ff-card">
      <Link prefetch={false} href={`/u/${p.username}`} className="ff-who">
        <Avatar p={p} size={76} />
        <b className="ellipsis">{p.name}</b>
        <span className="ff-why">{why(p, relation)}</span>
      </Link>
      {error && <span className="small" role="alert">{error}</span>}
      <button type="button" className={`btn sm ${follows ? "" : "primary"}`} onClick={toggle} disabled={busy} aria-label={label}>{FOLLOW_LABEL[relation]}</button>
    </li>
  );
}

/**
 * Find friends on Home: people you probably know, to slide through and follow. The last card invites someone who isn't
 * here yet. With nobody to suggest it's just the search and the invite, never strangers to fill the space.
 */
export default function FriendFinder({ people }: { people: FoundPerson[] }) {
  return (
    <section className="ff">
      <div className="row between"><h2 className="section-title">Find friends</h2>{people.length > 0 && <Link href="/people" className="btn sm">See all</Link>}</div>
      <Link href="/people" className="ff-search"><Icon name="search" size={18} />Search by name or username</Link>
      {people.length > 0 ? (
        <ul className="ff-row" aria-label="People you may know">
          {people.map((p) => <PersonCard key={p.id} p={p} />)}
          <li className="ff-card">
            <Link href="/invite" className="ff-who">
              <span className="ff-plus"><Icon name="adduser" size={30} /></span>
              <b>Not here yet?</b>
              <span className="ff-why">Send them your link</span>
            </Link>
            <Link href="/invite" className="btn sm">Invite</Link>
          </li>
        </ul>
      ) : (
        <div className="invite-nudge">
          <div><b>Lively is better with your people</b><span className="muted small">Invite a friend or your group chat. People you know show up here as they join.</span></div>
          <Link href="/invite" className="btn primary sm">Invite friends</Link>
        </div>
      )}
    </section>
  );
}
