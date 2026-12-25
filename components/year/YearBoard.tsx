"use client";
// A 2027 board: your goals, things to do together, and everyone else's list to cheer on.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import { GOAL_IDEAS, MAX_NAME, TOGETHER_IDEAS, YEAR, YEAR_PATH, firstName, listNames, yearLine, type NewGoal, type YearBoard as Board, type YearGoal } from "@/lib/yearBoardKinds";
import Avatar from "../Avatar";
import Icon from "../Icon";
import SupportCard from "../SupportCard";
import InviteSheet from "../invite/InviteSheet";
import AddGoal from "./AddGoal";
import GoalRow, { type GoalActs } from "./GoalRow";
import GoalSheet from "./GoalSheet";
import InviteYear from "./InviteYear";
import ShareYear from "./ShareYear";
import { Big, People } from "./bits";

const REFRESH_MS = 30_000;
/** Goals of a friend's to show before "See all". */
const FEW = 8;

export default function YearBoard({ initial, me, from, askInvite, openGoal = "" }: { initial: Board; me: string; /** Your other boards with a list on them, to start from. */ from: { id: string; name: string }[]; askInvite?: boolean; /** A goal to open straight away. */ openGoal?: string }) {
  const router = useRouter();
  const [b, setB] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [support, setSupport] = useState(false);
  const [sheet, setSheet] = useState<"" | "invite" | "share" | "more">(askInvite ? "invite" : "");
  const [openId, setOpenId] = useState(openGoal);
  const [plan, setPlan] = useState<YearGoal | null>(null);
  const [all, setAll] = useState<string[]>([]);
  const api = `/api/year-boards/${b.id}`;
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 3000); }, []);

  // Friends add and cheer while the page is open. An answer that left before a change of ours is out of date.
  const edits = useRef(0);
  const look = useCallback(async () => {
    const at = edits.current;
    try {
      const next = await call<Board>(api, undefined, "GET");
      if (at === edits.current) setB(next);
    } catch { /* the next look may work */ }
  }, [api]);
  useEffect(() => {
    const seen = () => { if (document.visibilityState === "visible") look(); };
    const t = setInterval(seen, REFRESH_MS);
    document.addEventListener("visibilitychange", seen);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", seen); };
  }, [look]);

  async function save(url: string, body: unknown, method = "POST"): Promise<boolean> {
    edits.current++;
    setBusy(true);
    try {
      const r = await call<{ board: Board; support?: string }>(url, body, method);
      setB(r.board);
      if (r.support) setSupport(true);
      return true;
    } catch (e) {
      say((e as Error).message);
      return false;
    } finally {
      edits.current++;
      setBusy(false);
    }
  }
  const add = (together: boolean) => (goals: NewGoal[]) => save(api, { action: "add", goals, together });
  const goal = (g: YearGoal) => `/api/year-boards/goals/${g.id}`;
  const acts: GoalActs = {
    done: (g) => { save(goal(g), { done: !g.doneOn }, "PATCH"); },
    one: async (g) => { if (await save(goal(g), { action: "log", amount: 1 })) say("Added"); },
    open: (g) => setOpenId(g.id),
    cheer: (g, word) => { save(goal(g), { action: "cheer", word }); },
    copy: async (g) => { if (await add(false)([{ title: g.title, activityId: g.activity?.id, ...(g.kind === "reach" ? {} : { kind: g.kind, target: g.target, unit: g.unit }) }])) say("On your list too"); },
  };

  const people = new Map(b.people.map((p) => [p.id, p]));
  const mine = b.goals.filter((g) => g.userId === me && !g.together), together = b.goals.filter((g) => g.together);
  const have = new Set(mine.map((g) => g.title.toLowerCase()));
  const row = (g: YearGoal) => <GoalRow key={g.id} g={g} me={me} people={people} have={have.has(g.title.toLowerCase())} busy={busy} acts={acts} />;
  const weekly = b.goals.filter((g) => g.kind === "week").length;
  const done = b.goals.filter((g) => g.doneOn).length, total = b.goals.length - weekly;
  const friends = b.people.filter((p) => p.id !== me);
  // On your own it's just your goals. The parts for friends show up once you've asked someone.
  const alone = !friends.length, solo = alone && !b.waiting.length && !together.length;
  const opened = b.goals.find((g) => g.id === openId);

  return (
    <div className="yb">
      <header className="yb-hero">
        <Big />
        <h1>{b.name}</h1>
        <p>{yearLine(done, total, undefined, weekly)}</p>
        {done > 0 && cityToday() >= `${YEAR}-01-01` && <div className="yb-bar" aria-hidden="true"><i style={{ width: `${(done / total) * 100}%` }} /></div>}
        {!solo && <div className="yb-who"><People people={b.people} />{b.waiting.length > 0 && <span>Waiting on {listNames(b.waiting.map((p) => firstName(p.name)))}</span>}</div>}
        <div className="yb-do">
          <button className={`btn ${solo ? "yb-ghost" : "yb-go"}`} onClick={() => setSheet("invite")}><Icon name="adduser" size={18} /> Invite friends</button>
          {mine.some((g) => !g.onlyMe) && <button className="btn yb-ghost" onClick={() => setSheet("share")}><Icon name="share" size={16} /> Share my list</button>}
          <button className="btn yb-ghost yb-more" aria-label="More" onClick={() => setSheet("more")}><Icon name="dots" size={18} /></button>
        </div>
      </header>
      {support && <SupportCard />}
      <div className="yb-sheets">
        <section className="yb-sheet yb-mine">
          <h2>{solo ? "My goals" : "My list"}</h2>
          {mine.length > 0 && <ul>{mine.map(row)}</ul>}
          <AddGoal placeholder="A goal or something to try" ideas={GOAL_IDEAS} have={mine.map((g) => g.title)} busy={busy} alone={alone} onAdd={add(false)}>
            {!mine.length && from.map((f) => <button key={f.id} type="button" disabled={busy} onClick={() => save(api, { action: "bring", from: f.id })}><Icon name="copy" size={14} /> Copy my list from {f.name}</button>)}
          </AddGoal>
        </section>
        {!solo && <section className="yb-sheet yb-together">
          <h2>Together</h2>
          {together.length > 0 ? <ul>{together.map(row)}</ul> : <p>Things to do as a group. Anyone can add one, say they&apos;re in, or tick it off.</p>}
          <AddGoal placeholder="Something to do together" ideas={TOGETHER_IDEAS} have={together.map((g) => g.title)} busy={busy} alone={alone} together onAdd={add(true)} />
        </section>}
        {friends.map((p, n) => {
          const list = b.goals.filter((g) => g.userId === p.id && !g.together), few = all.includes(p.id) ? list : list.slice(0, FEW);
          const d = list.filter((g) => g.doneOn).length, n1 = list.filter((g) => g.kind !== "week").length;
          return (
            <section key={p.id} className={`yb-sheet yb-c${n % 5}`}>
              <h2><Link href={`/u/${p.username}`}><Avatar p={p} size={32} /> {firstName(p.name)}</Link>{n1 > 0 && <small>{d} of {n1} done</small>}</h2>
              {list.length ? <ul>{few.map(row)}</ul> : <p>{firstName(p.name)} hasn&apos;t added anything yet.</p>}
              {few.length < list.length && <button type="button" className="yb-chip" onClick={() => setAll([...all, p.id])}>See all {list.length}</button>}
            </section>
          );
        })}
        {alone && (
          <section className="yb-sheet yb-c0 yb-empty">
            <h2>{solo ? "Want company?" : `Who's doing ${YEAR} with you?`}</h2>
            <p>{solo ? "Invite friends any time. They add their own goals, you cheer each other on, and you can keep any goal to yourself." : "Your friends' lists show up here once they join, so you can cheer each other on."}</p>
            <button className="btn primary" onClick={() => setSheet("invite")}>Invite friends</button>
          </section>
        )}
      </div>
      <p className="muted small yb-foot">{solo ? "Only you can see this." : "Only the people on this board can see it."}</p>
      {sheet === "invite" && <InviteYear board={b} onSent={look} onClose={() => setSheet("")} />}
      {sheet === "share" && <ShareYear boardId={b.id} goals={mine.filter((g) => !g.onlyMe)} onClose={() => setSheet("")} />}
      {sheet === "more" && <More b={b} me={me} api={api} onBoard={setB} say={say} onClose={() => setSheet("")} onGone={() => { router.push(YEAR_PATH); router.refresh(); }} />}
      {opened && !plan && (
        <GoalSheet key={opened.id} g={opened} me={me} people={people} alone={alone} busy={busy} onClose={() => setOpenId("")} onPlan={(g) => { setOpenId(""); setPlan(g); }}
          onLog={(g, log) => save(goal(g), { action: "log", ...log })} onUnlog={(g, log) => save(goal(g), { action: "unlog", log })} onChange={(g, patch) => save(goal(g), patch, "PATCH")}
          onRemove={async (g) => { if (await save(goal(g), undefined, "DELETE")) setOpenId(""); }} />
      )}
      {plan && <InviteSheet title={plan.title} source={{ title: plan.title, activityId: plan.activity?.id }} onClose={() => setPlan(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

/** The name, the invite link, who's on it, and ways off it. */
function More({ b, me, api, onBoard, say, onClose, onGone }: { b: Board; me: string; api: string; onBoard: (b: Board) => void; say: (m: string) => void; onClose: () => void; onGone: () => void }) {
  const owner = b.ownerId === me, alone = b.people.length < 2;
  const [name, setName] = useState(b.name);
  const [sure, setSure] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); } catch (e) { say((e as Error).message); }
    setBusy(false);
    setSure("");
  }
  const change = (patch: unknown) => run(async () => onBoard(await call<Board>(api, patch, "PATCH")));
  // Tap once to be asked, again to do it.
  const twice = (key: string, label: string, ask: string, act: () => Promise<void>) =>
    <button type="button" className={`btn block ${sure === key ? "danger" : ""}`} disabled={busy} onClick={() => (sure === key ? run(act) : setSure(key))}>{sure === key ? ask : label}</button>;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label="Board settings" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>{b.name}</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button></div>
        {owner && (
          <>
            <form className="yb-rename" onSubmit={(e) => { e.preventDefault(); change({ name }); }}>
              <input value={name} maxLength={MAX_NAME} aria-label="Name of the board" onChange={(e) => setName(e.target.value)} />
              <button className="btn" disabled={busy || !name.trim() || name === b.name}>Rename</button>
            </form>
            <label className="tick"><input type="checkbox" checked={!!b.link} disabled={busy} onChange={(e) => change({ link: e.target.checked })} /> <span>Invite link is {b.link ? "on. Anyone with it can join. Turning it off stops links already sent" : "off. Only friends can be invited"}.</span></label>
          </>
        )}
        <div>
          <h3>On this board</h3>
          {b.people.map((p) => (
            <div key={p.id} className="yb-person">
              <Link href={`/u/${p.username}`}><Avatar p={p} size={36} /> <span>{p.id === me ? "You" : p.name}{p.id === b.ownerId ? " (made it)" : ""}</span></Link>
              {owner && p.id !== me && <button type="button" className={`btn sm ${sure === p.id ? "danger" : ""}`} disabled={busy} onClick={() => (sure === p.id ? run(async () => { await call(api, { action: "leave", who: p.id }); onBoard(await call<Board>(api, undefined, "GET")); }) : setSure(p.id))}>{sure === p.id ? "Take off with their list" : "Take off"}</button>}
            </div>
          ))}
        </div>
        <Link href={`${YEAR_PATH}?new=1`} className="btn block">Start another board</Link>
        {!alone && twice("leave", "Leave this board", "Leave and remove my list", async () => { await call(api, { action: "leave" }); onGone(); })}
        {owner && twice("delete", "Delete this board", alone ? "Yes, delete it" : "Delete it for everyone", async () => { await call(api, undefined, "DELETE"); onGone(); })}
      </div>
    </div>
  );
}
