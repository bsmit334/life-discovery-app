import VideoStill from "@/components/VideoStill";
import Link from "next/link";
import Nav from "@/components/Nav";
import MakeCreator from "@/components/MakeCreator";
import { requirePageUser } from "@/lib/session";
import CreatorLinks from "@/components/CreatorLinks";
import { guideStats } from "@/lib/creatorGuides";
import { creatorReach, creatorStudio, getEarningIds, hasPublicPage } from "@/lib/creators";
import { moreCounts } from "@/lib/postMore";
import { programById } from "@/lib/affiliate";

export const dynamic = "force-dynamic";

function Stat({ n, label }: { n: number; label: string }) {
  return <div className="stat"><b>{n.toLocaleString()}</b><span className="muted small">{label}</span></div>;
}

const of = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** Creator studio: how your posts are doing and the places you've featured. Totals only, never who. */
export default async function Page() {
  const u = await requirePageUser({ next: "/studio" });
  const s = await creatorStudio(u.id);
  const more = await moreCounts(u.id);
  const t = s.totals;
  const publicPage = hasPublicPage(s.profile);
  const links = s.profile.links ?? [];
  const guides = s.profile.accountType === "creator" ? await guideStats(u.id) : [];
  const [reach, ids] = publicPage ? await Promise.all([creatorReach(u.id, links), getEarningIds(u.id)]) : [null, {}];
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <Link href="/settings" className="muted small">Back to settings</Link>
        <div className="row between">
          <h1 style={{ margin: 0 }}>Creator studio</h1>
          <Link href="/new" className="btn primary sm">New post</Link>
        </div>
        <p className="muted">For anyone who films or photographs trying new things around the city: local creators and everyday people. See how your posts are doing. We show you totals only, never who.</p>
        {s.profile.accountType === "person" && <MakeCreator />}

        {s.profile.accountType === "creator" && (
          <div className="panel stack">
            <div className="row between">
              <h2 style={{ margin: 0 }}>Your guides</h2>
              <Link href="/studio/guides/new" className="btn sm dark">New guide</Link>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Lists and day plans of real places in your words, like &quot;5 date nights under $40&quot;. Followers save a whole guide to their Life Board in one tap, and Make posts turns it into Stories and a carousel.</p>
            {guides.length === 0 && <p className="muted" style={{ margin: 0 }}>No guides yet.</p>}
            {guides.map((g) => (
              <div key={g.id} className="list-row" style={{ borderBottom: "1px solid var(--line)", alignItems: "center" }}>
                <Link href={`/studio/guides/${g.id}`} style={{ flex: 1, minWidth: 0 }}>
                  <b className="ellipsis" style={{ display: "block" }}>{g.title}</b>
                  <span className="muted small">{g.status === "published" ? "Live" : g.status === "hidden" ? "Taken down" : "Draft"} · {g.stops} stops · {g.visits30} visits (30 days) · {g.saves} saves</span>
                </Link>
                <Link href={`/studio/guides/${g.id}/kit`} className="btn sm">Make posts</Link>
              </div>
            ))}
          </div>
        )}


        <div className="stats">
          <Stat n={s.followers} label="followers" />
          <Stat n={t.posts} label="posts" />
          <Stat n={t.views7} label="views, last 7 days" />
          <Stat n={t.views30} label="views, last 30 days" />
          <Stat n={t.likes} label="likes" />
          <Stat n={t.saves} label="saved to Life Boards" />
          <Stat n={t.plans} label="planned or tried it" />
        </div>
        {reach?.available && (
          <div className="stats">
            <Stat n={reach.pageVisits30.guests} label="page visits from outside Lively, 30 days" />
            <Stat n={reach.pageVisits30.members} label="page visits from members, 30 days" />
            <Stat n={reach.linkClicks.reduce((n, l) => n + l.clicks, 0)} label="link taps, 30 days" />
            <Stat n={reach.earningClicks.reduce((n, l) => n + l.clicks, 0)} label="taps with your earning ID, 30 days" />
          </div>
        )}
        {reach?.available && reach.earningClicks.length > 0 && (
          <p className="muted small" style={{ margin: 0 }}>Taps carrying your ID: {reach.earningClicks.map((c) => `${programById(c.program)?.name ?? c.program} ${c.clicks}`).join(", ")}. Check each program&apos;s dashboard for bookings and earnings.</p>
        )}
        {!s.viewsAvailable && <p className="notice">View counts switch on after a quick database update.</p>}
        <p className="muted small" style={{ margin: 0 }}>A view is one person watching a post on a given day. Saves and plans are people who put your post on their Life Board, then planned or tried it, which is what Lively cares about most.</p>

        {publicPage && <CreatorLinks username={s.profile.username} initialLinks={links} initialIds={ids} clicks={reach?.linkClicks.map((l) => l.clicks) ?? []} isCreator={s.profile.accountType === "creator"} />}

        {s.places.length > 0 && (
          <div className="panel">
            <h2>Places you've featured</h2>
            <div className="row">{s.places.map((p) => <Link key={p.id} href={`/activity/${p.id}`} className="chip">{p.title} · {p.posts}</Link>)}</div>
            <p className="muted small" style={{ margin: "10px 0 0" }}>Tag the place when you post and your post shows on that place's page.</p>
          </div>
        )}

        <div className="panel">
          <h2>Your posts</h2>
          {s.posts.length === 0 && <p className="muted">Nothing yet. Post a short clip of something you tried, and tag where it was.</p>}
          {s.posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} className="list-row" style={{ borderBottom: "1px solid var(--line)", alignItems: "flex-start" }}>
              {p.kind === "video" ? <VideoStill s={p.slide} className="thumb" style={{ width: 64, height: 80 }} /> : <img src={p.slide.url} alt="" className="thumb" style={{ width: 64, height: 80 }} loading="lazy" />}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ellipsis" style={{ fontWeight: 600 }}>{p.caption.split("\n")[0] || "(no caption)"}</span>
                <span className="muted small ellipsis">
                  {new Date(p.createdAt).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" })}
                  {p.activityTitle ? ` · ${p.activityTitle}` : ""}
                  {p.sponsored ? " · Paid partnership" : ""}
                  {p.archived ? " · Archived" : ""}
                  {p.status === "hidden" ? " · Taken down" : ""}
                </span>
                <span className="small">{of(p.views30 + (reach?.postGuests[p.id] ?? 0), "view")} (30 days) · {of(p.likes, "like")} · {of(p.saves, "save")} · {of(p.plans, "plan")}</span>
                {more[p.id] && <span className="small" style={{ display: "block" }}>See more: {more[p.id].opens} opened · {more[p.id].taps} link taps</span>}
              </span>
            </Link>
          ))}
        </div>

        <div className="panel">
          <h2>The rules, in short</h2>
          <ul className="guide-list">
            <li><b>Only post what's yours.</b> Your own footage and photos, and music you have the rights to (your own, or royalty-free). Copyright owners can report a post and we take it down.</li>
            <li><b>Ask before you film people.</b> Anyone clearly shown should be OK with it. Anyone can ask us to remove a post that shows them.</li>
            <li><b>Say when it's an ad.</b> If a business paid you, gifted you something or gave you a discount, tick "Paid partnership" so it's labelled. Canada's Competition Bureau expects this.</li>
            <li><b>Keep it real and welcoming.</b> Show what a first visit is actually like. No dangerous stunts, hate or harassment.</li>
            <li>If a post is taken down, we tell you why.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
