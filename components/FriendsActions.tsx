"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { inviteTo } from "@/lib/inviteTo";
import FriendPicker from "./FriendPicker";
import WhoPicker, { NOBODY } from "./invite/WhoPicker";

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** A plan that isn't tied to an idea in the app, e.g. "Bowling Friday". */
export function NewPlan() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", planDate: "", timeText: "", note: "" });
  const [invite, setInvite] = useState(NOBODY);
  const [err, setErr] = useState("");
  return (
    <>
      <button className="btn sm" onClick={() => setOpen(true)}>Quick plan</button>
      {open && (
        <Sheet title="Quick plan" onClose={() => setOpen(false)}>
          <div><label htmlFor="nt">What</label><input id="nt" placeholder="e.g. Bowling night" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <div style={{ flex: 1 }}><label htmlFor="nd">Day (optional)</label><input id="nd" type="date" value={f.planDate} onChange={(e) => setF({ ...f, planDate: e.target.value })} /></div>
            <div style={{ flex: 1 }}><label htmlFor="ntm">Time (optional)</label><input id="ntm" value={f.timeText} onChange={(e) => setF({ ...f, timeText: e.target.value })} /></div>
          </div>
          <div><label>Invite friends</label><WhoPicker value={invite} onChange={setInvite} /></div>
          {err && <p className="error">{err}</p>}
          <div className="row">
            <button className="btn primary" disabled={!f.title.trim()} onClick={async () => {
              try {
                const p = await call<{ id: string }>("/api/plans", f);
                router.push(await inviteTo(p.id, invite));
              } catch (e) {
                setErr((e as Error).message);
              }
            }}>Make the plan</button>
            <button className="btn" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}

export function NewBoard() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [invite, setInvite] = useState<string[]>([]);
  const [err, setErr] = useState("");
  return (
    <>
      <button className="btn primary sm" onClick={() => setOpen(true)}>New shared board</button>
      {open && (
        <Sheet title="New shared board" onClose={() => setOpen(false)}>
          <div><label htmlFor="bt">Name</label><input id="bt" placeholder="e.g. Summer with the crew" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label>Add friends</label><FriendPicker value={invite} onChange={setInvite} /></div>
          {err && <p className="error">{err}</p>}
          <div className="row">
            <button className="btn primary" disabled={!title.trim()} onClick={async () => {
              try {
                const b = await call<{ id: string }>("/api/shared", { title, invite });
                router.push(`/shared/${b.id}`);
              } catch (e) {
                setErr((e as Error).message);
              }
            }}>Create</button>
            <button className="btn" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
