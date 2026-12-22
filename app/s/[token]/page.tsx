import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import Nav from "@/components/Nav";
import RefCapture from "@/components/RefCapture";
import { currentUser } from "@/lib/session";
import { getSharedPage, recordShareView } from "@/lib/growth";
import { dateLabel } from "@/components/events/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const p = await getSharedPage(token).catch(() => null);
  if (!p) return { title: "Lively" };
  const title = p.kind === "board" ? `${p.owner.name}'s Life Board` : `${p.title}: are you in?`;
  const description = p.kind === "board"
    ? `${p.counts.saved} things ${p.owner.name} wants to try around the city. Make your own on Lively.`
    : `${[p.planDate ? dateLabel(p.planDate) : "", p.timeText].filter(Boolean).join(", ")}. ${p.goingCount} going. ${p.owner.name} shared this plan on Lively.`;
  const image = `/api/og/s/${token}`;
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
  const ua = (await headers()).get("user-agent");
  after(() => recordShareView(token, p.owner.id, u?.id ?? null, ua));
  const join = `/signup?next=${encodeURIComponent(`/s/${token}`)}`;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <RefCapture code={p.owner.inviteCode} source="share" />
      <div className="mid stack">
        {p.kind === "board" ? (
          <>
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
            <div className="panel center stack">
              <h2 style={{ margin: 0 }}>Make your own Life Board</h2>
              <p className="muted" style={{ margin: 0 }}>Save the things you want to try, plan them with friends and keep track of the ones you loved. Free.</p>
              <Link href={u ? "/board" : join} className="btn primary block">{u ? "Go to my Life Board" : "Join Lively"}</Link>
            </div>
          </>
        ) : (
          <div className="panel stack share-plan">
            {p.activity?.image && <img src={p.activity.image} alt="" className="share-plan-photo" referrerPolicy="no-referrer" />}
            <span className="muted small">{p.owner.name} shared a plan</span>
            <h1 style={{ margin: 0 }}>{p.title}</h1>
            <p style={{ margin: 0 }}>
              {[p.planDate ? dateLabel(p.planDate) : "Date to be decided", p.timeText].filter(Boolean).join(", ")}
              {p.activity?.address && <><br /><span className="muted">{p.activity.address}</span></>}
            </p>
            {p.stops.length > 0 && (
              <ul className="share-stops">
                {p.stops.map((s, i) => <li key={i}><span className="plan-date">{s.timeText || s.label}</span><b>{s.spot ?? s.label}</b>{!s.spot && <span className="muted small">{s.choices} spots to vote on</span>}</li>)}
              </ul>
            )}
            <p className="muted small" style={{ margin: 0 }}>{p.goingCount} {p.goingCount === 1 ? "person is" : "people are"} in so far.</p>
            {u ? (
              <Link href={`/plan/${p.planId}?code=${encodeURIComponent(p.inviteCode)}`} className="btn primary block">I&apos;m in</Link>
            ) : (
              <>
                <Link href={`/signup?next=${encodeURIComponent(`/plan/${p.planId}?code=${p.inviteCode}`)}`} className="btn primary block">Join Lively to say you&apos;re in</Link>
                <p className="muted small center" style={{ margin: 0 }}>Already on Lively? <Link href={`/login?next=${encodeURIComponent(`/plan/${p.planId}?code=${p.inviteCode}`)}`} className="linkish">Log in</Link></p>
              </>
            )}
            {p.activity && <Link href={`/activity/${p.activity.id}`} className="btn block">About {p.activity.title}</Link>}
          </div>
        )}
      </div>
    </main>
  );
}
