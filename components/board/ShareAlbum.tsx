"use client";
// Start a shared album: name it, say whether your photos go in, then pick who's in it.
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../Icon";
import { call } from "@/lib/client";

export default function ShareAlbum({ from, at, onClose }: {
  /** One of your own albums to share, with how many of your photos are in it. Null starts an empty one. */
  from: { key: string; name: string; photos: number; /** Some of them have a note. */ noted?: boolean } | null;
  /** The part of the Life Board its picture goes on. */
  at: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(from?.name ?? "");
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const n = from?.photos ?? 0;
  async function start() {
    setBusy(true);
    setError("");
    try {
      const b = await call<{ id: string }>("/api/boards/album", { name, at, ...(from ? { from: from.key, photos: n > 0 && photos } : {}) });
      router.push(`/board?b=${b.id}&invite=1`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label="Shared album" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{from ? `Share ${from.name}` : "New shared album"}</h2>
          <button className="icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <p className="muted" style={{ margin: 0 }}>Pick friends, and everyone adds their photos to one album. Only the people you invite can see it.</p>
        <div className="field"><label htmlFor="sa-n">Name</label><input id="sa-n" value={name} maxLength={60} placeholder="e.g. Cottage weekend, Maya's birthday" onChange={(e) => setName(e.target.value)} /></div>
        {n > 0 && (
          <label className="tick"><input type="checkbox" checked={photos} disabled={busy} onChange={(e) => setPhotos(e.target.checked)} /> <span>Put my {n === 1 ? "photo" : `${n} photos`} from {from!.name} in it. {photos ? `Everyone you invite will see them.${from!.noted ? " Notes you wrote on them don't come along." : ""}` : `They stay in ${from!.name}, where only you see them.`}</span></label>
        )}
        {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
        <button className="btn primary block" disabled={busy || !name.trim()} onClick={start}>{busy ? "Starting..." : "Next: pick who's in it"}</button>
      </div>
    </div>
  );
}
