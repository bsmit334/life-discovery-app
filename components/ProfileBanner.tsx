"use client";
import { useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { BANNER_PRESETS, BANNER_RATIO, BANNER_WIDTH, bannerLook } from "@/lib/profileStyle";
import type { Banner, Profile } from "@/lib/types";
import PhotoCrop, { pickPhoto } from "./PhotoCrop";

export function BannerArt({ banner, width }: { banner: Banner; width?: number }) {
  const look = bannerLook(banner, width);
  return look.src ? <img className="pbanner-art" src={look.src} alt="" /> : <div className="pbanner-art" style={{ background: look.css }} />;
}

/** Pick a banner: your own photo, or one of ours. Saves straight away. */
export function BannerEditor({ banner, uploads, onClose, onSaved }: { banner?: Banner; uploads: boolean; onClose: () => void; onSaved: (p: Profile) => void }) {
  const [crop, setCrop] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function save(value: { path: string } | { preset: string } | null) {
    onSaved(await call<Profile>("/api/me/profile", { banner: value }, "PATCH"));
  }
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  };
  if (crop) {
    return <PhotoCrop file={crop} ratio={BANNER_RATIO} width={BANNER_WIDTH} title="Your banner" onClose={() => setCrop(null)}
      onDone={(f) => { setCrop(null); run("Uploading…", async () => save({ path: (await uploadFile(f)).path })); }} />;
  }
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal stack">
        <h2>Banner</h2>
        {uploads
          ? <label className={`btn primary block ${busy ? "off" : ""}`} style={{ margin: 0 }}>{busy || "Upload a photo"}<input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => pickPhoto(e, setCrop, setErr)} /></label>
          : <p className="muted small">Photo uploads aren&apos;t switched on yet, so pick one of these for now.</p>}
        <div className="banner-picks">
          {BANNER_PRESETS.map((p) => {
            const on = !!banner && "preset" in banner && banner.preset === p.id;
            return (
              <button key={p.id} className={`banner-pick ${on ? "on" : ""}`} aria-pressed={on} disabled={!!busy} onClick={() => run("Saving…", () => save({ preset: p.id }))}>
                <BannerArt banner={{ preset: p.id }} width={420} /><span>{p.label}</span>
              </button>
            );
          })}
        </div>
        {err && <p className="error">{err}</p>}
        <div className="row">
          {banner && <button className="btn" disabled={!!busy} onClick={() => run("Removing…", () => save(null))}>Remove banner</button>}
          <button className="btn" disabled={!!busy} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
