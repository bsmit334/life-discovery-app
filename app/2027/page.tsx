import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import StartYear from "@/components/year/StartYear";
import { Big, People } from "@/components/year/bits";
import "@/components/year/board.css";
import { GUEST_ID, currentUser } from "@/lib/session";
import { myYear } from "@/lib/yearBoards";
import { GOAL_IDEAS, TOGETHER_IDEAS, YEAR, yearBoardPath, yearLine } from "@/lib/yearBoardKinds";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: `Make a ${YEAR} board with friends · Lively`,
  description: "Everyone adds goals and things to try, and you cheer each other on through the year. Free.",
};

/** Your 2027 boards, or a way to start one. With just one board, it opens. ?new=1 stays here to start another. */
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [u, sp] = await Promise.all([currentUser(), searchParams]);
  const { available, boards, invites } = await myYear(u?.id ?? GUEST_ID);
  if (!available) redirect(u ? "/board" : "/");
  if (boards.length === 1 && !invites.length && sp.new !== "1") redirect(yearBoardPath(boards[0].id));
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid yb">
        {[...invites.map((i) => ({ ...i, line: `${i.from} invited you` })), ...boards.map((b) => ({ ...b, line: yearLine(b.done, b.total) }))].map((b) => (
          <Link key={b.id} href={yearBoardPath(b.id)} className="yb-home small"><Big /><b className="ellipsis">{b.name}</b><span>{b.line}</span><People people={b.people} size={26} max={4} /></Link>
        ))}
        <header className="yb-hero">
          <Big />
          <h1>Do {YEAR} with your friends</h1>
          <p>One board for all of you. Everyone adds goals and things to try, and you cheer each other on through the year.</p>
          <StartYear guest={!u} />
        </header>
        <div className="yb-sheets">
          <section className="yb-sheet yb-mine"><h2>Your list could have</h2><ul className="yb-eg">{GOAL_IDEAS.slice(0, 5).map((g) => <li key={g.title}>{g.title}</li>)}</ul></section>
          <section className="yb-sheet yb-together"><h2>Things to do together</h2><ul className="yb-eg">{TOGETHER_IDEAS.map((g) => <li key={g.title}>{g.title}</li>)}</ul></section>
        </div>
      </div>
    </main>
  );
}
