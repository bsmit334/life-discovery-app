import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import Nav from "@/components/Nav";
import RefCapture from "@/components/RefCapture";
import JoinYear from "@/components/year/JoinYear";
import { Big, People } from "@/components/year/bits";
import "@/components/year/board.css";
import { INVITE_CODE_RE } from "@/lib/communities";
import { recordInviteOpen } from "@/lib/growth";
import { currentUser } from "@/lib/session";
import { yearPreview } from "@/lib/yearBoards";
import { YEAR, YEAR_PATH, firstName, yearBoardPath, yearJoinPath } from "@/lib/yearBoardKinds";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ ref?: string }> };
const refOf = (v: unknown) => (typeof v === "string" && INVITE_CODE_RE.test(v) ? v : undefined);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const p = await yearPreview(token, null, refOf(sp.ref));
  if (!p) return { title: "Lively", robots: { index: false } };
  const title = `${firstName(p.from.name)} wants you on ${p.name}`;
  const description = "Add your goals and things you want to try, and cheer each other on through the year. Free.";
  const image = `/api/og/year/${token}`;
  return { title: `${title} · Lively`, description, robots: { index: false }, openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

/** A board's invite link. Anyone can open it; joining takes an account. */
export default async function Page({ params, searchParams }: Props) {
  const [{ token }, sp, u] = await Promise.all([params, searchParams, currentUser()]);
  const ref = refOf(sp.ref);
  const p = await yearPreview(token, u?.id ?? null, ref);
  if (p?.joined) redirect(yearBoardPath(p.id));
  const here = encodeURIComponent(yearJoinPath(token, ref));
  if (p) {
    const ua = (await headers()).get("user-agent");
    after(() => recordInviteOpen(p.from.id, u?.id ?? null, ua));
  }
  return (
    <main className={`page ${u ? "" : "guest-invite"}`}>
      {/* A guest answering an invite gets one question, not the whole app's menus on top of it. */}
      {u ? <Nav admin={u.role === "admin"} name={u.name} />
        : <header className="invite-top"><Link href="/" aria-label="Lively, home"><img src="/brand/lively-logo.png" alt="Lively" /></Link><Link href={`/login?next=${here}`} className="btn sm">Log in</Link></header>}
      {ref && <RefCapture code={ref} source="invite" />}
      <div className="mid yb">
        <header className="yb-hero">
          <Big />
          {p ? (
            <>
              <h1>{firstName(p.from.name)} wants you on {p.name}</h1>
              <p>Add your goals and things you want to try. Everyone on the board sees them, and you cheer each other on through the year.</p>
              <div className="yb-who"><People people={p.people} />{p.goals > 0 && <span>{p.goals} {p.goals === 1 ? "thing" : "things"} on it already</span>}</div>
              {p.full ? <p>This board is full. <Link href={YEAR_PATH} className="linkish">Start your own</Link></p>
                : u ? <JoinYear token={token} />
                : <div className="yb-join"><Link href={`/signup?next=${here}`} className="btn yb-go">Join, it&apos;s free</Link></div>}
            </>
          ) : (
            <>
              <h1>This invite link is off</h1>
              <p>Ask your friend for a new one, or start your own {YEAR} board.</p>
              <div className="yb-join"><Link href={YEAR_PATH} className="btn yb-go">Start a board</Link></div>
            </>
          )}
        </header>
      </div>
    </main>
  );
}
