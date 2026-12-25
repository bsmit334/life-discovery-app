"use client";
// A picture of your own list, for Instagram stories and any other app.
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { YEAR, type YearGoal } from "@/lib/yearBoardKinds";
import Icon from "../Icon";

export default function ShareYear({ boardId, goals, onClose }: { boardId: string; goals: YearGoal[]; onClose: () => void }) {
  const [off, setOff] = useState<string[]>([]);
  const [pic, setPic] = useState<{ url: string; file: File } | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const api = `/api/year-boards/${boardId}/picture`;
  // Phones only open their share menu straight from a tap, so the picture is made before Share is pressed.
  useEffect(() => {
    const ctl = new AbortController();
    let url = "";
    setPic(null);
    setErr("");
    const wait = setTimeout(async () => {
      try {
        const r = await fetch(`${api}${off.length ? `?off=${off.join(",")}` : ""}`, { signal: ctl.signal });
        if (!r.ok) throw new Error();
        const file = new File([await r.blob()], `lively-${YEAR}.jpg`, { type: "image/jpeg" });
        if (ctl.signal.aborted) return;
        url = URL.createObjectURL(file);
        setPic({ url, file });
        setCanShare(!!navigator.canShare?.({ files: [file] }));
      } catch {
        if (!ctl.signal.aborted) setErr("The picture didn't load. Close this and try again.");
      }
    }, 300);
    return () => { ctl.abort(); clearTimeout(wait); if (url) URL.revokeObjectURL(url); };
  }, [api, off]);
  const count = () => { call(api, {}).catch(() => {}); };
  function save() {
    const a = document.createElement("a");
    a.href = pic!.url;
    a.download = pic!.file.name;
    a.click();
    count();
    setNote("Picture saved. Add it to your story from your photos or downloads.");
  }
  async function share() {
    try {
      // Only the picture: with words or a link beside it, Instagram drops out of some phones' menus.
      await navigator.share({ files: [pic!.file] });
      count();
    } catch (e) {
      if ((e as Error).name !== "AbortError") save();
    }
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label="Share my list" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Share my list</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button></div>
        <div className="yb-pic" aria-busy={!pic}>{pic ? <img src={pic.url} alt={`Your ${YEAR} list with the Lively logo`} /> : !err && <span role="status">Making your picture...</span>}</div>
        {err && <p className="error small" role="alert">{err}</p>}
        <button className="btn primary block" disabled={!pic} onClick={canShare ? share : save}><Icon name="share" size={16} /> {canShare || !pic ? "Share picture" : "Save picture"}</button>
        {canShare && <button className="btn block" disabled={!pic} onClick={save}>Save picture</button>}
        {note && <p className="small" role="status">{note}</p>}
        <div>
          <h3>What&apos;s in it</h3>
          {goals.map((g) => <label key={g.id} className="tick"><input type="checkbox" checked={!off.includes(g.id)} onChange={() => setOff((o) => (o.includes(g.id) ? o.filter((x) => x !== g.id) : [...o, g.id]))} /> <span>{g.title}</span></label>)}
          <p className="muted small">Up to nine fit. Your friends&apos; names and goals are never in it.</p>
        </div>
      </div>
    </div>
  );
}
