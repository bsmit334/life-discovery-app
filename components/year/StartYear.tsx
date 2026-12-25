"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { DEFAULT_NAME, SOLO_NAME, YEAR_PATH, yearBoardPath } from "@/lib/yearBoardKinds";

/** Start on your own or with friends. Either way it's one page, and friends can be invited later. Signed-out visitors sign up first and come straight back. */
export default function StartYear({ guest }: { guest?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  if (guest) return <div className="yb-do"><a href={`/signup?next=${encodeURIComponent(YEAR_PATH)}`} className="btn yb-go">Start my goals</a></div>;
  async function start(name: string, ask = "") {
    setBusy(name);
    setErr("");
    try {
      const { id } = await call<{ id: string }>("/api/year-boards", { name });
      router.push(yearBoardPath(id) + ask);
    } catch (x) {
      setErr((x as Error).message);
      setBusy("");
    }
  }
  return (
    <div className="yb-do">
      <button className="btn yb-go" disabled={!!busy} onClick={() => start(SOLO_NAME)}>{busy === SOLO_NAME ? "Starting..." : "Just me"}</button>
      <button className="btn yb-ghost" disabled={!!busy} onClick={() => start(DEFAULT_NAME, "?invite=1")}>{busy === DEFAULT_NAME ? "Starting..." : "With friends"}</button>
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
