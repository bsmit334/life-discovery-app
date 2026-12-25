"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { YEAR, YEAR_PATH, yearBoardPath, yearLine, type MyYear } from "@/lib/yearBoardKinds";
import Icon from "../Icon";
import { Big, People } from "./bits";
import "./board.css";

/** Listed in components/accounts.ts, so each account on a phone keeps its own. */
const KEY = "lively-hidden-year-board";

/** The 2027 board on Home: an invite to answer, the board you're on, or a way to start one. `offer` is whether to suggest starting. */
export default function HomeYear({ year, offer }: { year: MyYear; offer: boolean }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === String(YEAR)); } catch { /* storage blocked */ } }, []);
  const [invite] = year.invites, [b] = year.boards;
  if (invite) return (
    <Link href={yearBoardPath(invite.id)} className="yb-home">
      <Big /><b>{invite.from} invited you to {invite.name}</b><span>Add your goals and cheer each other on.</span><People people={invite.people} size={30} />
      <span className="btn yb-go">Take a look</span>
    </Link>
  );
  if (b) return (
    <Link href={year.boards.length > 1 ? YEAR_PATH : yearBoardPath(b.id)} className="yb-home small">
      <Big /><b className="ellipsis">{b.name}</b><span>{b.mine ? yearLine(b.done, b.total) : "Add your first goal"}</span><People people={b.people} size={26} max={4} />
    </Link>
  );
  if (!offer || hidden) return null;
  return (
    <div className="yb-home">
      <Big /><b>What are you doing in {YEAR}?</b><span>Make a board with your friends. Everyone adds goals and things to try, and you cheer each other on.</span>
      <Link href={YEAR_PATH} className="btn yb-go">Start a board</Link>
      <button type="button" className="yb-hide" aria-label={`Hide the ${YEAR} board`} onClick={() => { setHidden(true); try { localStorage.setItem(KEY, String(YEAR)); } catch { /* hidden until the page reloads */ } }}><Icon name="x" size={16} /></button>
    </div>
  );
}
