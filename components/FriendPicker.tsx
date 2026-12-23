"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import type { Profile } from "@/lib/types";

/** Tap friends to invite. Friends are people you follow who follow you back. */
export default function FriendPicker({ value, onChange, exclude = [], extra = [] }: { value: string[]; onChange: (v: string[]) => void; exclude?: string[]; extra?: Profile[] }) {
  const [friends, setFriends] = useState<Profile[] | null>(null);
  useEffect(() => {
    fetch("/api/friends").then((r) => (r.ok ? r.json() : [])).then(setFriends).catch(() => setFriends([]));
  }, []);
  if (!friends) return <p className="muted small">Loading friends...</p>;
  const all = [...new Map([...friends, ...extra].map((p) => [p.username, p])).values()].filter((p) => !exclude.includes(p.username));
  if (!all.length) {
    return (
      <p className="muted small">
        {friends.length ? "All your friends are already on this." : "No friends to invite yet. Friends are people you follow who follow you back."} <Link href="/people" className="linkish">Find {friends.length ? "more people" : "friends"}</Link>{exclude.length > 0 && ", or send the invite link below"}.
      </p>
    );
  }
  return (
    <div className="friend-pick">
      {all.map((p) => {
        const on = value.includes(p.username);
        return (
          <button type="button" key={p.username} className={`pill ${on ? "on" : ""}`} onClick={() => onChange(on ? value.filter((x) => x !== p.username) : [...value, p.username])}>
            <Avatar p={p} size={26} />
            {p.name || p.username}
          </button>
        );
      })}
    </div>
  );
}
