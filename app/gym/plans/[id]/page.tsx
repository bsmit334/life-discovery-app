import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ProgramPlan from "@/components/gym/ProgramPlan";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import OwnActions from "@/components/own/OwnActions";
import { helperLink } from "@/lib/helper";
import { listPieces } from "@/lib/boardBlocks";
import { readOwnGuide } from "@/lib/ownGuides";
import { daysAWeek, ownPlanId, ownSessions, ownWeeks } from "@/lib/ownKinds";
import { videosForSkills } from "@/lib/skillVideos";
import { loginUrl, pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fitness plan · Lively", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const g = await readOwnGuide(u, id, "program");
  if (g === "login") redirect(loginUrl(`/gym/plans/${id}`));
  if (!g) notFound();
  const p = g.data;
  const board = u && g.mine ? await listPieces(u.id, null) : { available: false };
  const sessions = ownSessions(p);
  const videos = await videosForSkills([...new Set(sessions.flatMap((s) => s.moves.flatMap((m) => m.skill ?? [])))], viewer);
  const copy = `/gym/plans/new?from=${g.id}`;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid own-page">
        <Link href="/gym?tab=mine" className="icon-btn" aria-label="Back to plans" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        {p.photo && <img className="own-photo" src={p.photo} alt="" />}
        <span className="muted small">{g.mine ? (g.hidden ? "Hidden by a curator. Only you can see it." : g.shared ? "Shared with other members" : "Only you can see this") : <>Fitness plan by <Link className="linkish" href={`/u/${g.by.username}`}>@{g.by.username}</Link></>}</span>
        <h1>{g.title}</h1>
        {p.about && <p className="own-about">{p.about}</p>}
        <OwnActions id={g.id} kind="program" mine={g.mine} shared={g.shared} hidden={g.hidden} admin={u?.role === "admin"} guest={!u} back="/gym?tab=mine" helper={g.mine && (await helperLink(u))} />
        <div className="hs-facts">
          <div><span className="muted small">How often</span><b>{daysAWeek(p)}</b></div>
          <div><span className="muted small">Length</span><b>{p.weeks} {p.weeks === 1 ? "week" : "weeks"}</b></div>
          {p.sessions.length > 0 && <div><span className="muted small">Workouts</span><b>{p.sessions.map((s) => s.name).join(", ")}</b></div>}
        </div>
        <ProgramPlan planId={ownPlanId(g.id)} weeks={ownWeeks(p)} sessions={sessions} videos={videos} guest={!u} tests={[]} title={g.title} href={`/gym/plans/${g.id}`} canChart={board.available}
          notYours={g.mine ? undefined : <Link className="btn primary" href={u ? copy : `/signup?next=${encodeURIComponent(copy)}`}>Save my own copy</Link>} />
        {p.basedOn && <p className="small muted">Based on {p.basedOn}.</p>}
        {!g.mine && <p className="small muted">Written by a member, not checked by a trainer. If something hurts, stop.</p>}
      </div>
    </main>
  );
}
