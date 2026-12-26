"use client";
import { copyText } from "@/lib/share";
import { useState } from "react";
import { KIT_SIZE, type KitFormat } from "@/lib/guideKit";

/** Post kit: Story frames and carousel slides drawn from a guide, a caption, and the link to share. */
export default function PostKit({ id, frames, caption: initialCaption, url, published }: { id: string; frames: number; caption: string; url: string; published: boolean }) {
  const [format, setFormat] = useState<KitFormat>("story");
  const [caption, setCaption] = useState(initialCaption);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const src = (n: number) => `/g/${id}/kit/${format}/${n}`;
  const name = (n: number) => `lively-${id}-${format}-${n + 1}.png`;
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  };

  async function files(): Promise<File[]> {
    return Promise.all(Array.from({ length: frames }, async (_, n) => {
      const blob = await fetch(src(n)).then((r) => r.blob());
      return new File([blob], name(n), { type: "image/png" });
    }));
  }
  async function shareAll() {
    setBusy(true);
    try {
      const fs = await files();
      if (navigator.canShare?.({ files: fs })) await navigator.share({ files: fs, title: "Lively post kit" });
      else await downloadAll(fs);
    } catch {
      /* cancelled */
    } finally {
      setBusy(false);
    }
  }
  async function downloadAll(fs?: File[]) {
    setBusy(true);
    try {
      for (const f of fs ?? (await files())) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f);
        a.download = f.name;
        a.click();
        await new Promise((r) => setTimeout(r, 300));
        URL.revokeObjectURL(a.href);
      }
      flash("Downloaded");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {!published && <p className="notice">This guide is a draft. Publish it first so the link in your posts works for everyone.</p>}
      <div className="panel stack">
        <div className="row between">
          <div className="tabs" style={{ margin: 0 }}>
            {(["story", "slide"] as KitFormat[]).map((f) => <button key={f} className={format === f ? "on" : ""} onClick={() => setFormat(f)}>{KIT_SIZE[f].label}</button>)}
          </div>
          <span className="row">
            <button className="btn sm dark" disabled={busy} onClick={shareAll}>{busy ? "Preparing…" : "Share or save all"}</button>
            <button className="btn sm" disabled={busy} onClick={() => downloadAll()}>Download all</button>
          </span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {format === "story"
            ? "Post these as Stories in order. On the last one, add a link sticker with your guide link."
            : "Post these together as one carousel (up to 20). Put the guide link in your bio."}
        </p>
        <div className="kit-grid">
          {Array.from({ length: frames }, (_, n) => (
            <figure key={`${format}-${n}`}>
              <img src={src(n)} alt={`Frame ${n + 1}`} loading="lazy" style={{ aspectRatio: `${KIT_SIZE[format].w} / ${KIT_SIZE[format].h}` }} />
              <a className="btn sm" href={src(n)} download={name(n)}>Save {n + 1}</a>
            </figure>
          ))}
        </div>
      </div>

      <div className="panel stack">
        <h2 style={{ margin: 0 }}>Caption</h2>
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={12} style={{ fontSize: 13 }} />
        <div className="row">
          <button className="btn sm dark" onClick={async () => flash((await copyText(caption)) ? "Caption copied" : "Your browser didn't allow copying. Hold the caption to copy it.")}>Copy caption</button>
          <button className="btn sm" onClick={async () => flash((await copyText(url)) ? "Link copied" : `Copy this link: ${url}`)}>Copy guide link</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Edit it to sound like you. If a business paid you, gifted you something or gave you a discount, keep #ad at the top and use the platform&apos;s paid partnership label too.</p>
      </div>
      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}
