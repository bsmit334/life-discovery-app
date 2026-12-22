"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CommentList } from "@/lib/comments";
import type { Profile } from "@/lib/types";
import Comments from "./Comments";
import FriendPicker from "./FriendPicker";
import ReactButton from "./ReactButton";

/** Under a post: who's tagged, a word reaction, and comments. */
export default function PostSocial({ postId, mine, meId, tags: initialTags, comments, myReaction }: {
  postId: string; mine: boolean; meId: string; tags: Profile[]; comments: CommentList; myReaction?: string;
}) {
  const [tags, setTags] = useState(initialTags);
  const [tagging, setTagging] = useState<string[] | null>(null);
  const [err, setErr] = useState("");
  const taggedMe = tags.some((t) => t.id === meId);

  if (!comments.available) return null;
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
      <Comments postId={postId} meId={meId} initial={comments} />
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
