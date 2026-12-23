"use client";
import { useState } from "react";
import { uploadFile } from "@/lib/client";
import Icon from "./Icon";

/** One photo on a form: pick it, see it, take it off. `path` is what the server needs; "" means the old one was removed. */
export default function OnePhoto({ current, label = "Photo (optional, one you took)", onChange, onBusy, onError }: {
  current?: string; label?: string; onChange: (path: string | undefined) => void; onBusy: (busy: boolean) => void; onError: (message: string) => void;
}) {
  const [preview, setPreview] = useState(current);
  const [progress, setProgress] = useState<number | null>(null);
  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("Pick a photo (JPG, PNG or WebP).");
    if (file.size > 15 * 1024 * 1024) return onError("That photo is over 15 MB.");
    onError("");
    onBusy(true);
    try {
      setProgress(0);
      const up = await uploadFile(file, setProgress);
      setPreview(URL.createObjectURL(file));
      onChange(up.path);
    } catch (e) {
      onError((e as Error).message);
    }
    setProgress(null);
    onBusy(false);
  }
  return (
    <div className="field">
      <span className="as-label">{label}</span>
      <div className="row">
        {preview && <img src={preview} alt="Your photo" className="one-photo" />}
        <label className="btn">
          <Icon name="image" size={18} /> {progress != null ? `Uploading ${progress}%` : preview ? "Change photo" : "Add a photo"}
          <input type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {preview && <button type="button" className="btn" onClick={() => { setPreview(undefined); onChange(current ? "" : undefined); }}>Remove</button>}
      </div>
    </div>
  );
}
