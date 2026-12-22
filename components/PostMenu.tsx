"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { PostView } from "@/lib/types";
import { REPORT_KINDS } from "@/lib/reportKinds";

/** "..." sheet: archive/delete your own post, or report someone else's. */
export default function PostMenu({ post, mine, onClose, onDone }: { post: PostView; mine: boolean; onClose: () => void; onDone: (msg: string, removed?: boolean, patch?: Partial<PostView>) => void }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [kind, setKind] = useState("");
  const [err, setErr] = useState("");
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
        {mine ? (
          <>
            {!post.archived && <button onClick={() => run(async () => {
              const pin = !post.pinned;
              await call(`/api/posts/${post.id}/pin`, { pin });
              onDone(pin ? "Pinned to the top of your profile" : "Unpinned", false, { pinned: pin });
            })}>{post.pinned ? "Unpin from profile" : "Pin to profile"}</button>}
            {!post.archived && post.status === "published" && <a href={`/stories/new?post=${post.id}`}>Add to your story</a>}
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
