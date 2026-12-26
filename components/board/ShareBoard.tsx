"use client";
// Share your board: a picture of it with Lively's name on it, for Instagram and any other app, plus the link.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../Icon";
import SendTo from "../messages/SendTo";
import { call } from "@/lib/client";
import { copyText } from "@/lib/share";

type Format = "story" | "post";
interface Part { id: string; label: string; photo?: string; words: boolean; shape: boolean }

export default function ShareBoard({ board, name, token: had, closed = false, onWho, onClose }: {
  /** One of your other boards, or null for your main Life Board. */
  board: string | null;
  name: string;
  /** Its public link, if it's on. */
  token?: string;
  /** One of your other boards that isn't open to everyone, so it can't have a link yet. */
  closed?: boolean;
  onWho?: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [format, setFormat] = useState<Format>("story");
  const [names, setNames] = useState(true);
  const [off, setOff] = useState<string[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [parts, setParts] = useState<Part[] | null>(null);
  const [pic, setPic] = useState<{ url: string; file: File } | null>(null);
  const [loading, setLoading] = useState(true);
  const [again, setAgain] = useState(0);
  const [token, setToken] = useState(had);
  const [sending, setSending] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const last = useRef("");

  // Phones only open their share menu straight from a tap, so the picture is made before you press Share.
  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    setError("");
    const wait = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ format, ...(board ? { board } : {}), ...(names ? {} : { names: "0" }), ...(off.length ? { off: off.join(",") } : {}) });
        const r = await fetch(`/api/board/picture?${q}`, { signal: ctl.signal });
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "The picture didn't load.");
        const file = new File([await r.blob()], `lively-board-${format}.jpg`, { type: "image/jpeg" });
        if (ctl.signal.aborted) return;
        if (last.current) URL.revokeObjectURL(last.current);
        last.current = URL.createObjectURL(file);
        setPic({ url: last.current, file });
        setCanShare(!!navigator.canShare?.({ files: [file] }));
        setLoading(false);
      } catch (e) {
        if (ctl.signal.aborted) return;
        setPic(null);
        setLoading(false);
        setError(e instanceof TypeError ? "The picture didn't load. Check your connection." : (e as Error).message);
      }
    }, 250);
    return () => { ctl.abort(); clearTimeout(wait); };
  }, [board, format, names, off, again]);
  useEffect(() => () => { if (last.current) URL.revokeObjectURL(last.current); }, []);

  const count = () => { call("/api/board/picture", {}).catch(() => {}); };
  async function share() {
    if (!pic) return;
    setNote("");
    try {
      // Only the picture: with a link or words beside it, Instagram drops out of some phones' menus.
      await navigator.share({ files: [pic.file] });
      count();
    } catch (e) {
      if ((e as Error).name !== "AbortError") save();
    }
  }
  function save() {
    if (!pic) return;
    const a = document.createElement("a");
    a.href = pic.url;
    a.download = pic.file.name;
    a.click();
    count();
    setNote("Picture saved. Open Instagram or any other app and add it from your photos or downloads.");
  }
  async function link(): Promise<string> {
    if (token) return `${location.origin}/s/${token}`;
    const r = await call<{ token: string; url: string }>("/api/share", { kind: "board", ...(board ? { id: board } : {}) });
    setToken(r.token);
    router.refresh();
    return new URL(r.url, location.origin).href;
  }
  async function withLink(use: (url: string) => void | Promise<void>) {
    setBusy(true);
    setError("");
    setNote("");
    try { await use(await link()); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const [locked, setLocked] = useState(false);
  const copy = () => closed ? setLocked(true) : withLink(async (url) => setNote((await copyText(url)) ? "Link copied. In an Instagram story, tap stickers, then Link, and paste it." : `Copy this link: ${url}`));
  async function turnOff() {
    try {
      await call("/api/share", { token, active: false }, "PATCH");
      setToken(undefined);
      setNote("The link is off. Nobody can open it now.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function choose() {
    setChoosing(!choosing);
    if (!parts) call<{ pieces: Part[] }>(`/api/board/picture/pieces${board ? `?board=${board}` : ""}`, undefined, "GET").then((r) => setParts(r.pieces), (e) => setError((e as Error).message));
  }

  if (sending) return <SendTo share={{ kind: "board", id: token! }} link={sending} text="Here's what I want to try. Make your own on Lively:" onClose={() => setSending("")} onDone={setNote} />;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack sb" role="dialog" aria-modal="true" aria-label={`Share ${name}`} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Share your board</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="sb-tabs" role="radiogroup" aria-label="Shape">
          {([["story", "Story"], ["post", "Post"]] as const).map(([k, label]) => <button key={k} role="radio" aria-checked={format === k} className={format === k ? "on" : ""} onClick={() => setFormat(k)}>{label}</button>)}
        </div>
        <div className={`sb-pic sb-${format} ${loading ? "loading" : ""}`} aria-busy={loading}>
          {pic ? <img src={pic.url} alt={`A picture of ${name} with the Lively logo`} /> : !loading && <button className="btn" onClick={() => setAgain(again + 1)}><Icon name="refresh" size={16} /> Try again</button>}
          {loading && <span role="status">Making your picture...</span>}
        </div>
        {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
        <button className="btn primary block" disabled={!pic || loading} onClick={canShare ? share : save}><Icon name="share" size={16} /> {canShare || !pic ? "Share picture" : "Save picture"}</button>
        {canShare && <p className="muted small sb-how">Pick Instagram, TikTok, Snapchat or any app on your phone. Instagram asks if it&apos;s for your story.</p>}
        {note && <p className="small sb-note" role="status">{note}</p>}
        <div className="sb-more">
          {canShare && <button className="btn" disabled={!pic || loading} onClick={save}>Save picture</button>}
          <button className="btn" disabled={busy} onClick={copy}><Icon name="link" size={16} /> Copy link</button>
          {!closed && <button className="btn" disabled={busy} onClick={() => withLink(setSending)}><Icon name="chat" size={16} /> Send to friends</button>}
          <button className="btn" aria-expanded={choosing} onClick={choose}><Icon name="edit" size={16} /> Choose photos</button>
        </div>
        {locked && <div className="who-note"><p>A link lets anyone open this board, so open it to everyone first.</p><button className="btn sm" style={{ justifySelf: "start" }} onClick={onWho}>Change who sees it</button></div>}
        {choosing && (
          <div className="sb-parts">
            <label className="tick"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> <span>Show the names on photos</span></label>
            {!parts ? <p className="muted small">Loading...</p> : (
              <div className="sb-grid">
                {parts.map((p) => {
                  const on = !off.includes(p.id), said = p.label || (p.shape ? "Shape" : "Your photo");
                  return (
                    <button key={p.id} aria-pressed={on} aria-label={`${said}: ${on ? "leave out" : "put back"}`} className={on ? "on" : ""} onClick={() => setOff(on ? [...off, p.id] : off.filter((x) => x !== p.id))}>
                      {p.photo ? <img src={p.photo} alt="" loading="lazy" /> : <span>{said}</span>}
                      {on && <i><Icon name="check" size={12} /></i>}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="muted small" style={{ margin: 0 }}>Tap something to leave it out. When there&apos;s more than fits, the first ones on your board are used.</p>
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>
          {closed ? "The picture never shows your notes, dates, places or plans."
            : token ? <>Your link is on: anyone with it can see this board. <button className="linkish small" onClick={turnOff}>Turn off link</button></>
            : "The picture never shows your notes, dates, places or plans. Copying the link lets anyone who has it see this board, until you turn it off."}
        </p>
      </div>
    </div>
  );
}
