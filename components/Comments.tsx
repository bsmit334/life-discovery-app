"use client";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import { COMMENT_REPORT_KINDS, COMMENTS_FROM, type CommentsFrom } from "@/lib/commentKinds";
import type { AddResult, Comment, CommentList } from "@/lib/comments";
import { SUPPORT, type Support } from "@/lib/moderation";
import Avatar from "./Avatar";
import Icon from "./Icon";

/** Turn @names into links. Everything else stays plain text. */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(/((?<![\w@.])@[a-z0-9._]{3,24})/gi).map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const name = part.slice(1).replace(/\.+$/, "");
        return <Fragment key={i}><Link prefetch={false} href={`/u/${name.toLowerCase()}`} className="mention">@{name}</Link>{part.slice(name.length + 1)}</Fragment>;
      })}
    </>
  );
}

/** Comments under a post, and in the sheet over Reels: replies, hearts, pins, reports and who can comment. */
export default function Comments({ postId, meId, initial, sheet }: { postId: string; meId: string; initial?: CommentList; sheet?: boolean }) {
  const [list, setList] = useState<CommentList | null>(initial ?? null);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [openReplies, setOpenReplies] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState<{ held?: boolean; support?: Support } | null>(null);
  const [reporting, setReporting] = useState<Comment | null>(null);
  const [reported, setReported] = useState<string[]>([]);
  const [settings, setSettings] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initial) return;
    let stale = false;
    call<CommentList>(`/api/posts/${postId}/comments`, undefined, "GET").then((l) => !stale && setList(l), (e) => !stale && setErr((e as Error).message));
    return () => { stale = true; };
  }, [postId, initial]);

  const run = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setErr("");
    try {
      return await fn();
    } catch (e) {
      setErr((e as Error).message);
      return null;
    }
  };
  const patch = (id: string, p: Partial<Comment>) => setList((l) => l && { ...l, comments: l.comments.map((c) => (c.id === id ? { ...c, ...p } : c)) });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setNote(null);
    const top = replyTo && (replyTo.parentId ?? replyTo.id);
    const r = await run(() => call<AddResult>(`/api/posts/${postId}/comments`, { text, replyTo: replyTo?.id }));
    if (r) {
      setList(r);
      setText("");
      setReplyTo(null);
      if (top) setOpenReplies((x) => [...x, top]);
      if (r.held || r.support) setNote({ held: r.held, support: r.support });
    }
    setBusy(false);
  }
  async function like(c: Comment) {
    patch(c.id, { liked: !c.liked });
    if (!(await run(() => call(`/api/comments/${c.id}`, { action: "like", value: !c.liked })))) patch(c.id, { liked: c.liked });
  }
  async function act(c: Comment, data: Record<string, unknown>) {
    const l = await run(() => call<CommentList>(`/api/comments/${c.id}`, data));
    if (l) setList(l);
  }
  async function remove(c: Comment) {
    if (await run(() => call(`/api/comments/${c.id}`, undefined, "DELETE"))) setList((l) => l && { ...l, comments: l.comments.filter((x) => x.id !== c.id && x.parentId !== c.id) });
  }
  function reply(c: Comment) {
    setReplyTo(c);
    setText(c.author.id === meId ? "" : `@${c.author.username} `);
    input.current?.focus();
  }

  if (!list) return <div className="comments-box">{err ? <p className="error">{err}</p> : <p className="muted small">Loading comments...</p>}</div>;
  if (!list.available) return <p className="muted small">Comments aren&apos;t switched on yet.</p>;
  const tops = list.comments.filter((c) => !c.parentId);
  const repliesTo = (id: string) => list.comments.filter((c) => c.parentId === id);

  const row = (c: Comment) => (
    <div key={c.id} className={`comment ${c.waiting ? "waiting" : ""}`}>
      <Link prefetch={false} href={`/u/${c.author.username}`} aria-label={`@${c.author.username}`}><Avatar p={c.author} size={28} /></Link>
      <div style={{ minWidth: 0 }}>
        {c.pinned && <div className="muted small">Pinned</div>}
        <span className="comment-text"><Link prefetch={false} href={`/u/${c.author.username}`}><b>{c.author.username}</b></Link> <Words text={c.text} /></span>
        {c.waiting === "curator" && <div className="muted small">Waiting for a quick check. Only you can see it for now.</div>}
        {c.waiting === "yours" && <div className="muted small">Uses a word you hide. Only you and the person who wrote it can see it.</div>}
        <div className="comment-acts muted small">
          <span>{timeAgo(c.createdAt)}</span>
          {c.likedByPoster && <span>Liked by the poster</span>}
          {!c.waiting && list.canComment && <button className="linkish small" onClick={() => reply(c)}>Reply</button>}
          {c.waiting === "yours" && <button className="linkish small" onClick={() => act(c, { action: "show" })}>Show it</button>}
          {list.mine && !c.parentId && !c.waiting && <button className="linkish small" onClick={() => act(c, { action: "pin", value: !c.pinned })}>{c.pinned ? "Unpin" : "Pin"}</button>}
          {c.canDelete && <button className="linkish small" onClick={() => remove(c)}>Delete</button>}
          {c.author.id !== meId && !c.waiting && (reported.includes(c.id) ? <span>Reported</span> : <button className="linkish small" onClick={() => setReporting(c)}>Report</button>)}
        </div>
      </div>
      {!c.waiting && <button className={`comment-like ${c.liked ? "liked" : ""}`} aria-pressed={c.liked} aria-label={c.liked ? "Unlike comment" : "Like comment"} onClick={() => like(c)}><Icon name={c.liked ? "heart" : "heartline"} size={16} /></button>}
    </div>
  );

  return (
    <div className={`comments-box ${sheet ? "in-sheet" : ""}`}>
      {list.mine && <button className="linkish small comments-settings" onClick={() => setSettings(true)}>Comment settings</button>}
      <div className="comments">
        {tops.length === 0 && <p className="muted small" style={{ margin: 0 }}>{list.canComment ? "No comments yet. Say something nice, or ask a question." : "No comments yet."}</p>}
        {tops.map((c) => {
          const replies = repliesTo(c.id);
          const open = openReplies.includes(c.id);
          return (
            <Fragment key={c.id}>
              {row(c)}
              {replies.length > 0 && (
                <div className="comment-replies">
                  <button className="linkish small" aria-expanded={open} onClick={() => setOpenReplies(open ? openReplies.filter((x) => x !== c.id) : [...openReplies, c.id])}>{open ? "Hide replies" : `View ${replies.length === 1 ? "reply" : `${replies.length} replies`}`}</button>
                  {open && replies.map(row)}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      <div className="comment-bottom">
        {note && (
          <div className="notice small" role="status">
            {note.support && (
              <>
                <p style={{ margin: 0 }}>{SUPPORT[note.support].text}</p>
                <p style={{ margin: "6px 0 0" }}>{SUPPORT[note.support].lines.map((l, i) => <Fragment key={l.href}>{i > 0 && <br />}<a className="mention" href={l.href}>{l.label}</a></Fragment>)}</p>
              </>
            )}
            {note.held && <p style={{ margin: note.support ? "8px 0 0" : 0 }}>Someone will read your comment before others can see it.</p>}
          </div>
        )}
        {err && <p className="error" role="alert">{err}</p>}
        {list.canComment ? (
          <form className="comment-form" onSubmit={send}>
            {replyTo && <div className="comment-replying muted small">Replying to {replyTo.author.username} <button type="button" className="linkish small" onClick={() => { setReplyTo(null); setText(""); }}>Cancel</button></div>}
            <input ref={input} placeholder="Add a comment..." value={text} maxLength={500} onChange={(e) => setText(e.target.value)} aria-label={replyTo ? `Reply to ${replyTo.author.username}` : "Add a comment"} />
            <button className="linkish" disabled={busy || !text.trim()}>Post</button>
          </form>
        ) : <p className="muted small" style={{ margin: 0 }}>{list.closed}</p>}
      </div>
      {reporting && (
        <div className="modal-back" onClick={(e) => { e.stopPropagation(); setReporting(null); }}>
          <div className="modal sheet-list" role="dialog" aria-label="Report this comment" onClick={(e) => e.stopPropagation()}>
            <h3 className="center" style={{ padding: 10 }}>Why are you reporting this comment?</h3>
            {Object.entries(COMMENT_REPORT_KINDS).map(([k, label]) => (
              <button key={k} onClick={async () => {
                const c = reporting;
                setReporting(null);
                if (await run(() => call(`/api/comments/${c.id}`, { action: "report", kind: k }))) setReported((x) => [...x, c.id]);
              }}>{label}</button>
            ))}
            <button onClick={() => setReporting(null)}>Cancel</button>
          </div>
        </div>
      )}
      {settings && list.settings && <SettingsSheet postId={postId} initial={list.settings} onClose={() => setSettings(false)} onSaved={(l) => { setList(l); setSettings(false); }} />}
    </div>
  );
}

function SettingsSheet({ postId, initial, onClose, onSaved }: { postId: string; initial: { from: CommentsFrom; words: string[] }; onClose: () => void; onSaved: (l: CommentList) => void }) {
  const [from, setFrom] = useState(initial.from);
  const [words, setWords] = useState(initial.words.join(", "));
  const [err, setErr] = useState("");
  return (
    <div className="modal-back" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="modal stack" role="dialog" aria-label="Comment settings" onClick={(e) => e.stopPropagation()}>
        <h2>Comment settings</h2>
        <div>
          <p className="ce-label">Who can comment on this post</p>
          <div className="stack" style={{ gap: 8 }}>
            {Object.entries(COMMENTS_FROM).map(([k, label]) => (
              <label key={k} className="row" style={{ fontWeight: 400, flexWrap: "nowrap", margin: 0 }}>
                <input type="radio" name="from" style={{ width: "auto" }} checked={from === k} onChange={() => setFrom(k as CommentsFrom)} />{label}
              </label>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="hidden-words">Words to hide on all your posts</label>
          <textarea id="hidden-words" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Separate words with commas" />
          <p className="muted small" style={{ margin: "6px 0 0" }}>Comments using these words stay hidden unless you choose to show them. Threats, slurs and sexual harassment are always blocked.</p>
        </div>
        {err && <p className="error">{err}</p>}
        <div className="row">
          <button className="btn primary" onClick={async () => {
            try {
              onSaved(await call<CommentList>(`/api/posts/${postId}/comments`, { from, words: words.split(/[,\n]/) }, "PATCH"));
            } catch (e) {
              setErr((e as Error).message);
            }
          }}>Save</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
