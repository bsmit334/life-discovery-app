"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { DEFAULT_NAME, MAX_NAME, YEAR_PATH, yearBoardPath } from "@/lib/yearBoardKinds";

/** Name a board and start it. Signed-out visitors sign up first and come straight back. */
export default function StartYear({ guest }: { guest?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(DEFAULT_NAME);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (guest) return <a href={`/signup?next=${encodeURIComponent(YEAR_PATH)}`} className="btn yb-go">Start a board</a>;
  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { id } = await call<{ id: string }>("/api/year-boards", { name });
      router.push(yearBoardPath(id));
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  return (
    <form className="yb-start" onSubmit={start}>
      <input value={name} maxLength={MAX_NAME} aria-label="Name of the board" onChange={(e) => setName(e.target.value)} />
      <button className="btn yb-go" disabled={busy || !name.trim()}>{busy ? "Starting..." : "Start a board"}</button>
      {err && <p role="alert">{err}</p>}
    </form>
  );
}
