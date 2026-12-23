"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";

type BoardSummary = { id: string; title: string; members: number; items: number };

/** More to do with friends on an activity: build a night around it, or add it to a shared board. Inviting is in ActionBar. */
export default function Together({ activityId, night, extra }: { activityId: string; /** Whether it could be a stop on a night out. */ night?: boolean; extra?: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [newBoard, setNewBoard] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    if (open && !boards) fetch("/api/shared").then((r) => r.json()).then((j) => setBoards(j.boards ?? [])).catch(() => setBoards([]));
  }, [open, boards]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  const close = () => { setOpen(false); setErr(""); };

  return (
    <>
      <div className="together">
        {night && <Link className="btn" href={`/plan/new?activity=${encodeURIComponent(activityId)}`}>Make a night of it</Link>}
        <button className="btn" onClick={() => setOpen(true)}>Add to a shared board</button>
        {extra}
      </div>
      {done && <p className="small" style={{ color: "var(--good)", margin: 0 }}>{done}</p>}
      {open && (
        <div className="modal-back" onClick={close}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Add to a shared board</h2>
            <p className="muted small" style={{ margin: 0 }}>Boards you fill with friends, then vote on what to do.</p>
            {!boards && <p className="muted small">Loading...</p>}
            {boards?.map((b) => (
              <button key={b.id} className="list-row btn block" style={{ justifyContent: "space-between", borderRadius: 16 }} disabled={busy} onClick={() => run(async () => {
                await call(`/api/shared/${b.id}`, { action: "add", activityId });
                setDone(`Added to ${b.title}.`);
                close();
              })}>
                <span>{b.title}</span><span className="muted small">{b.members} people · {b.items} ideas</span>
              </button>
            ))}
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input placeholder="New board, e.g. Summer with the crew" value={newBoard} onChange={(e) => setNewBoard(e.target.value)} />
              <button className="btn primary" disabled={busy || !newBoard.trim()} onClick={() => run(async () => {
                const b = await call<{ id: string }>("/api/shared", { title: newBoard });
                await call(`/api/shared/${b.id}`, { action: "add", activityId });
                router.push(`/shared/${b.id}`);
              })}>Create</button>
            </div>
            {err && <p className="error">{err}</p>}
            <button className="btn" onClick={close}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
