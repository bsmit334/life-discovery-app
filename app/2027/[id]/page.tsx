import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import JoinYear from "@/components/year/JoinYear";
import YearBoard from "@/components/year/YearBoard";
import { Big, People } from "@/components/year/bits";
import "@/components/year/board.css";
import { AppError } from "@/lib/errors";
import { userOrLogin } from "@/lib/joinLink";
import { getYearBoard, myYear } from "@/lib/yearBoards";
import { YEAR, yearBoardPath } from "@/lib/yearBoardKinds";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${YEAR} goals · Lively`, robots: { index: false } };

/** One board, for the people on it. Someone invited sees who's there and says yes or no first. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ invite?: string; goal?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await userOrLogin(yearBoardPath(id));
  const { boards, invites } = await myYear(u.id);
  const invite = invites.find((i) => i.id === id);
  if (!invite && !boards.some((b) => b.id === id)) notFound();
  const board = invite ? null : await getYearBoard(u.id, id).catch((e) => { if (e instanceof AppError && e.status === 404) notFound(); throw e; });
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        {board && <YearBoard key={id} initial={board} me={u.id} from={boards.filter((b) => b.id !== id && b.mine > 0).map((b) => ({ id: b.id, name: b.name }))} askInvite={sp.invite === "1"} openGoal={sp.goal} />}
        {invite && (
          <div className="yb"><header className="yb-hero">
            <Big />
            <h1>{invite.from} invited you to {invite.name}</h1>
            <p>Add your goals and things you want to try. Everyone on the board sees them, and you cheer each other on through the year.</p>
            <People people={invite.people} />
            <JoinYear id={id} />
          </header></div>
        )}
      </div>
    </main>
  );
}
