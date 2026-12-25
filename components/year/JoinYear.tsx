"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { YEAR_PATH, yearBoardPath } from "@/lib/yearKinds";

/** Yes or no to a board: from its invite link (token), or from a friend's invite (id). */
export default function JoinYear({ token, id }: { token?: string; id?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function answer(yes: boolean) {
    setBusy(true);
    setErr("");
    try {
      const b = await (token ? call<{ id: string }>("/api/year-boards/join", { token }) : call<{ id: string }>(`/api/year-boards/${id}`, { action: "answer", yes }));
      router.push(yes ? yearBoardPath(b.id) : YEAR_PATH);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="yr-join">
      <button className="btn yr-go" disabled={busy} onClick={() => answer(true)}>{busy ? "One moment..." : "Join the board"}</button>
      {id && <button className="btn yr-ghost" disabled={busy} onClick={() => answer(false)}>Not for me</button>}
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
