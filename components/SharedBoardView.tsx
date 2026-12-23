"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import Avatar from "./Avatar";
import Img from "./Img";
import FriendPicker from "./FriendPicker";
import InviteLink from "./InviteLink";
import type { SharedBoard, SharedItem } from "@/lib/friends";
import type { Media } from "@/lib/types";

export default function SharedBoardView({ initial, meId, code }: { initial: SharedBoard; meId: string; code?: string }) {
  const router = useRouter();
  const [b, setB] = useState(initial);
  const [err, setErr] = useState("");
  const [idea, setIdea] = useState("");
  const [where, setWhere] = useState("");
  const [inviting, setInviting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const isOwner = b.ownerId === meId;

  async function run(fn: () => Promise<SharedBoard | void>) {
    setErr("");
    try {
      const out = await fn();
      if (out) setB(out);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!b.isMember) {
    return (
      <div className="panel center stack narrow" style={{ marginTop: 16 }}>
        <h1>{b.title}</h1>
        <p className="muted">A shared board with {b.members.map((m) => m.name).slice(0, 4).join(", ")}{b.members.length > 4 ? ` and ${b.members.length - 4} more` : ""}. Join to see the ideas, add your own and vote on what to do.</p>
        <button className="btn primary" onClick={() => run(() => call<SharedBoard>(`/api/shared/${b.id}`, { action: "join", code }))}>Join the board</button>
        {err && <p className="error">{err}</p>}
      </div>
    );
  }

  const makePlan = (i: SharedItem) =>
    run(async () => {
      const p = await call<{ id: string }>("/api/plans", { activityId: i.activityId, title: i.title, invite: i.keen.filter((u) => b.members.find((m) => m.username === u)?.id !== meId), fromBoardId: b.id });
      router.push(`/plan/${p.id}`);
    });

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="center">
        <h1 style={{ marginBottom: 4 }}>{b.title}</h1>
        <div className="row" style={{ justifyContent: "center", gap: 4 }}>
          {b.members.map((m) => <Link key={m.username} href={`/u/${m.username}`} title={m.name}><Avatar p={m} size={32} ring /></Link>)}
        </div>
        <p className="muted small" style={{ margin: "6px 0 0" }}>Shared with {b.members.length} {b.members.length === 1 ? "person" : "people"} · tap "I'm keen" on what you'd do</p>
      </div>

      <div className="row narrow" style={{ flexWrap: "nowrap", width: "100%" }}>
        <input aria-label="Add an idea" maxLength={120} placeholder="Add an idea, e.g. Sunset at Springbank Park" value={idea} onChange={(e) => setIdea(e.target.value)} />
        <button className="btn primary" disabled={!idea.trim()} onClick={() => run(async () => { const out = await call<SharedBoard>(`/api/shared/${b.id}`, { action: "add", title: idea, note: where.trim() || undefined }); setIdea(""); setWhere(""); return out; })}>Add</button>
      </div>
      {idea.trim() && <div className="narrow" style={{ width: "100%" }}><input aria-label="Where, or anything to know" placeholder="Where, or anything to know (optional)" maxLength={280} value={where} onChange={(e) => setWhere(e.target.value)} /></div>}
      <p className="muted small center" style={{ margin: 0 }}>Or tap "Add to a shared board" on any idea in Explore.</p>
      {err && <p className="error center">{err}</p>}

      {b.items.length === 0 ? (
        <p className="muted center" style={{ padding: 24 }}>Nothing here yet. Add the first idea.</p>
      ) : (
        <div className="shared-grid">
          {b.items.map((i) => {
            const media = i.media as Media | undefined;
            return (
              <div key={i.id} className="shared-item">
                {i.activityId && media ? (
                  <Link href={`/activity/${i.activityId}`} className="shared-media has"><Img media={media} className="fill" alt={i.title} /></Link>
                ) : (
                  <div className="shared-media">{i.title}</div>
                )}
                <div className="shared-body">
                  <b className="ellipsis">{i.title}</b>
                  {i.note && <span className="muted small">{i.note}</span>}
                  <span className="muted small">{i.keen.length ? `Keen: ${i.keen.map((u) => b.members.find((m) => m.username === u)?.name ?? u).join(", ")}` : "No one keen yet"}</span>
                  <div className="row">
                    <button className={`keen ${i.iAmKeen ? "on" : ""}`} onClick={() => run(() => call<SharedBoard>(`/api/shared/items/${i.id}`, { keen: !i.iAmKeen }))}>{i.iAmKeen ? "Keen" : "I'm keen"}</button>
                    <button className="linkish small" onClick={() => makePlan(i)}>Make it a plan</button>
                    {(isOwner || i.addedBy === meId) && <button className="linkish small muted" onClick={() => run(() => call<SharedBoard>(`/api/shared/items/${i.id}`, undefined, "DELETE"))}>Remove</button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="panel stack narrow" style={{ width: "100%" }}>
        <h2>Add people</h2>
        {inviting ? (
          <>
            <FriendPicker value={picked} onChange={setPicked} exclude={b.members.map((m) => m.username)} />
            <div className="row">
              <button className="btn primary" disabled={!picked.length} onClick={() => run(async () => { const out = await call<SharedBoard>(`/api/shared/${b.id}`, { action: "invite", usernames: picked }); setPicked([]); setInviting(false); return out; })}>Add</button>
              <button className="btn" onClick={() => setInviting(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <button className="btn" onClick={() => setInviting(true)}>Add friends on Lively</button>
        )}
        {b.inviteCode && <InviteLink path={`/shared/${b.id}?code=${b.inviteCode}`} title={b.title} />}
        <button className="linkish small muted" onClick={() => run(async () => {
          if (!window.confirm(isOwner ? "Delete this board for everyone?" : "Leave this board?")) return;
          await call(`/api/shared/${b.id}`, { action: "leave" });
          router.push("/friends");
        })}>{isOwner ? "Delete board" : "Leave board"}</button>
      </div>
    </div>
  );
}
