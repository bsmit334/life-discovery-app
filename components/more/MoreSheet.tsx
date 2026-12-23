"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { siteOf, type More, type MoreStats } from "@/lib/moreKinds";
import { ownHref, type OwnGuide } from "@/lib/ownKinds";
import type { PostView } from "@/lib/types";
import Avatar from "../Avatar";
import Icon from "../Icon";

const count = (postId: string, item?: string) => void fetch(`/api/posts/${postId}/more/count`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ item }), keepalive: true }).catch(() => {});

/** "See more": notes, a recipe and links that go with a post. Pull the top up for more room, down to close. */
export default function MoreSheet({ post, mine, onClose, onEdit }: { post: PostView; mine: boolean; onClose: () => void; onEdit?: () => void }) {
  const [data, setData] = useState<{ more: More | null; stats?: MoreStats } | null>(null);
  const [err, setErr] = useState("");
  const [tall, setTall] = useState(false);
  const [drag, setDrag] = useState(0);
  const from = useRef<number | null>(null);
  const [saved, setSaved] = useState<OwnGuide | "saving" | null>(null);

  useEffect(() => {
    let live = true;
    call<{ more: More | null; stats?: MoreStats }>(`/api/posts/${post.id}/more`, undefined, "GET").then((r) => {
      if (!live) return;
      setData(r);
      if (!r.more) setErr("This was taken away by the person who posted it.");
      else if (!mine) count(post.id);
    }, (e) => live && setErr((e as Error).message));
    return () => { live = false; };
  }, [post.id, mine]);

  const release = () => {
    if (from.current === null) return;
    from.current = null;
    if (drag > 90) { if (tall && drag < 260) setTall(false); else return onClose(); }
    else if (drag < -40) setTall(true);
    setDrag(0);
  };

  const m = data?.more;
  const r = m?.recipe;
  async function keep() {
    if (!r) return;
    setSaved("saving");
    try {
      setSaved(await call<OwnGuide>("/api/own-guides", {
        kind: "recipe", title: r.title, shared: false,
        data: { serves: r.serves, time: r.time, ingredients: r.ingredients, method: r.method, tips: r.tips, link: `${location.origin}/p/${post.id}`, basedOn: `${r.title} by @${post.author.username}` },
      }));
    } catch (e) { setSaved(null); setErr((e as Error).message); }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal more-sheet ${tall ? "tall" : ""}`} role="dialog" aria-label={`More from ${post.author.username}`} onClick={(e) => e.stopPropagation()}
        style={drag ? { transform: drag > 0 ? `translateY(${drag}px)` : undefined, height: drag < 0 && !tall ? `calc(66dvh + ${-drag}px)` : undefined, transition: "none" } : undefined}>
        <div className="more-grab" onPointerDown={(e) => { if ((e.target as HTMLElement).closest("a, button")) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => from.current !== null && setDrag(e.clientY - from.current)} onPointerUp={release} onPointerCancel={release}>
          <span className="more-bar" aria-hidden />
          <div className="more-head">
            <Avatar p={post.author} size={36} />
            <div><h2>{m?.title || (r && !m?.items.length && !m?.notes ? "Recipe" : "More about this")}</h2><span className="muted small">From @{post.author.username}</span></div>
            <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
          </div>
        </div>
        <div className="more-body">
          {!data && !err && <p className="muted small" role="status">Opening...</p>}
          {post.sponsored && m && <span className="paid-tag">Paid partnership</span>}
          {m?.notes && <p className="more-notes">{m.notes}</p>}
          {r && (
            <section>
              <h3>{r.title}</h3>
              {(r.time || r.serves) && <p className="muted small">{[r.time, r.serves && `Serves ${r.serves}`].filter(Boolean).join(" · ")}</p>}
              <h4>Ingredients</h4>
              <ul className="more-ing">{r.ingredients.map((x, i) => <li key={i}>{x}</li>)}</ul>
              <h4>Steps</h4>
              <ol className="more-steps">{r.method.map((x, i) => <li key={i}>{x}</li>)}</ol>
              {r.tips && <><h4>Tips</h4><p className="more-notes">{r.tips}</p></>}
              {!mine && (saved && saved !== "saving"
                ? <p className="more-saved"><Icon name="check" size={16} /> Saved, only you can see it. <Link className="linkish" href={ownHref(saved)}>Open your copy</Link></p>
                : <button className="btn block" disabled={saved === "saving"} onClick={keep}><Icon name="bookmark" size={18} /> {saved ? "Saving..." : "Save to my recipes"}</button>)}
            </section>
          )}
          {!!m?.items.length && (
            <section>
              <h3>Products and links</h3>
              {m.earns && <p className="muted small">@{post.author.username} may earn money if you buy through these links.</p>}
              <ul className="more-items">
                {m.items.map((x) => (
                  <li key={x.id}>
                    {x.photo && <img src={x.photo} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                    <span className="more-item"><b>{x.name}</b>{x.price && <span>{x.price}</span>}{x.url && <span className="muted small">{siteOf(x.url)}</span>}
                      {data?.stats && x.url && <span className="muted small">{data.stats.taps[x.id] ?? 0} tapped</span>}</span>
                    {x.url && <a className="btn dark sm" href={x.url} target="_blank" rel="nofollow ugc noopener noreferrer" aria-label={`${x.price ? "Shop" : "Open"} ${x.name} on ${siteOf(x.url)}`} onClick={() => !mine && count(post.id, x.id)}>{x.price ? "Shop" : "Open"} ↗︎</a>}
                  </li>
                ))}
              </ul>
              {m.items.some((x) => x.url) && <p className="muted small">These open other websites. Lively doesn&apos;t sell anything here or check their prices.</p>}
            </section>
          )}
          {err && <p className="error">{err}</p>}
          {data?.stats && (
            <div className="more-mine">
              <span><b>{data.stats.opens}</b> {data.stats.opens === 1 ? "person" : "people"} opened this. <span className="muted small">Only you see the numbers. Each person counts once a day.</span></span>
              {onEdit && <button className="btn sm" onClick={onEdit}>Edit</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
