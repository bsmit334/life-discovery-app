import Link from "next/link";
import Nav from "@/components/Nav";
import SharedBoardView from "@/components/SharedBoardView";
import { userOrLogin } from "@/lib/joinLink";
import { getSharedBoard } from "@/lib/friends";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { code } = await searchParams;
  const u = await userOrLogin(`/shared/${id}${code ? `?code=${encodeURIComponent(code)}` : ""}`);
  let board = null;
  let off = false;
  try {
    board = await getSharedBoard(id, u.id, code);
  } catch (e) {
    if (e instanceof AppError && e.status === 503) off = true;
    else throw e;
  }
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href="/friends" className="muted small">Back to friends and plans</Link>
        {board ? (
          <SharedBoardView initial={board} meId={u.id} code={code} />
        ) : (
          <div className="panel center narrow" style={{ marginTop: 16 }}>
            <h2>{off ? "Shared boards aren't switched on yet" : "This board isn't available"}</h2>
            <p className="muted">{off ? "It needs a quick database update. Try again soon." : "It may have been deleted, or the link is missing part of its code."}</p>
          </div>
        )}
      </div>
    </main>
  );
}
