import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import Nav from "@/components/Nav";
import PlanInvite from "@/components/invite/PlanInvite";
import DateInvite from "@/components/date/DateInvite";
import { loadAsk } from "@/lib/dateAsk";
import { GUEST_COOKIE } from "@/lib/planGuests";
import RefCapture from "@/components/RefCapture";
import { currentUser } from "@/lib/session";
import { getSharedPage, recordShareView } from "@/lib/growth";
import { linkedBoard, linkedOther, type SharedBoard } from "@/lib/boards";
import SharedBoardView from "@/components/board/SharedBoardView";
import { dateLabel } from "@/components/events/format";

/** Whose photos are on it: a public page has to say so. */
function creditsOf(b: SharedBoard) {
  const media = b.tiles.filter((t) => !t.cover && !b.style.photos[t.id]).flatMap((t) => (t.activity ? [t.activity.media] : []));
  const sites = new Map(media.flatMap((m) => (m.site ? [[m.site.url, m.site] as const] : [])));
  return { sites: [...sites.values()], map: media.some((m) => !m.site && m.mapTile) };
}

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const p = await getSharedPage(token).catch(() => null);
  if (!p) return { title: "Lively" };
  const title = p.kind === "board" ? (p.boardId ? `${p.name}, by ${p.owner.name}` : `${p.owner.name}'s Life Board`) : p.isDate ? p.title : `${p.title}: are you in?`;
  const description = p.kind === "plan" && p.isDate
    ? `${p.owner.name} picked a few ideas for you. Choose one and a day, no account needed.`
    : p.kind === "board"
    ? p.counts.saved < 2 ? `A board ${p.owner.name} made. Make your own on Lively.` : `${p.counts.saved} things ${p.owner.name} wants to try around the city. Make your own on Lively.`
    : [[p.planDate ? dateLabel(p.planDate) : "", p.timeText].filter(Boolean).join(", "), `${p.owner.name} wants to know if you're in`, "Answer with just your first name"].filter(Boolean).join(". ") + ".";
  // The address changes with the poster, so a new look isn't hidden behind a chat app's saved copy.
  const image = `/api/og/s/${token}${p.kind === "plan" ? `?v=${encodeURIComponent([p.look, p.planDate, p.timeText].join("-"))}` : ""}`;
  return {
    title: `${title} · Lively`, description, robots: { index: false },
    openGraph: { title, description, type: "website", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** A Life Board or plan someone shared. Anyone with the link can open it, no account needed. */
export default async function Page({ params }: Props) {
  const { token } = await params;
  const [p, u] = await Promise.all([getSharedPage(token), currentUser()]);
  if (!p) notFound();
  const ask = p.kind === "plan" && p.isDate ? await loadAsk(p.planId, { userId: u?.id, key: (await cookies()).get(GUEST_COOKIE)?.value }) : null;
  if (p.kind === "plan" && p.isDate && !ask) notFound();
  const ua = (await headers()).get("user-agent");
  after(() => recordShareView(token, p.owner.id, u?.id ?? null, ua));
  // Open to everyone and shown the way it was designed: the link shows that too, not a plain grid.
  const designed = p.kind === "board" ? await (p.boardId ? linkedOther(p.owner.id, p.boardId, u?.id ?? null) : linkedBoard(p.owner.id, u?.id ?? null)).catch(() => null) : null;
  // Another board only opens as it was designed: with nothing to show (they've blocked each other), there's no page.
  if (p.kind === "board" && p.boardId && !designed) notFound();
  const boardName = p.kind === "board" && p.boardId ? `${p.name}, by ${p.owner.name}` : `${p.owner.name}'s Life Board`;
  const credits = designed ? creditsOf(designed) : null;
  const guestInvite = p.kind === "plan" && !u;
  const join = `/signup?next=${encodeURIComponent(`/s/${token}`)}`;
  return (
    <main className={`page ${guestInvite ? "guest-invite" : ""}`}>
      {/* A guest answering an invite gets one question, not the whole app's menus on top of it. */}
      {guestInvite
        ? <header className="invite-top"><Link href="/" aria-label="Lively, home"><img src="/brand/lively-logo.png" alt="Lively" /></Link><Link href={`/login?next=${encodeURIComponent(`/s/${token}`)}`} className="btn sm">Log in</Link></header>
        : <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />}
      <RefCapture code={p.owner.inviteCode} source="share" />
      <div className="mid stack">
        {p.kind === "board" ? (
          <>
            {designed ? (
              <>
                <h1 className="sr-only">{boardName}</h1>
                {p.boardId && <p className="muted small center" style={{ margin: 0 }}>A board by {p.owner.name}</p>}
                <SharedBoardView board={designed} />
                {(credits!.sites.length > 0 || credits!.map) && (
                  <p className="muted small center" style={{ margin: 0, overflowWrap: "anywhere" }}>
                    {credits!.sites.length > 0 && <>Photos: {credits!.sites.map((c, i) => <span key={c.url}>{i > 0 && ", "}<a href={c.url} target="_blank" rel="noreferrer nofollow">{c.label}</a></span>)}. </>}
                    {credits!.map && <>Maps © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors.</>}
                  </p>
                )}
              </>
            ) : <>
            <div className="center stack" style={{ gap: 4 }}>
              <span className="muted small">Life Board</span>
              <h1 style={{ margin: 0 }}>{p.owner.name}&apos;s Life Board</h1>
              <p className="muted" style={{ margin: 0 }}>{p.counts.saved} things to try{p.counts.tried ? ` · ${p.counts.tried} tried` : ""}</p>
            </div>
            {p.tiles.length === 0 ? <p className="muted center">Nothing on this board yet.</p> : (
              <div className="share-grid">
                {p.tiles.map((t, i) => {
                  const inner = (
                    <>
                      {t.image ? <img src={t.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <div className="share-tile-fill" style={{ background: t.gradient }} />}
                      <div className="share-tile-text"><b>{t.title}</b>{t.state && <span>{t.state}</span>}</div>
                    </>
                  );
                  return t.href ? <Link key={i} href={t.href} className="share-tile">{inner}</Link> : <div key={i} className="share-tile">{inner}</div>;
                })}
              </div>
            )}
            </>}
            <div className="panel center stack">
              <h2 style={{ margin: 0 }}>Make your own Life Board</h2>
              <p className="muted" style={{ margin: 0 }}>Save the things you want to try, plan them with friends and keep track of the ones you loved. Free.</p>
              <Link href={u ? "/board" : join} className="btn primary block">{u ? "Go to my Life Board" : "Join Lively"}</Link>
            </div>
          </>
        ) : ask ? (
          <DateInvite token={token} initial={ask} title={p.title} look={p.look} member={!!u} />
        ) : (
          <PlanInvite token={token} plan={p} user={u} />
        )}
      </div>
    </main>
  );
}
