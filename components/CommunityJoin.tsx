"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";

/** On a campus page: guests join with the school picked; members can add it to their account. */
export default function CommunityJoin({ slug, name, signedIn, already }: { slug: string; name: string; signedIn: boolean; already: boolean }) {
  const [done, setDone] = useState(already);
  const [err, setErr] = useState("");
  if (!signedIn) return <Link href={`/signup?community=${slug}`} className="btn primary block">Join Lively, it&apos;s free</Link>;
  if (done) return <p className="small" style={{ margin: 0 }}>You&apos;re part of {name} on Lively. <Link href="/invite" className="linkish">Invite friends</Link></p>;
  return (
    <>
      <button type="button" className="btn primary" onClick={async () => {
        try { await call("/api/me/community", { community: slug }, "PUT"); setDone(true); } catch (e) { setErr((e as Error).message); }
      }}>I&apos;m from {name}</button>
      {err && <p className="error small">{err}</p>}
    </>
  );
}
