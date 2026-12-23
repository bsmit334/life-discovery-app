"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { say } from "./live";

/** Answer a friend request right from the list. */
export default function FollowBack({ username, name, done: already }: { username: string; name: string; done: boolean }) {
  const [done, setDone] = useState(false);
  if (already) return null;
  if (done) return <span className="muted small notif-side">Friends</span>;
  return (
    <button type="button" className="btn sm primary notif-side" aria-label={`Follow back ${name}`} onClick={async () => {
      setDone(true);
      try {
        const r = await call<{ notice?: string }>(`/api/users/${username}/follow`, { follow: true });
        if (r.notice) say(r.notice);
      } catch (e) {
        setDone(false);
        say((e as Error).message);
      }
    }}>Follow back</button>
  );
}
