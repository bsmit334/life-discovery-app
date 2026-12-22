"use client";
import { cityToday } from "@/lib/dates";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import FriendPicker from "./FriendPicker";

type BoardSummary = { id: string; title: string; members: number; items: number };

/** "Do it with friends" on an activity: start a plan and see who's in, or add it to a shared board. */
export default function Together({ activityId, title, night, extra }: { activityId: string; title: string; /** Whether it could be a stop on a night out. */ night?: boolean; extra?: React.ReactNode }) {
  const router = useRouter();
  const [mode, setMode] = useState<"plan" | "board" | null>(null);
  const [plan, setPlan] = useState({ planDate: "", timeText: "", note: "" });
  const [invite, setInvite] = useState<string[]>([]);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [newBoard, setNewBoard] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    if (mode === "board" && !boards) fetch("/api/shared").then((r) => r.json()).then((j) => setBoards(j.boards ?? [])).catch(() => setBoards([]));
  }, [mode, boards]);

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
  const close = () => { setMode(null); setErr(""); };

  return (
    <>
      <div className="together">
        <button className="btn" onClick={() => setMode("plan")}>Invite friends</button>
        {night && <Link className="btn" href={`/plan/new?activity=${encodeURIComponent(activityId)}`}>Make a night of it</Link>}
        <button className="btn" onClick={() => setMode("board")}>Add to a shared board</button>
        {extra}
      </div>
      {done && <p className="small" style={{ color: "var(--good)", margin: 0 }}>{done}</p>}
      {mode && (
        <div className="modal-back" onClick={close}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            {mode === "plan" ? (
              <>
                <h2>Do it together</h2>
                <p className="muted small" style={{ margin: 0 }}>{title}. Pick a day if you have one, invite friends, and see who's in.</p>
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <div style={{ flex: 1 }}><label htmlFor="pd">Day (optional)</label><input id="pd" type="date" min={cityToday()} value={plan.planDate} onChange={(e) => setPlan({ ...plan, planDate: e.target.value })} /></div>
                  <div style={{ flex: 1 }}><label htmlFor="pt">Time (optional)</label><input id="pt" placeholder="e.g. 7 pm" value={plan.timeText} onChange={(e) => setPlan({ ...plan, timeText: e.target.value })} /></div>
                </div>
                <div><label htmlFor="pn">Note (optional)</label><input id="pn" placeholder="e.g. Meet at the front door" value={plan.note} onChange={(e) => setPlan({ ...plan, note: e.target.value })} /></div>
                <div><label>Invite friends</label><FriendPicker value={invite} onChange={setInvite} /></div>
                {err && <p className="error">{err}</p>}
                <div className="row">
                  <button className="btn primary" disabled={busy} onClick={() => run(async () => {
                    const p = await call<{ id: string }>("/api/plans", { activityId, ...plan, invite });
                    router.push(`/plan/${p.id}`);
                  })}>{invite.length ? `Invite ${invite.length}` : "Make the plan"}</button>
                  <button className="btn" onClick={close}>Cancel</button>
                </div>
                <p className="muted small" style={{ margin: 0 }}>Next you'll get a link to send anyone else.</p>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
