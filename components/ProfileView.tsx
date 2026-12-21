"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { PostView, Profile } from "@/lib/types";
import Avatar from "./Avatar";
import Icon from "./Icon";
import { filterCss, objectPosition, slidesOf } from "@/lib/postMedia";

type Tab = "posts" | "videos" | "archive";
type Stats = { posts: number; followers: number; following: number };

/** Instagram-style profile: header with counts, bio and buttons, then a 3-column grid. */
export default function ProfileView({ profile, stats, isMe, isFollowing, posts, tab }: {
  profile: Profile; stats: Stats; isMe: boolean; isFollowing: boolean; posts: PostView[]; tab: Tab;
}) {
  const [following, setFollowing] = useState(isFollowing);
  const [followers, setFollowers] = useState(stats.followers);
  const [list, setList] = useState<null | { title: string; people: Profile[] | null }>(null);
  const [toast, setToast] = useState("");

  async function toggleFollow() {
    const next = !following;
    setFollowing(next);
    setFollowers((n) => n + (next ? 1 : -1));
    try {
      const r = await call<{ followers: number }>(`/api/users/${profile.username}/follow`, { follow: next });
      setFollowers(r.followers);
    } catch {
      setFollowing(!next);
    }
  }
  async function openList(type: "followers" | "following") {
    setList({ title: type === "followers" ? "Followers" : "Following", people: null });
    const people = await fetch(`/api/users/${profile.username}/follows?type=${type}`).then((r) => r.json());
    setList({ title: type === "followers" ? "Followers" : "Following", people: Array.isArray(people) ? people : [] });
  }
  async function share() {
    const url = `${location.origin}/u/${profile.username}`;
    try {
      if (navigator.share) await navigator.share({ url, title: `@${profile.username}` });
      else {
        await navigator.clipboard.writeText(url);
        setToast("Profile link copied");
        setTimeout(() => setToast(""), 1800);
      }
    } catch {
      /* cancelled */
    }
  }

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: "posts", icon: "grid", label: "Posts" },
    { id: "videos", icon: "reels", label: "Reels" },
    ...(isMe ? [{ id: "archive" as Tab, icon: "archive", label: "Archive" }] : []),
  ];

  return (
    <div className="profile">
      <header className="profile-head">
        <Avatar p={profile} size={88} />
        <div className="profile-main">
          <div className="profile-userrow">
            <h1>{profile.username}</h1>
            {isMe && <Link href="/new" className="icon-btn" aria-label="New post"><Icon name="plus" size={24} /></Link>}
            {isMe && <Link href="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" size={22} /></Link>}
          </div>
          <div className="profile-stats">
            <span><b>{stats.posts}</b> posts</span>
            <button onClick={() => openList("followers")}><b>{followers}</b> followers</button>
            <button onClick={() => openList("following")}><b>{stats.following}</b> following</button>
          </div>
        </div>
      </header>
      <div className="profile-bio">
        <b>{profile.name}</b>
        {profile.accountType !== "person" && <div className="muted small">{profile.accountType === "business" ? "Business" : "Creator"}</div>}
        {profile.isDemo && <div className="muted small">Demo account (fictional)</div>}
        {profile.bio && <p>{profile.bio}</p>}
        {profile.website && <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow" className="link">{profile.website.replace(/^https:\/\//, "")}</a>}
      </div>
      <div className="profile-buttons">
        {isMe ? (
          <>
            <Link href="/settings#profile" className="btn sm">Edit profile</Link>
            <button className="btn sm" onClick={share}>Share profile</button>
            <Link href="/board" className="btn sm">Life Board</Link>
          </>
        ) : (
          <>
            <button className={`btn sm ${following ? "" : "primary"}`} onClick={toggleFollow}>{following ? "Following" : "Follow"}</button>
            <Link href={`/messages/${profile.username}`} className="btn sm">Message</Link>
            <button className="btn sm" onClick={share}>Share profile</button>
          </>
        )}
      </div>

      <nav className="profile-tabs">
        {tabs.map((t) => (
          <Link key={t.id} href={t.id === "posts" ? `/u/${profile.username}` : `/u/${profile.username}?tab=${t.id}`} className={tab === t.id ? "on" : ""} aria-label={t.label} replace>
            <Icon name={t.icon} size={22} /><span>{t.label}</span>
          </Link>
        ))}
      </nav>
      {tab === "archive" && <p className="muted small center" style={{ margin: "10px 0" }}>Only you can see archived posts.</p>}

      {posts.length === 0 ? (
        <div className="center" style={{ padding: "48px 16px" }}>
          <div className="empty-ring"><Icon name={tab === "archive" ? "archive" : "camera"} size={34} /></div>
          <h2>{tab === "archive" ? "Nothing archived" : isMe ? "Share your first post" : "No posts yet"}</h2>
          {isMe && tab !== "archive" && <Link href="/new" className="btn primary">New post</Link>}
        </div>
      ) : (
        <div className="grid3">
          {posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} className="tile" aria-label={p.caption.slice(0, 60) || "Post"}>
              {(() => {
                const s = slidesOf(p)[0];
                const look = { filter: filterCss(s.filter), objectPosition: objectPosition(s) };
                return p.mediaKind === "video"
                  ? <video src={`${p.mediaUrl}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" style={look} />
                  : <img src={p.mediaUrl.replace(/w=\d+/, "w=500").replace(/(\?|&)h=\d+/, "$1h=500")} alt="" loading="lazy" style={look} />;
              })()}
              {p.mediaKind === "video" && <span className="tile-badge"><Icon name="reels" size={18} /></span>}
              {(p.slides?.length ?? 0) > 1 && <span className="tile-badge"><Icon name="stack" size={18} /></span>}
              {p.status === "hidden" && <span className="tile-hidden">Hidden</span>}
            </Link>
          ))}
        </div>
      )}

      {list && (
        <div className="modal-back" onClick={() => setList(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>{list.title}</h2><button className="icon-btn" onClick={() => setList(null)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            {!list.people && <p className="muted">Loading…</p>}
            {list.people?.length === 0 && <p className="muted">Nobody yet.</p>}
            {list.people?.map((x) => <AccountRow key={x.id} p={x} />)}
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export function AccountRow({ p, extra }: { p: Profile; extra?: React.ReactNode }) {
  return (
    <Link href={`/u/${p.username}`} className="list-row account-row">
      <Avatar p={p} size={44} />
      <div style={{ minWidth: 0 }}>
        <b>{p.username}</b>
        <div className="muted small ellipsis">{p.name}{p.accountType === "business" ? " · Business" : p.accountType === "creator" ? " · Creator" : ""}{extra}</div>
      </div>
    </Link>
  );
}
