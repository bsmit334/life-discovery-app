"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Comment } from "@/lib/interact";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";
import FriendPicker from "./FriendPicker";
import ReactButton from "./ReactButton";

function ago(iso: string) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
}

/** Under a post: who's tagged, a word reaction, and comments. */
export default function PostSocial({ postId, mine, meId, tags: initialTags, comments: initialComments, available, myReaction }: {
  postId: string; mine: boolean; meId: string; tags: Profile[]; comments: Comment[]; available: boolean; myReaction?: string;
}) {
  const [tags, setTags] = useState(initialTags);
  const [comments, setComments] = useState(initialComments);
  const [text, setText] = useState("");
  const [tagging, setTagging] = useState<string[] | null>(null);
  const [err, setErr] = useState("");
  const [reported, setReported] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const taggedMe = tags.some((t) => t.id === meId);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setErr("");
    try {
      setComments((await call<{ comments: Comment[] }>(`/api/posts/${postId}/comments`, { text })).comments);
      setText("");
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  }
  if (!available) return null;
  return (
    <div className="post-social" id="comments">
      {(tags.length > 0 || mine) && (
        <div className="post-tags small">
          {tags.length > 0 && <>With {tags.map((t, i) => <span key={t.id}>{i ? ", " : ""}<Link href={`/u/${t.username}`}><b>{t.username}</b></Link></span>)}</>}
          {mine && <button className="linkish small" onClick={() => setTagging(tags.map((t) => t.username))}>{tags.length ? "Edit tags" : "Tag friends"}</button>}
          {taggedMe && <button className="linkish small" onClick={async () => { await call(`/api/posts/${postId}/tags`, undefined, "DELETE").catch(() => {}); setTags(tags.filter((t) => t.id !== meId)); }}>Remove me</button>}
        </div>
      )}
      {!mine && <ReactButton kind="post" id={postId} initial={myReaction} />}
      <div className="comments">
        {comments.map((c) => (
          <div key={c.id} className="comment">
            <Link href={`/u/${c.author.username}`}><Avatar p={c.author} size={28} /></Link>
            <div style={{ minWidth: 0 }}>
              <Link href={`/u/${c.author.username}`}><b>{c.author.username}</b></Link> {c.text}
              <div className="muted small">
                {ago(c.createdAt)}
                {c.canDelete && <button className="linkish small" style={{ marginLeft: 10 }} onClick={async () => { await call(`/api/comments/${c.id}`, undefined, "DELETE").catch(() => {}); setComments(comments.filter((x) => x.id !== c.id)); }}>Delete</button>}
                {c.author.id !== meId && (reported.includes(c.id)
                  ? <span style={{ marginLeft: 10 }}>Reported</span>
                  : <button className="linkish small" style={{ marginLeft: 10 }} onClick={async () => { try { await call(`/api/comments/${c.id}`); setReported([...reported, c.id]); } catch (x) { setErr((x as Error).message); } }}>Report</button>)}
              </div>
            </div>
          </div>
        ))}
      </div>
      <form className="comment-form" onSubmit={send}>
        <input placeholder="Add a comment..." value={text} maxLength={500} onChange={(e) => setText(e.target.value)} aria-label="Add a comment" />
        <button className="linkish" disabled={busy || !text.trim()}>Post</button>
      </form>
      {err && <p className="error">{err}</p>}
      {tagging && (
        <div className="modal-back" onClick={() => setTagging(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Tag friends</h2>
            <p className="muted small" style={{ margin: 0 }}>Tagged friends get a notification and the post shows on their profile under Tagged. They can remove themselves.</p>
            <FriendPicker value={tagging} onChange={setTagging} />
            <div className="row">
              <button className="btn primary" onClick={async () => {
                try { setTags(await call<Profile[]>(`/api/posts/${postId}/tags`, { usernames: tagging })); setTagging(null); } catch (x) { setErr((x as Error).message); setTagging(null); }
              }}>Save</button>
              <button className="btn" onClick={() => setTagging(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
