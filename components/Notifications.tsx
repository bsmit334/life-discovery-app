"use client";
import Link from "next/link";
import { useEffect } from "react";
import Icon from "./Icon";
import FollowBack from "./FollowBack";
import { refreshLive } from "./live";
import { call, timeAgo } from "@/lib/client";
import type { Notification } from "@/lib/notifications";

const ICON: Record<string, string> = {
  plan_invite: "people", plan_rsvp: "people", plan_change: "people", board_invite: "board", board_item: "board", year_invite: "people", year_news: "spark",
  friend_going: "people", new_follower: "adduser", invite_joined: "adduser", plan_reminder: "bell", weekly_picks: "compass", claim: "store",
};

/** The list stays as it was when opened (unread ones highlighted), then everything is marked read. */
export default function Notifications({ initial, following }: { initial: Notification[]; /** Accounts in this list you already follow. */ following: string[] }) {
  useEffect(() => {
    if (initial.some((n) => !n.read)) call("/api/notifications", {}).then(refreshLive).catch(() => {});
  }, [initial]);
  if (!initial.length) {
    return (
      <div className="center muted" style={{ padding: "40px 12px" }}>
        <p><b style={{ color: "var(--ink)" }}>Nothing yet.</b></p>
        <p>Friend requests, plan invites and nights out from friends, a reminder the day before something you planned, and your weekend picks on Fridays show up here. So do replies and likes. No nagging.</p>
        <div className="row" style={{ justifyContent: "center" }}><Link href="/events?when=weekend" className="btn primary">See this weekend</Link><Link href="/invite" className="btn">Invite friends</Link></div>
      </div>
    );
  }
  return (
    <div>
      {initial.map((n) => {
        const inner = (
          <>
            <span className="notif-icon"><Icon name={ICON[n.kind] ?? "bell"} size={20} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block" }}>{n.title}</b>
              {n.body && n.body !== n.title && <span className="muted small" style={{ display: "block", marginTop: 2 }}>{n.body}</span>}
              <span className="muted small">{timeAgo(n.createdAt)}</span>
            </span>
            <span className={`notif-dot ${n.read ? "read" : ""}`} />
          </>
        );
        const from = n.kind === "new_follower" ? n.url?.match(/^\/u\/([^/?]+)$/)?.[1] : undefined;
        if (from) return (
          <div key={n.id} className={`notif-row ${n.read ? "" : "unread"}`}>
            <Link href={n.url!} className="notif">{inner}</Link>
            <FollowBack username={from} name={from} done={following.includes(from)} />
          </div>
        );
        return n.url ? <Link key={n.id} href={n.url} className={`notif ${n.read ? "" : "unread"}`}>{inner}</Link> : <div key={n.id} className={`notif ${n.read ? "" : "unread"}`}>{inner}</div>;
      })}
    </div>
  );
}
