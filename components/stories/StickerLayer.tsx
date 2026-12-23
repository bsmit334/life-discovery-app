"use client";
import Link from "next/link";
import { useState } from "react";
import type { Sticker } from "@/lib/storyStickers";
import type { Story } from "@/lib/stories";
import Icon from "../Icon";

export const place = (s: Sticker): React.CSSProperties => ({ left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%, -50%) rotate(${s.rot}deg) scale(${s.scale})` });
/** Dark letters on light boxes and the other way round. */
const inkOn = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 > 150 ? "#111" : "#fff");

/** What a sticker looks like, with nothing to tap. The maker and highlights use it as it is. */
export function StickerFace({ s }: { s: Sticker }) {
  switch (s.kind) {
    case "text": return <span className={`st-text st-f-${s.font} ${s.box ? "box" : ""}`} style={s.box ? { background: s.color, color: inkOn(s.color) } : { color: s.color, textShadow: inkOn(s.color) === "#fff" ? "none" : undefined }}>{s.text}</span>;
    case "mention": return <span className="st-pill">@{s.username}</span>;
    case "place": return <span className="st-pill"><Icon name="pin" />{s.title}</span>;
    case "link": return <span className="st-pill link"><Icon name="link" />{s.label}</span>;
    case "post": return <span className="st-pill"><Icon name="image" />Post by @{s.username}</span>;
    case "poll": return <span className="st-card">{s.question && <b>{s.question}</b>}<span className="st-poll">{s.options.map((o, i) => <span key={i} className="st-opt"><span>{o}</span></span>)}</span></span>;
    case "question": return <span className="st-card"><b>{s.prompt}</b><span className="st-ask">Type something...</span></span>;
  }
}

type Answer = NonNullable<Story["answers"]>[string];

/** Stickers on a story someone is watching: links open, polls take votes, questions take answers. */
export default function StickerLayer({ stickers, answers, mine, onVote, onAsk }: {
  stickers: Sticker[]; answers?: Record<string, Answer>; mine?: boolean; /** Leave out to show polls and questions without taking answers. */ onVote?: (id: string, choice: number) => void; onAsk?: (id: string, prompt: string) => void;
}) {
  return (
    <div className="st-layer">
      {stickers.map((s) => {
        const a = answers?.[s.id];
        const inner = s.kind === "mention" ? <Link href={`/u/${s.username}`}><StickerFace s={s} /></Link>
          : s.kind === "place" ? <Link href={`/activity/${s.activityId}`}><StickerFace s={s} /></Link>
          : s.kind === "post" ? <Link href={`/p/${s.postId}`}><StickerFace s={s} /></Link>
          : s.kind === "link" ? <a href={s.url} target="_blank" rel="noopener noreferrer nofollow ugc" title={s.url}><StickerFace s={s} /></a>
          : s.kind === "poll" && onVote ? <Poll s={s} a={a} mine={mine} onVote={(i) => onVote(s.id, i)} />
          : s.kind === "question" && onAsk && !mine ? <button onClick={() => onAsk(s.id, s.prompt)}><span className="st-card"><b>{s.prompt}</b><span className="st-ask">{a?.text ? `You: ${a.text}` : "Type something..."}</span></span></button>
          : <StickerFace s={s} />;
        return <div key={s.id} className={`st-item ${s.kind === "text" ? "still" : ""}`} style={place(s)}>{inner}</div>;
      })}
    </div>
  );
}

function Poll({ s, a, mine, onVote }: { s: Extract<Sticker, { kind: "poll" }>; a?: Answer; mine?: boolean; onVote: (i: number) => void }) {
  const [busy, setBusy] = useState(false);
  const total = a?.votes?.reduce((x, y) => x + y, 0) ?? 0;
  return (
    <span className="st-card">
      {s.question && <b>{s.question}</b>}
      <span className="st-poll">
        {s.options.map((o, i) => {
          const pct = a?.votes && total ? Math.round((a.votes[i] / total) * 100) : 0;
          return (
            <button key={i} className={`st-opt ${a?.choice === i ? "on" : ""}`} disabled={mine || busy} aria-pressed={mine ? undefined : a?.choice === i}
              onClick={async () => { setBusy(true); await onVote(i); setBusy(false); }}>
              {a?.votes && <i style={{ width: `${pct}%` }} />}<span>{o}</span>{a?.votes && <em>{pct}%</em>}
            </button>
          );
        })}
      </span>
    </span>
  );
}
