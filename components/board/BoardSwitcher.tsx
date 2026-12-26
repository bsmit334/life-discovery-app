"use client";
// Your boards: the personal one (every save) and any others you've made, each private, for friends or public.
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "../Icon";
import { call } from "@/lib/client";
import { BOARD_TYPES, type BoardType, type BoardTypeId } from "@/lib/boardTypes";
import { BOARD_THEMES, type BoardThemeId } from "@/lib/boardTheme";
import Swatches, { Swatch } from "./Swatches";
import { readRecord } from "@/lib/records";
import { cityToday } from "@/lib/dates";
import type { BoardPerson } from "@/lib/boards";
import { askRename } from "./RenameBoard";
import { YEAR, YEAR_PATH, yearBoardPath, type MyYear } from "@/lib/yearBoardKinds";
import { askInvite, askWhoSees, visIcon, visName, type Vis } from "./WhoSees";

const NEW_BOARD = "lively:new-board";
const IDEAS = ["2027 vision board", "Summer plans", "Glow up"];
const LIFTS = ["Bench press", "Squat", "Deadlift"].map((name) => ({ name, now: "" }));

export default function BoardSwitcher({ boards, current, main, mainName, albumsOn = false, year = null }: { boards: { id: string; name: string; visibility: Vis; ownerName?: string | null; editors?: number; album?: boolean }[]; current: string | null; /** Who sees your main Life Board. */ main: Vis; /** What you call your main Life Board, if you named it. */ mainName?: string; albumsOn?: boolean; /** Your 2027 boards with friends, which have their own page. Null while they're switched off. */ year?: MyYear | null }) {
  const router = useRouter();
  const row = useRef<HTMLElement>(null);
  // With many boards, the one you're on may sit past the edge.
  useEffect(() => {
    const el = row.current, on = el?.querySelector<HTMLElement>(".on");
    // "New board" stays over the right edge, so the board you're on has to clear it too.
    if (!el || !on || on.offsetLeft + on.offsetWidth <= el.clientWidth - (el.querySelector<HTMLElement>(".add")?.offsetWidth ?? 0) - 22) return;
    // It lands just after the "who can see it" button, which stays put.
    el.scrollLeft = on.offsetLeft - (el.querySelector<HTMLElement>(".who-chip")?.offsetWidth ?? 0) - 22;
  }, [current, boards.length]);
  const here = boards.find((b) => b.id === current);
  const seen = here ? here.visibility : main;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [vis, setVis] = useState<Vis>("private");
  // null: still choosing. "blank": an empty board.
  const [type, setType] = useState<BoardTypeId | "blank" | null>(null);
  const [day, setDay] = useState("");
  const [lifts, setLifts] = useState(LIFTS);
  const [unit, setUnit] = useState<"lb" | "kg">("lb");
  const t: BoardType | null = type && type !== "blank" ? BOARD_TYPES[type] : null;
  function choose(k: BoardTypeId | "blank") {
    setType(k);
    setError("");
    setName(k === "blank" ? "" : BOARD_TYPES[k].name(Number(cityToday().slice(0, 4))));
    if (k !== "blank") setVis("private");
  }
  // Friends who can add to it, picked before it's made. null: not loaded.
  const [friends, setFriends] = useState<BoardPerson[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [allColours, setAllColours] = useState(false);
  useEffect(() => {
    if (open && !friends) call<{ friends: BoardPerson[] }>("/api/boards/friends", undefined, "GET").then((r) => setFriends(r.friends), () => {});
  }, [open]);
  const us = picked.length > 0 || !!t?.together;
  const looking = find.trim().toLowerCase();
  const friendsShown = (friends ?? []).filter((f) => (looking ? `${f.name} ${f.username ?? ""}`.toLowerCase().includes(looking) : true)).sort((a, b) => Number(picked.includes(b.id)) - Number(picked.includes(a.id))).slice(0, 12);
  const themes = Object.keys(BOARD_THEMES) as BoardThemeId[];
  const begin = () => { setType(null); setError(""); setPicked([]); setFind(""); setOpen(true); };
  const [theme, setTheme] = useState<BoardThemeId>("paper");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The "make a board to share" card at the end of the board opens this same form.
  useEffect(() => {
    const start = (e: Event) => { setVis((e as CustomEvent<Vis>).detail); begin(); };
    window.addEventListener(NEW_BOARD, start);
    return () => window.removeEventListener(NEW_BOARD, start);
  }, []);
  async function create() {
    const open = t?.ask === "lifts" ? lifts.find((x) => x.now.trim() && readRecord("weight", x.now) === null) : null;
    if (open) return setError(`Type just the number for ${open.name || "that lift"}, like 135.`);
    setBusy(true);
    setError("");
    try {
      const b = await call<{ id: string }>("/api/boards", { name, visibility: vis, friends: picked, ...(t ? { type, answers: { date: day, lifts, unit } } : { scratch: true, theme }) });
      router.push(`/board?b=${b.id}${t?.together && !friends ? "&invite=1" : t ? "" : "&design=1"}`);
      router.refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <nav ref={row} className="bswitch" aria-label="Your boards">
        {!here?.ownerName && (
          <button className="bswitch-chip who-chip" onClick={askWhoSees} aria-label={`Who can see this board: ${visName(seen, here?.editors)}. Change`}>
            <Icon name={visIcon(seen, here?.editors)} size={14} /> {visName(seen, here?.editors)} <Icon name="right" size={12} />
          </button>
        )}
        {/* The board you're on: tap its name to change it. */}
        {current ? <Link href="/board" className="bswitch-chip"><Icon name={visIcon(main)} size={12} /> {mainName || "Life Board"}</Link>
          : <button className="bswitch-chip on" aria-current="page" aria-label={`${mainName || "Life Board"}. Rename`} onClick={askRename}>{mainName || "Life Board"} <Icon name="edit" size={13} /></button>}
        {boards.map((b) => (
          <Fragment key={b.id}>{b.id === current && !b.ownerName ? <button className="bswitch-chip on" aria-current="page" aria-label={`${b.name}. Rename`} onClick={askRename}>{b.name} <Icon name="edit" size={13} /></button> : <Link href={`/board?b=${b.id}`} className={`bswitch-chip ${current === b.id ? "on" : ""}`} aria-current={current === b.id ? "page" : undefined}>
            <Icon name={b.ownerName ? "people" : visIcon(b.visibility, b.editors)} size={12} /> {b.ownerName ? `${b.ownerName.split(" ")[0]}'s ${b.name}` : b.name}
            {(b.ownerName || ((b.editors ?? 0) > 0 && b.id !== current)) && <span className="bswitch-together">Together</span>}
          </Link>}
          {b.id === current && !b.ownerName && <button className="bswitch-chip" onClick={askInvite}><Icon name="adduser" size={14} /> Invite</button>}</Fragment>
        ))}
        {year && (year.boards.length
          ? year.boards.map((b) => <Link key={b.id} href={yearBoardPath(b.id)} className="bswitch-chip"><Icon name="spark" size={12} /> {b.name}<span className="bswitch-together">Together</span></Link>)
          : <Link href={YEAR_PATH} className="bswitch-chip"><Icon name="spark" size={12} /> {year.invites.length ? `You're invited: ${year.invites[0].name}` : `${YEAR} with friends`}</Link>)}
        <button className={`bswitch-chip add ${current ? "small" : ""}`} aria-label="New board" onClick={begin}><Icon name="plus" size={12} /> <span>New board</span></button>
      </nav>
      {open && (
        <div className="modal-back" onClick={() => setOpen(false)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="New board" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              {type ? <button className="btn sm" onClick={() => setType(null)}><Icon name="back" size={14} /> Kinds of boards</button> : <h2 style={{ margin: 0 }}>What's this board for?</h2>}
              <button className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}><Icon name="x" size={18} /></button>
            </div>
            {!type && (
              <div className="bt-grid">
                {(Object.keys(BOARD_TYPES) as BoardTypeId[]).filter((k) => k !== "album" || albumsOn).map((k) => (
                  <button key={k} className="bt" onClick={() => choose(k)}><img src={BOARD_TYPES[k].photo} alt="" referrerPolicy="no-referrer" /><b>{BOARD_TYPES[k].label}{BOARD_TYPES[k].together && <i className="bswitch-together">Together</i>}</b><span>{BOARD_TYPES[k].hint}</span></button>
                ))}
                <button className="bt blank" onClick={() => choose("blank")}><Icon name="plus" size={20} /><b>Start from scratch</b><span>An empty board. Add shapes, words, photos and sections yourself</span></button>
              </div>
            )}
            {type && <>
            {t && <div className="bt-top"><img src={t.photo} alt="" referrerPolicy="no-referrer" /><div><h2>{type === "album" ? t.label : `${t.label} board`}</h2><p>{type === "album" ? "Everyone in it adds their photos, and only they can see it." : `Comes with ${t.sections.map((s) => s.name).join(", ")}. Rename, move or delete any of it.`}</p></div></div>}
            {!t && <div><h2 style={{ margin: "0 0 4px" }}>Start from scratch</h2><p className="muted small" style={{ margin: 0 }}>It opens empty, and you place everything yourself. Pick colours to start with. You can change them any time.</p></div>}
            <div className="field">
              <label htmlFor="nb-name">{type === "goal" ? "What's the goal?" : "Name"}</label>
              <input id="nb-name" value={name} maxLength={60} placeholder={type === "goal" ? "e.g. Become an electrician" : type === "album" ? "e.g. Cottage weekend, Maya's birthday" : "e.g. Summer 2027"} onChange={(e) => setName(e.target.value)} />
              {!t && <div className="pills" style={{ marginTop: 6 }}>{IDEAS.map((x) => <button key={x} className="pill" onClick={() => setName(x)}>{x}</button>)}</div>}
            </div>
            {friends && (
              <div className="field">
                <label>{type === "album" ? "Who's in it" : "Friends who can add to it (optional)"}</label>
                {friends.length === 0 ? (
                  <p className="muted small" style={{ margin: 0 }}>Friends are people you follow who follow you back. You can invite them after you make it. <Link href="/friends" className="linkish">Find friends</Link></p>
                ) : <>
                  {friends.length > 12 && <input value={find} placeholder="Search your friends" aria-label="Search your friends" style={{ marginBottom: 8 }} onChange={(e) => setFind(e.target.value)} />}
                  <div className="nb-friends" role="group" aria-label="Friends">
                    {friendsShown.map((f) => {
                      const on = picked.includes(f.id);
                      return <button key={f.id} type="button" className={`pill ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setPicked((xs) => (on ? xs.filter((x) => x !== f.id) : xs.length < 20 ? [...xs, f.id] : xs))}><span className="invite-av">{on ? <Icon name="check" size={14} /> : f.name.slice(0, 1).toUpperCase()}</span>{f.name}</button>;
                    })}
                    {friendsShown.length === 0 && <span className="muted small">No friend by that name.</span>}
                  </div>
                  {picked.length > 0 && <p className="muted small" style={{ margin: "8px 0 0" }}>{type === "album" ? "They get a notification, see every photo and can add their own." : "They get a notification and can add saves, words and photos. Only you can rename or delete it."}</p>}
                </>}
              </div>
            )}
            {!t && (
              <div className="field">
                <label>Colours</label>
                {allColours ? <Swatches all value={theme} onPick={setTheme} /> : (
                  <div className="theme-swatches all">
                    {[...new Set([...themes.slice(0, 6), theme])].map((k) => <Swatch key={k} theme={k} on={theme === k} onPick={() => setTheme(k)} />)}
                  </div>
                )}
                {!allColours && <button type="button" className="linkish" style={{ marginTop: 10 }} onClick={() => setAllColours(true)}>Show all {themes.length} colours</button>}
              </div>
            )}
            {t?.ask === "date" && <div className="field"><label htmlFor="nb-day">Your anniversary (optional)</label><input id="nb-day" type="date" max={cityToday()} value={day} onChange={(e) => setDay(e.target.value)} /><p className="muted small" style={{ margin: "6px 0 0" }}>Puts a countdown to the next one on the board.</p></div>}
            {t?.ask === "lifts" && (
              <div className="field">
                <div className="row between"><label>Your lifts (optional)</label><div className="pills" role="group" aria-label="Unit">{(["lb", "kg"] as const).map((u) => <button key={u} type="button" className={`pill ${unit === u ? "on" : ""}`} aria-pressed={unit === u} onClick={() => setUnit(u)}>{u}</button>)}</div></div>
                {lifts.map((x, k) => {
                  const set = (d: Partial<typeof x>) => setLifts((l) => l.map((y, n) => (n === k ? { ...y, ...d } : y)));
                  return <div key={k} className="bt-lift"><input value={x.name} maxLength={80} aria-label="Lift" onChange={(e) => set({ name: e.target.value })} /><input inputMode="decimal" value={x.now} placeholder="Best" aria-label={`${x.name}: your best`} onChange={(e) => set({ now: e.target.value })} /></div>;
                })}
                <p className="muted small" style={{ margin: "6px 0 0" }}>They go on your personal records, with room for runs, reps and times too.</p>
              </div>
            )}
            {type !== "album" && <div className="field">
              <label>Who can see it</label>
              <div className="pills">
                {(["private", "friends", "public"] as const).map((v) => (
                  <button key={v} className={`pill ${vis === v ? "on" : ""}`} aria-pressed={vis === v} onClick={() => setVis(v)}>{v === "private" ? (us ? "Only us" : "Only me") : v === "friends" ? "Friends" : "Everyone"}</button>
                ))}
              </div>
              <p className="muted small" style={{ margin: "6px 0 0" }}>
                {vis === "private" ? (us ? "Just you and the friends you add." : "Private. You can share it later.") : vis === "friends" ? "People you follow who follow you back see it on your profile." : "Any member can see it on your profile."} Others see photos, titles and your words, never your notes or dates.
              </p>
            </div>}
            {error && <p className="error small">{error}</p>}
            <button className="btn primary block" disabled={!name.trim() || busy} onClick={create}>{busy ? "Creating..." : picked.length ? "Create and invite" : "Create board"}</button>
            </>}
          </div>
        </div>
      )}
    </>
  );
}

/** Shown under your board until you have a second one. */
export function ShareBoardPromo() {
  const start = (v: Vis) => window.dispatchEvent(new CustomEvent<Vis>(NEW_BOARD, { detail: v }));
  return (
    <div className="bshare-promo">
      <div>
        <b>Make a board with friends</b>
        <span>This one stays yours. Start another, like "Summer plans" or "Date ideas", and invite people to add to it.</span>
      </div>
      <button className="btn primary" onClick={() => start("friends")}><Icon name="people" size={16} /> New shared board</button>
    </div>
  );
}
