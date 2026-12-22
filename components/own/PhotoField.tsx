"use client";
import { useState } from "react";
import { uploadFile } from "@/lib/client";
import Icon from "../Icon";

/** One optional photo. `value` is what gets saved: a new upload's path, or the address of the one already there. */
export default function PhotoField({ value, onChange, onError, onBusy }: { value: string | null; onChange: (v: string | null) => void; onError: (m: string) => void; onBusy: (b: boolean) => void }) {
  const [preview, setPreview] = useState(value);
  const [pct, setPct] = useState<number | null>(null);
  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("Pick a photo (JPG, PNG or WebP).");
    if (file.size > 15 * 1024 * 1024) return onError("That photo is over 15 MB.");
    onError("");
    onBusy(true);
    setPct(0);
    try {
      const up = await uploadFile(file, setPct);
      setPreview(URL.createObjectURL(file));
      onChange(up.path);
    } catch (e) { onError((e as Error).message); }
    setPct(null);
    onBusy(false);
  }
  return (
    <div className="field">
      <label>Photo (optional)</label>
      <div className="row">
        {preview && <img src={preview} alt="" className="add-photo" />}
        <label className="btn sm" style={{ margin: 0 }}>
          <Icon name="image" size={18} /> {pct != null ? `Uploading ${pct}%` : preview ? "Change photo" : "Add a photo"}
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {preview && <button type="button" className="btn sm" onClick={() => { setPreview(null); onChange(null); }}>Remove</button>}
      </div>
    </div>
  );
}
