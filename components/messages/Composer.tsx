"use client";
// The bar at the bottom of a chat: write, record, add photos, or open the + menu for polls, plans and the rest.
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { MAX_FILES, VIDEO_DAYS, type PollKind } from "@/lib/chatKinds";
import type { Message } from "@/lib/messages";
import Icon from "../Icon";
import { prepareFile, uploadReady, type Ready } from "./files";
import { Finder, PollSheet, Sheet, StickerSheet, type PlanSeed } from "./sheets";
import { Recorder } from "./Voice";

export interface Answering { id: string; name: string; preview: string }

export default function Composer<M extends Message>({ api, extras, replying, editing, onQuiet, onSent, onEdited, onPlan }: {
  api: string; extras: boolean; replying: Answering | null; editing: Message | null; /** Stop replying or editing. */ onQuiet: () => void;
  onSent: (m: M) => void; onEdited: () => void; onPlan: (seed: PlanSeed) => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Ready[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [rec, setRec] = useState(false);
  const [sheet, setSheet] = useState<"more" | "sticker" | "find" | PollKind | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const draft = useRef("");
  const stop = useRef<AbortController | null>(null);

  useEffect(() => { if (replying) box.current?.focus(); }, [replying]);
  // Editing borrows the box, and gives back whatever was being written.
  useEffect(() => {
    if (!editing) return;
    setText((t) => { draft.current = t; return editing.body; });
    box.current?.focus();
    return () => setText(draft.current);
  }, [editing]);
  // Grow with what's written.
  useEffect(() => { const b = box.current; if (b) { b.style.height = "auto"; b.style.height = `${Math.min(120, b.scrollHeight)}px`; } }, [text]);
  const shown = useRef(files);
  shown.current = files;
  useEffect(() => () => { stop.current?.abort(); shown.current.forEach((f) => f.preview && URL.revokeObjectURL(f.preview)); }, []);

  const post = async (data: Record<string, unknown>) => { onSent(await call<M>(api, { ...data, replyTo: replying?.id })); onQuiet(); };
  /** Run something, showing what went wrong under the bar. */
  async function run(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }
  async function add(list: FileList | File[] | null) {
    const some = [...(list ?? [])].filter((f) => /^(image|video)\//.test(f.type));
    if (!some.length) return;
    await run("Getting it ready...", async () => {
      const room = MAX_FILES - files.length;
      const { signal } = (stop.current = new AbortController());
      try {
        for (const f of some.slice(0, room)) {
          const r = await prepareFile(f, { signal, onProgress: (n) => setBusy(`Making it smaller ${n}%`) });
          setFiles((x) => [...x, r]);
          setBusy("Getting it ready...");
        }
      } catch (e) {
        if (signal.aborted) return;
        throw e;
      } finally { stop.current = null; }
      if (some.length > room) throw new Error(`You can send up to ${MAX_FILES} at a time.`);
    });
  }
  const drop = (f: Ready) => { if (f.preview) URL.revokeObjectURL(f.preview); setFiles((x) => x.filter((y) => y !== f)); };
  function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (editing) {
      return void run("Saving...", async () => { await call(`/api/messages/m/${editing.id}`, { action: "edit", text: body }); onEdited(); onQuiet(); });
    }
    if (!body && !files.length) return;
    run("Sending...", async () => {
      const ids = files.length ? await uploadReady(files, (n) => setBusy(`Sending ${n}%`)) : undefined;
      await post({ text: body, files: ids });
      setText("");
      files.forEach(drop);
    });
  }
  const voice = (f: Ready) => { setRec(false); run("Sending...", async () => post({ files: await uploadReady([f], (n) => setBusy(`Sending ${n}%`)) })); };
  const more = (s: typeof sheet) => () => setSheet(s);

  return (
    <div className="cx" onDragOver={(e) => extras && e.preventDefault()} onDrop={(e) => { if (!extras || editing) return; e.preventDefault(); add(e.dataTransfer.files); }}>
      {(replying || editing) && (
        <div className="cx-top"><Icon name={editing ? "edit" : "reply"} size={16} /><span className="ellipsis"><b>{editing ? "Editing your message" : `Replying to ${replying!.name}`}</b>{replying && <span className="muted"> {replying.preview}</span>}</span><button type="button" className="icon-btn" onClick={onQuiet} aria-label={editing ? "Stop editing" : "Don't reply"}><Icon name="x" size={16} /></button></div>
      )}
      {files.length > 0 && !editing && (
        <div className="cx-files">
          {files.map((f) => <span key={f.key}>{f.preview ? <img src={f.preview} alt="" /> : <Icon name="play" size={20} />}{f.kind === "video" && f.preview && <span className="cf-play"><Icon name="play" size={12} /></span>}<button type="button" disabled={!!busy} onClick={() => drop(f)} aria-label={`Take off this ${f.kind}`}><Icon name="x" size={12} /></button></span>)}
        </div>
      )}
      {rec ? <Recorder onDone={voice} onCancel={() => setRec(false)} onError={(m) => { setRec(false); setErr(m); }} /> : (
        <form className="dm-compose" onSubmit={send}>
          {extras && !editing && <button type="button" className="cx-btn cx-plus" onClick={more("more")} aria-label="Add to chat"><Icon name="plus" size={20} /></button>}
          <textarea ref={box} value={text} rows={1} maxLength={2000} placeholder="Message..." aria-label="Message"
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => { if (extras && !editing && e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } if (e.key === "Escape") onQuiet(); }} />
          {busy ? <span className="muted small cx-busy" role="status">{busy}{stop.current && <button type="button" className="linkish" style={{ marginLeft: 8 }} onClick={() => stop.current?.abort()}>Cancel</button>}</span>
            : text.trim() || files.length || editing ? <button className="dm-send" disabled={!!editing && !text.trim()}>{editing ? "Save" : "Send"}</button>
            : extras && <>
              <button type="button" className="cx-btn" onClick={() => { setErr(""); setRec(true); }} aria-label="Record a voice message"><Icon name="mic" size={22} /></button>
              <button type="button" className="cx-btn" onClick={() => pick.current?.click()} aria-label="Photo or video"><Icon name="image" size={22} /></button>
            </>}
        </form>
      )}
      <input ref={pick} type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {err && <p className="error small" role="alert" style={{ margin: "0 12px 10px" }}>{err}</p>}

      {sheet === "more" && (
        <Sheet title="Add to chat" onClose={more(null)}>
          <div className="cx-grid">
            {([
              ["image", "Photo or video", () => { setSheet(null); pick.current?.click(); }], ["calendar", "Make a plan", () => { setSheet(null); onPlan({}); }],
              ["check", "Vote on a day", more("day")], ["pin", "Vote on a place", more("place")], ["poll", "Poll", more("text")],
              ["compass", "Place or event", more("find")], ["sticker", "Sticker", more("sticker")],
            ] as [string, string, () => void][]).map(([icon, label, go]) => <button key={label} type="button" onClick={go}><span><Icon name={icon} size={24} /></span>{label}</button>)}
          </div>
          <p className="muted small" style={{ margin: 0 }}>Only people in this chat can see what you send. Videos are kept for {VIDEO_DAYS} days.</p>
        </Sheet>
      )}
      {(sheet === "text" || sheet === "day" || sheet === "place") && <PollSheet start={sheet} onSend={(poll) => post({ poll })} onClose={more(null)} />}
      {sheet === "sticker" && <StickerSheet onClose={more(null)} onPick={(sticker) => { setSheet(null); run("Sending...", () => post({ sticker })); }} />}
      {sheet === "find" && <Sheet title="Send a place or event" onClose={more(null)}><Finder onPick={(f) => { setSheet(null); run("Sending...", () => post({ share: { kind: f.kind, id: f.id } })); }} /></Sheet>}
    </div>
  );
}
