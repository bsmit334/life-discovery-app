"use client";
// Who can see a board: only you, people you pick, friends or everyone. The same sheet on every board, in any direction.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "../Icon";
import SharedBoardView from "./SharedBoardView";
import { call } from "@/lib/client";
import type { SharedBoard } from "@/lib/boards";

/** What visitors get beyond photos and names. `pics`: your own photos, which are private otherwise. */
export interface Shown { look: boolean; plans: boolean; pics: boolean }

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

/** Said when it's saved, and again whenever the sheet opens on a setting that's already on. */
const SEES: Record<Choice, string> = {
  only: "Only you can see it now.",
  people: "Only the people you picked can see it now.",
  friends: "Your friends can see it now.",
  public: "Everyone on Lively can see it now.",
};

export default function WhoSees({ board, main, saves, username, album, shown, askLook, askPics, plansOn, photosOn, actions, onSave, onInvite, onClose }: {
  /** One of your other boards, or null for your main Life Board. */
  board: { id: string; name: string; visibility: Vis; editors: { id: string; name: string }[] } | null;
  main: Vis;
  /** How many saves others would see. */
  saves: number;
  username: string;
  /** A shared album is only ever for the people in it. */
  album?: boolean;
  /** What others see of it now: its design (your Life Board only), your goals and plans, and your own photos. */
  shown: Shown;
  /** Opened to switch to the designed look (from your profile). */
  askLook?: boolean;
  /** Opened to show your own photos too (from your profile). */
  askPics?: boolean;
  /** How many flow charts, checklists and progress goals of yours are on it. */
  plansOn: number;
  /** How many photos of your own are on it. */
  photosOn: number;
  /** Other things to do with this board: rename it, open it. */
  actions?: ReactNode;
  onSave: (v: Vis, alone: boolean, shown: Shown) => Promise<void>;
  onInvite: () => void;
  onClose: () => void;
}) {
  const people = board?.editors ?? [];
  const vis = board ? board.visibility : main;
  const now: Choice = vis === "private" ? (people.length ? "people" : "only") : vis;
  const [pick, setPick] = useState<Choice>(now);
  const wasOpen = vis !== "private";
  // Someone opening their Life Board now most likely means the one they made. One that's already open stays as it was until they say so.
  const [look, setLook] = useState(shown.look || !wasOpen || !!askLook || !!askPics);
  const [plans, setPlans] = useState(shown.plans);
  // Off until you say so: a photo can have other people in it.
  const [pics, setPics] = useState(shown.pics || !!askPics);
  const [preview, setPreview] = useState<SharedBoard | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // A public link: your Life Board's works whatever you pick here, another board's only while everyone can see it.
  const [link, setLink] = useState(false);
  useEffect(() => {
    if (!album) call<{ link: boolean }>(`/api/me/board-visibility${board ? `?board=${board.id}` : ""}`, undefined, "GET").then((r) => setLink(r.link)).catch(() => {});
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
  const linkEnds = link && (board ? pick !== "public" : pick === "only");
  const show: Shown = { look, plans: (!!board || look) && plans && plansOn > 0, pics: (!!board || look) && pics && photosOn > 0 };
  const reshown = open && ((!board && look !== shown.look) || show.plans !== (shown.plans && plansOn > 0) || show.pics !== (shown.pics && photosOn > 0));
  const some = `${photosOn === 1 ? "the photo" : `the ${photosOn} photos`} you added`;
  const same = pick === now && !linkEnds && !reshown;
  // Nothing to change: say it's on and offer a way out. A greyed-out button here read as "it won't let me".
  const settled = same && pick !== "people" && !busy;

  async function peek() {
    setPeeking(true);
    setError("");
    try {
      setPreview(await call<SharedBoard>(`/api/board/preview?${board ? `board=${board.id}&` : ""}plans=${show.plans ? 1 : 0}&pics=${show.pics ? 1 : 0}`, undefined, "GET"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPeeking(false);
    }
  }
  async function save() {
    if (pick === "people" && now === "people") { onClose(); return onInvite(); }
    setBusy(true);
    setError("");
    try {
      await onSave(open ? (pick as Vis) : "private", pick === "only", show);
      if (pick === "people" && !people.length) { onClose(); return onInvite(); }
      if (linkEnds) setLink(false);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (preview) {
    return (
      <div key="preview" className="modal-back" onClick={() => setPreview(null)}>
        <div className="modal who-preview" role="dialog" aria-modal="true" aria-label="What they'll see" onClick={(e) => e.stopPropagation()}>
          <div className="who-preview-top"><b>What they&apos;ll see</b><button className="btn sm" onClick={() => setPreview(null)}>Back</button></div>
          <SharedBoardView board={preview} still />
        </div>
      </div>
    );
  }
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <div className="modal stack who" role="dialog" aria-modal="true" aria-label="Who can see this board" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Who can see {board ? board.name : "your Life Board"}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {actions && <div className="who-acts">{actions}</div>}
        <div className="who-opts" role="radiogroup" aria-label="Who can see it">
          {options.map((o) => (
            <button key={o.id} role="radio" aria-checked={pick === o.id} className={pick === o.id ? "on" : ""} disabled={busy} onClick={() => { setPick(o.id); setSaved(false); setError(""); }}>
              <Icon name={o.icon} size={20} />
              <span><b>{o.label}{o.id === now && <em>On now</em>}</b><small>{o.hint}</small></span>
              <i aria-hidden />
            </button>
          ))}
        </div>

        {open && !saved && !board && (
          <div className="who-how">
            <h3>How it looks to them</h3>
            <div className="who-opts" role="radiogroup" aria-label="How it looks to them">
              {([[true, "board", "The way I designed it", "Your layout, colours, sections and the words you added."], [false, "grid", "Simple grid", "Just photos and names, in rows."]] as const).map(([v, icon, label, hint]) => (
                <button key={label} role="radio" aria-checked={look === v} className={look === v ? "on" : ""} disabled={busy} onClick={() => setLook(v)}>
                  <Icon name={icon} size={20} /><span><b>{label}</b><small>{hint}</small></span><i aria-hidden />
                </button>
              ))}
            </div>
          </div>
        )}
        {open && !saved && (board || look) && photosOn > 0 && (
          <label className="who-plans">
            <span><b>Show my own photos too</b><small>{`${some.replace(/^t/, "T")} from your phone, with ${photosOn === 1 ? "its caption" : "their captions"}. ${pick === "public" ? "Anyone who can see the board can open them" : "Your friends can open them"}, so ask the people in them first.`}{!pics && saves === 0 ? " Without them, this board looks empty to others." : ""}</small></span>
            <input type="checkbox" role="switch" checked={pics} disabled={busy} onChange={(e) => setPics(e.target.checked)} />
          </label>
        )}
        {open && !saved && (board || look) && plansOn > 0 && (
          <label className="who-plans">
            <span><b>Show my goals and plans too</b><small>{`${plansOn === 1 ? "The flow chart, checklist or progress goal" : `The ${plansOn} flow charts, checklists and progress goals`} on this board: names and what's ticked off, never the notes, dates or costs inside.`}</small></span>
            <input type="checkbox" role="switch" checked={plans} disabled={busy} onChange={(e) => setPlans(e.target.checked)} />
          </label>
        )}
        {open && !saved && (
          <div className="who-note">
            <p><b>They&apos;ll see:</b> {board
              ? <>the board as you designed it, with {saves > 0 && <>its {saves === 1 ? "one save" : `${saves} saves`}, </>}{show.pics && `${some}, `}your words and pictures{people.length ? `, and what ${names(people.map((p) => p.name))} added` : ""}. It shows on your profile.</>
              : look ? <>your Life Board on your profile, with {saves > 0 && <>{saves === 1 ? "the one thing" : `all ${saves} things`} you&apos;ve saved, </>}{show.pics && `${some}, `}your sections and words, and which ones you&apos;ve done.</>
              : <>the photo and name of {saves === 1 ? "the one thing" : `all ${saves} things`} you&apos;ve saved, including what&apos;s on your other boards, and which ones you&apos;ve done. It shows on your profile as a simple grid.</>}</p>
            <p><b>They won&apos;t see:</b> notes, dates, addresses, bookings, links, budgets, {show.pics ? "shared albums" : "your own photos"}, records{(board || look) && plans && plansOn > 0 ? "" : ", goals, plans"} or your Journey{board || look ? "" : ", or words you've added to the board"}.</p>
            <p>To keep one thing to yourself, take it off the board first.</p>
          </div>
        )}
        {open && !saved && (board || look) && <button className="btn block" disabled={peeking} onClick={peek}><Icon name="user" size={16} /> {peeking ? "Opening..." : "See what they'll see"}</button>}
        {pick === "people" && board && people.length > 0 && now !== "people" && <div className="who-note"><p>It comes off your profile. {names(people.map((p) => p.name))} can still see it and add to it.</p></div>}
        {losing && <div className="who-note warn"><p>{names(people.map((p) => p.name))} will lose this {album ? "album" : "board"}, and what they added comes off it. {album ? "Their photos go back to them." : "Their own saves stay with them."}</p></div>}
        {linkEnds && <div className="who-note warn"><p>Your public share link is on, so anyone who has it can see the board. Choosing this turns the link off.</p></div>}
        {link && open && !linkEnds && !saved && <div className="who-note"><p>Your public share link is on too, so anyone who has it can look without an account. {board || (pick === "public" && look) ? "It shows your design too." : "It shows a simple grid."}</p></div>}
        {!board && !saved && <p className="muted small" style={{ margin: 0 }}>To share with only certain people, make a new board and invite them to it. Each board has its own setting, so you can show as many as you like.</p>}

        {error && <p className="error small" style={{ margin: 0 }}>{error}</p>}
        {saved ? (
          <>
            <p className="who-done" role="status"><Icon name="check" size={18} /> {SEES[pick]}</p>
            {open && username && <Link className="btn block" href={`/u/${username}?tab=board${board ? `&board=${board.id}` : ""}`}>See what they see</Link>}
            <button className="btn primary block" onClick={onClose}>Done</button>
          </>
        ) : settled ? (
          <>
            <p className="who-done" role="status"><Icon name="check" size={18} /> {SEES[pick]}</p>
            <button className="btn primary block" onClick={onClose}>Done</button>
          </>
        ) : (
          <button className="btn primary block" disabled={busy} onClick={save}>
            {busy ? "Saving..." : pick === "people" ? (now === "people" || !people.length ? "Invite people" : "Only the people I picked") : pick === "only" ? "Make it only mine" : pick === now ? "Save" : pick === "friends" ? "Share with friends" : "Open to everyone"}
          </button>
        )}
      </div>
    </div>
  );
}
