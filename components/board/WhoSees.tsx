"use client";
// Who can see a board: only you, people you pick, friends or everyone. The same sheet on every board, in any direction.
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { call } from "@/lib/client";

export type Vis = "private" | "friends" | "public";
/** "people": private, plus the friends you invited to add to it. */
type Choice = "only" | "people" | "friends" | "public";
const ASK = "lively:who-sees";
/** Opens the sheet for the board you're looking at (the button sits with the board names, outside the board itself). */
export const askWhoSees = () => window.dispatchEvent(new Event(ASK));
const ASK_INVITE = "lively:invite-to-board";
export const askInvite = () => window.dispatchEvent(new Event(ASK_INVITE));
export function useAskInvite(open: () => void) {
  useEffect(() => {
    window.addEventListener(ASK_INVITE, open);
    return () => window.removeEventListener(ASK_INVITE, open);
  });
}
export function useWhoSees(open: () => void) {
  useEffect(() => {
    window.addEventListener(ASK, open);
    return () => window.removeEventListener(ASK, open);
  }, []);
}

export const visIcon = (v: Vis, people = 0): "lock" | "people" | "globe" => (v === "public" ? "globe" : v === "friends" || people > 0 ? "people" : "lock");
export const visName = (v: Vis, people = 0) => (v === "public" ? "Everyone" : v === "friends" ? "Friends" : people > 0 ? "People you picked" : "Only me");

const names = (xs: string[]) => {
  const first = xs.map((x) => x.split(" ")[0]);
  return first.length < 3 ? first.join(" and ") : `${first.slice(0, 2).join(", ")} and ${first.length - 2} more`;
};

export default function WhoSees({ board, main, saves, username, album, onSave, onInvite, onClose }: {
  /** One of your other boards, or null for your main Life Board. */
  board: { id: string; name: string; visibility: Vis; editors: { id: string; name: string }[] } | null;
  main: Vis;
  /** How many saves others would see. */
  saves: number;
  username: string;
  /** A shared album is only ever for the people in it. */
  album?: boolean;
  onSave: (v: Vis, alone: boolean) => Promise<void>;
  onInvite: () => void;
  onClose: () => void;
}) {
  const people = board?.editors ?? [];
  const vis = board ? board.visibility : main;
  const now: Choice = vis === "private" ? (people.length ? "people" : "only") : vis;
  const [pick, setPick] = useState<Choice>(now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // Your Life Board can also have a public link, which works whatever you pick here.
  const [link, setLink] = useState(false);
  useEffect(() => {
    if (!board) call<{ link: boolean }>("/api/me/board-visibility", undefined, "GET").then((r) => setLink(r.link)).catch(() => {});
  }, []);

  const options: { id: Choice; icon: "lock" | "adduser" | "people" | "globe"; label: string; hint: string }[] = [
    { id: "only", icon: "lock", label: "Only me", hint: "Nobody else can see it." },
    ...(board ? [{ id: "people" as const, icon: "adduser" as const, label: "People I pick", hint: people.length ? `${names(people.map((p) => p.name))} can see it and add to it.` : "Friends you invite can see it and add to it." }] : []),
    ...(album ? [] : [
      { id: "friends" as const, icon: "people" as const, label: "Friends", hint: "People you follow who follow you back." },
      { id: "public" as const, icon: "globe" as const, label: "Everyone", hint: "Anyone with a Lively account." },
    ]),
  ];
  const open = pick === "friends" || pick === "public";
  const losing = pick === "only" && people.length > 0;
  const linkEnds = pick === "only" && link;
  const same = pick === now && !linkEnds;

  async function save() {
    if (pick === "people" && now === "people") { onClose(); return onInvite(); }
    setBusy(true);
    setError("");
    try {
      await onSave(open ? (pick as Vis) : "private", pick === "only");
      if (pick === "people" && !people.length) { onClose(); return onInvite(); }
      if (pick === "only") setLink(false);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <div className="modal stack who" role="dialog" aria-modal="true" aria-label="Who can see this board" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Who can see {board ? board.name : "your Life Board"}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="who-opts" role="radiogroup" aria-label="Who can see it">
          {options.map((o) => (
            <button key={o.id} role="radio" aria-checked={pick === o.id} className={pick === o.id ? "on" : ""} disabled={busy} onClick={() => { setPick(o.id); setSaved(false); setError(""); }}>
              <Icon name={o.icon} size={20} />
              <span><b>{o.label}</b><small>{o.hint}</small></span>
              <i aria-hidden />
            </button>
          ))}
        </div>

        {open && !saved && (
          <div className="who-note">
            <p><b>They&apos;ll see:</b> {board
              ? <>the board as you designed it, with its {saves === 1 ? "one save" : `${saves} saves`}, your photos and words{people.length ? `, and what ${names(people.map((p) => p.name))} added` : ""}. It shows on your profile.</>
              : <>the photo and name of {saves === 1 ? "the one thing" : `all ${saves} things`} you&apos;ve saved, including what&apos;s on your other boards, and which ones you&apos;ve done. It shows on your profile as a simple grid.</>}</p>
            <p><b>They won&apos;t see:</b> notes, dates, plans, bookings, photo albums, records, goals or your Journey{board ? "" : ", or words you've added to the board"}.</p>
            <p>To keep one thing to yourself, take it off the board first.</p>
          </div>
        )}
        {pick === "people" && board && people.length > 0 && now !== "people" && <div className="who-note"><p>It comes off your profile. {names(people.map((p) => p.name))} can still see it and add to it.</p></div>}
        {losing && <div className="who-note warn"><p>{names(people.map((p) => p.name))} will lose this {album ? "album" : "board"}, and what they added comes off it. {album ? "Their photos go back to them." : "Their own saves stay with them."}</p></div>}
        {linkEnds && <div className="who-note warn"><p>Your public share link is on, so anyone who has it can see the board. Choosing this turns the link off.</p></div>}
        {link && open && !saved && <div className="who-note"><p>Your public share link is on too, so anyone who has it can look without an account.</p></div>}
        {!board && !saved && <p className="muted small" style={{ margin: 0 }}>To share with only certain people, make a new board and invite them to it.</p>}

        {error && <p className="error small" style={{ margin: 0 }}>{error}</p>}
        {saved ? (
          <>
            <p className="who-done" role="status"><Icon name="check" size={18} /> {pick === "only" ? "Only you can see it now." : pick === "people" ? "Only the people you picked can see it now." : pick === "friends" ? "Your friends can see it now." : "Everyone on Lively can see it now."}</p>
            {open && username && <Link className="btn block" href={`/u/${username}?tab=board${board ? `&board=${board.id}` : ""}`}>See what they see</Link>}
            <button className="btn primary block" onClick={onClose}>Done</button>
          </>
        ) : (
          <button className="btn primary block" disabled={busy || (same && pick !== "people")} onClick={save}>
            {busy ? "Saving..." : pick === "people" ? (now === "people" || !people.length ? "Invite people" : "Only the people I picked") : same ? `It's set to ${visName(vis).toLowerCase()}` : pick === "only" ? "Make it only mine" : pick === "friends" ? "Share with friends" : "Open to everyone"}
          </button>
        )}
      </div>
    </div>
  );
}
