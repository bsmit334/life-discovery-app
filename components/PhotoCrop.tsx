"use client";
import { useEffect, useRef, useState } from "react";

/** From a file input: hand over the photo, and let the same one be picked again later. */
export function pickPhoto(e: React.ChangeEvent<HTMLInputElement>, use: (f: File) => void, fail: (m: string) => void) {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  if (!f.type.startsWith("image/")) return fail("Pick a photo.");
  if (f.size > 50 * 1024 * 1024) return fail("Photos can be up to 50 MB.");
  fail("");
  use(f);
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Move and zoom a photo inside its frame. What you see in the frame is what gets saved. */
export default function PhotoCrop({ file, ratio, width, round, title, onClose, onDone }: {
  file: File; /** width : height */ ratio: number; /** Size of the saved photo. */ width: number; round?: boolean; title: string;
  onClose: () => void; onDone: (f: File) => void;
}) {
  const [src, setSrc] = useState("");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState({ zoom: 1, x: 50, y: 50 }); // x and y: where the frame sits, 0 to 100
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /** Size and position of the photo in a frame W wide. */
  const place = (W: number, v = view) => {
    const H = W / ratio;
    const s = size ? Math.max(W / size.w, H / size.h) * v.zoom : 0;
    const w = (size?.w ?? 0) * s, h = (size?.h ?? 0) * s;
    return { H, w, h, left: (W - w) * (v.x / 100), top: (H - h) * (v.y / 100) };
  };
  const pan = (dx: number, dy: number) => setView((v) => {
    const W = box.current?.clientWidth ?? 1;
    const p = place(W, v);
    return { ...v, x: p.w - W > 0.5 ? clamp(v.x - (dx / (p.w - W)) * 100, 0, 100) : 50, y: p.h - p.H > 0.5 ? clamp(v.y - (dy / (p.h - p.H)) * 100, 0, 100) : 50 };
  });
  const zoomBy = (k: number) => setView((v) => ({ ...v, zoom: clamp(v.zoom * k, 1, 4) }));

  function move(e: React.PointerEvent) {
    const was = fingers.current.get(e.pointerId);
    if (!was) return;
    const at = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      if (before > 0) zoomBy(Math.hypot(at.x - other.x, at.y - other.y) / before);
    } else pan(at.x - was.x, at.y - was.y);
    fingers.current.set(e.pointerId, at);
  }
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };

  async function save() {
    if (!size || !img.current) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = width;
    c.height = Math.round(width / ratio);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    const p = place(width);
    ctx.drawImage(img.current, p.left, p.top, p.w, p.h);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (!blob) { setBusy(false); return setErr("Couldn't prepare that photo. Try another one."); }
    onDone(new File([blob], "photo.jpg", { type: "image/jpeg" }));
  }

  const pct = (() => { const p = place(1000); return { width: `${p.w / 10}%`, height: `${(p.h / p.H) * 100}%`, left: `${p.left / 10}%`, top: `${(p.top / p.H) * 100}%` }; })();
  const keys: Record<string, [number, number]> = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal stack">
        <h2>{title}</h2>
        <div ref={box} className={`pcrop ${round ? "round" : ""}`} style={{ aspectRatio: String(ratio) }} tabIndex={0} role="group" aria-label="Drag to move the photo, or use the arrow keys"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
          onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}
          onKeyDown={(e) => { const k = keys[e.key]; if (k) { e.preventDefault(); pan(...k); } }}>
          {src && <img ref={img} src={src} alt="" draggable={false} style={size ? pct : { opacity: 0 }}
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setErr("That photo can't be opened in this browser. Try a JPG or PNG.")} />}
        </div>
        <label className="pcrop-zoom"><span>Zoom</span><input type="range" min={1} max={4} step={0.01} value={view.zoom} onChange={(e) => setView({ ...view, zoom: Number(e.target.value) })} /></label>
        <p className="muted small" style={{ margin: 0 }}>Drag to move it.</p>
        {err && <p className="error">{err}</p>}
        <div className="row">
          <button className="btn primary" disabled={!size || busy} onClick={save}>{busy ? "Saving…" : "Use photo"}</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
