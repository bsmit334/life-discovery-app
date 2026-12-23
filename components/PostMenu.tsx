"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { PostView } from "@/lib/types";
import { REPORT_KINDS } from "@/lib/reportKinds";
import SkillPicker, { useSkills, type SkillPick } from "./skills/SkillPicker";

/** "..." sheet: archive/delete your own post, or report someone else's. */
export default function PostMenu({ post, mine, onMore, onClose, onDone }: { post: PostView; mine: boolean; /** Open the "See more" form. */ onMore: () => void; onClose: () => void; onDone: (msg: string, removed?: boolean, patch?: Partial<PostView>) => void }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [kind, setKind] = useState("");
  const [err, setErr] = useState("");
  const [pick, setPick] = useState<SkillPick | null>(null);
  const run = async (fn: () => Promise<void>) => {
    try {
      setErr("");
      await fn();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal sheet-list" onClick={(e) => e.stopPropagation()}>
        {pick ? (
          <SkillForm value={pick} onChange={setPick} caption={post.caption} onSave={() => run(async () => {
            await call(`/api/posts/${post.id}/skills`, pick);
            onDone(pick.skills.length ? "Skills saved. Your video shows on those pages." : "Skills removed");
          })} />
        ) : mine ? (
          <>
            {!post.archived && <button onClick={() => run(async () => {
              const pin = !post.pinned;
              await call(`/api/posts/${post.id}/pin`, { pin });
              onDone(pin ? "Pinned to the top of your profile" : "Unpinned", false, { pinned: pin });
            })}>{post.pinned ? "Unpin from profile" : "Pin to profile"}</button>}
            {!post.archived && post.status === "published" && <a href={`/stories/new?post=${post.id}`}>Add to your story</a>}
            <button onClick={onMore}>{post.more ? "Edit See more" : "Add a recipe, notes or links"}</button>
            {post.mediaKind === "video" && <button onClick={async () => {
              setErr("");
              try {
                const { skills } = await call<{ skills: { id: string; kind: SkillPick["kind"] }[] }>(`/api/posts/${post.id}/skills`, undefined, "GET");
                setPick({ skills: skills.map((s) => s.id), kind: skills[0]?.kind ?? "" });
              } catch (e) { setErr((e as Error).message); }
            }}>Tag a skill</button>}
            <button onClick={() => run(async () => {
              await call(`/api/posts/${post.id}`, { archived: !post.archived }, "PATCH");
              onDone(post.archived ? "Back on your profile" : "Archived. Only you can see it now.", !post.archived, { archived: !post.archived });
            })}>{post.archived ? "Show on profile" : "Archive"}</button>
            <button className="bad" onClick={() => confirm("Delete this post for good?") && run(async () => {
              await call(`/api/posts/${post.id}`, undefined, "DELETE");
              onDone("Post deleted", true);
            })}>Delete</button>
          </>
        ) : reporting ? (
          <div className="stack" style={{ padding: 8 }}>
            <h3>Report this post</h3>
            <div className="stack">
              {Object.entries(REPORT_KINDS).map(([k, label]) => (
                <label key={k} className="row" style={{ fontWeight: 400, flexWrap: "nowrap", margin: 0 }}>
                  <input type="radio" name="kind" style={{ width: "auto" }} checked={kind === k} onChange={() => setKind(k)} />{label}
                </label>
              ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={kind === "copyright" ? "Where is the original? How can we reach you?" : "Anything else we should know? (optional)"} />
            <button className="btn danger block" disabled={!kind} onClick={() => run(async () => {
              await call(`/api/posts/${post.id}/report`, { reason, kind });
              onDone("Thanks. A curator will review it.");
            })}>Send report</button>
          </div>
        ) : (
          <>
            <button className="bad" onClick={() => setReporting(true)}>Report</button>
            {post.author.accountType !== "person" && <a href={`/stories/new?post=${post.id}`}>Add to your story</a>}
            <a href={`/u/${post.author.username}`}>About this account</a>
          </>
        )}
        {err && <p className="error center">{err}</p>}
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

/** Which skills your video shows, changed after posting. */
function SkillForm({ value, onChange, caption, onSave }: { value: SkillPick; onChange: (v: SkillPick) => void; caption: string; onSave: () => void }) {
  const data = useSkills();
  if (!data) return <p className="muted small center">Opening...</p>;
  if (!data.on) return <p className="muted small center">Skill tags aren&apos;t switched on yet.</p>;
  return (
    <div className="stack" style={{ padding: 8 }}>
      <h3>What skill does it show?</h3>
      <SkillPicker value={value} onChange={onChange} caption={caption} options={data.skills} />
      <button className="btn primary block" disabled={value.skills.length > 0 && !value.kind} onClick={onSave}>Save</button>
    </div>
  );
}
