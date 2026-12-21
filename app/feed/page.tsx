import Link from "next/link";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import Img from "@/components/Img";
import { requirePageUser } from "@/lib/session";
import { followingFeed, type FeedItem } from "@/lib/sharing";
import { slidesOf } from "@/lib/postMedia";

export const dynamic = "force-dynamic";

function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

const STATE_TEXT = { curious: "saved", want_to_try: "wants to try", planning: "is planning", tried: "tried", ongoing: "is into" } as const;

function Row({ it }: { it: FeedItem }) {
  const who = <Link href={`/u/${it.user.username}`}><b>{it.user.username}</b></Link>;
  if (it.kind === "post") {
    const p = it.post;
    const s = slidesOf(p)[0];
    return (
      <div className="feed-row">
        <Link href={`/u/${it.user.username}`}><Avatar p={it.user} size={40} /></Link>
        <div className="feed-text">
          {who} shared a {p.mediaKind === "video" ? "reel" : "post"}{p.activityTitle ? <> about <Link href={`/activity/${p.activityId}`}>{p.activityTitle}</Link></> : ""}
          {p.caption && <span className="muted ellipsis" style={{ display: "block" }}>{p.caption}</span>}
          <span className="muted small">{timeAgo(it.at)}</span>
        </div>
        <Link href={`/p/${p.id}`} className="feed-thumb" aria-label="Open post">
          {p.mediaKind === "video" ? <video src={`${p.mediaUrl}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=200")} alt="" loading="lazy" />}
        </Link>
      </div>
    );
  }
  const verb = it.kind === "going" ? <>is going to <Link href={it.href}>{it.title}</Link> {it.nightText === "Tonight" || it.nightText === "Tomorrow" ? it.nightText.toLowerCase() : `on ${it.nightText}`}</> : <>{STATE_TEXT[it.state]} <Link href={it.href}>{it.title}</Link></>;
  return (
    <div className="feed-row">
      <Link href={`/u/${it.user.username}`}><Avatar p={it.user} size={40} /></Link>
      <div className="feed-text">
        {who} {verb}
        <span className="muted small" style={{ display: "block" }}>{it.kind === "board" ? "On their Life Board · " : ""}{timeAgo(it.at)}</span>
      </div>
      <Link href={it.href} className="feed-thumb" aria-label={it.title}>
        {it.activity ? <Img media={it.activity.media} alt="" /> : it.kind === "going" && it.image ? <img src={it.image} alt="" loading="lazy" /> : <span className="feed-thumb-blank" />}
      </Link>
    </div>
  );
}

/** Following: what the people you follow are up to, newest first. */
export default async function Page() {
  const u = await requirePageUser();
  const feed = await followingFeed(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <div className="center" style={{ margin: "8px 0 2px" }}>
          <h1>Following</h1>
          <p className="muted" style={{ margin: 0 }}>Posts, nights out and Life Board picks from people you follow.</p>
        </div>
        <nav className="seg" aria-label="Friends">
          <Link href="/feed" className="on">Following</Link>
          <Link href="/going">Going out</Link>
          <Link href="/friends">Plans and friends</Link>
        </nav>
        {feed.items.length === 0 ? (
          <div className="center stack" style={{ padding: "32px 12px" }}>
            <h2 style={{ margin: 0 }}>{feed.following === 0 ? "Follow people to see what they're up to" : "Nothing new yet"}</h2>
            <p className="muted" style={{ margin: 0 }}>
              {feed.following === 0 ? "Find friends and local accounts in Reels or with the search bar." : "When people you follow post, say they're going out or share their Life Board, it shows up here."}
            </p>
            <Link href="/reels" className="btn primary">Browse Reels</Link>
          </div>
        ) : (
          <div className="feed-list">{feed.items.map((it, i) => <Row key={i} it={it} />)}</div>
        )}
        <p className="muted small center" style={{ margin: 0 }}>
          You only see nights out people chose to share with you, and boards they've shared. <Link href="/settings#sharing" className="linkish">Your sharing settings</Link>
        </p>
      </div>
    </main>
  );
}
