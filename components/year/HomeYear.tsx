"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { YEAR, YEAR_PATH, goalLine, yearBoardPath, yearLine, type MyYear, type YearBoard, type YearGoal } from "@/lib/yearBoardKinds";
import Icon from "../Icon";
import { Add, Bar } from "./GoalRow";
import { Big, People } from "./bits";
import "./board.css";

/** Listed in components/accounts.ts, so each account on a phone keeps its own. */
const KEY = "lively-hidden-year-board";

/** Your 2027 goals on Home: an invite to answer, the board you're on, with a few goals to add progress to, or a way to start one. `offer` is whether to suggest starting. */
export default function HomeYear({ year, offer }: { year: MyYear; offer: boolean }) {
  const [hidden, setHidden] = useState(false);
  const router = useRouter();
  const [quick, setQuick] = useState(year.quick);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function one(g: YearGoal) {
    setBusy(g.id);
    setErr("");
    try {
      const { board } = await call<{ board: YearBoard }>(`/api/year-boards/goals/${g.id}`, { action: "log", amount: 1 });
      setQuick((q) => q.map((x) => board.goals.find((y) => y.id === x.id) ?? x));
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === String(YEAR)); } catch { /* storage blocked */ } }, []);
  const [invite] = year.invites, [b] = year.boards;
  if (invite) return (
    <Link href={yearBoardPath(invite.id)} className="yb-home">
      <Big /><b>{invite.from} invited you to {invite.name}</b><span>Add your goals and cheer each other on.</span><People people={invite.people} size={30} />
      <span className="btn yb-go">Take a look</span>
    </Link>
  );
  if (b && quick.length) return (
    <section className="yb-home yb-track">
      <Link href={yearBoardPath(b.id)}><Big /><b className="ellipsis">{b.name}</b><span>{yearLine(b.done, b.total, undefined, b.weekly)}</span></Link>
      <ul>{quick.map((g) => (
        <li key={g.id}>
          <div className="yb-line"><Link href={yearBoardPath(b.id)} className="yb-title"><b>{g.title}</b><span className="yb-of" role="status">{g.doneOn ? "Done. Nice work" : goalLine(g)}</span></Link><Add g={g} busy={!!busy} one={one} open={(x) => router.push(`${yearBoardPath(b.id)}?goal=${x.id}`)} /></div>
          <Bar g={g} />
        </li>
      ))}</ul>
      {err && <p role="alert">{err}</p>}
    </section>
  );
  if (b) return (
    <Link href={year.boards.length > 1 ? YEAR_PATH : yearBoardPath(b.id)} className="yb-home small">
      <Big /><b className="ellipsis">{b.name}</b><span>{b.mine ? yearLine(b.done, b.total, undefined, b.weekly) : "Add your first goal"}</span><People people={b.people} size={26} max={4} />
    </Link>
  );
  if (!offer || hidden) return null;
  return (
    <div className="yb-home">
      <Big /><b>What are you going for in {YEAR}?</b><span>Set your New Year&apos;s goals and track them all year, on your own or with friends.</span>
      <Link href={YEAR_PATH} className="btn yb-go">Set my goals</Link>
      <button type="button" className="yb-hide" aria-label={`Hide ${YEAR} goals`} onClick={() => { setHidden(true); try { localStorage.setItem(KEY, String(YEAR)); } catch { /* hidden until the page reloads */ } }}><Icon name="x" size={16} /></button>
    </div>
  );
}
