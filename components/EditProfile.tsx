"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, uploadFile } from "@/lib/client";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";

export default function EditProfile({ initial, uploads }: { initial: Profile; uploads: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });

  async function save(extra: Record<string, unknown> = {}) {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const out = await call<Profile>("/api/me/profile", { username: p.username, name: p.name, bio: p.bio, website: p.website ?? "", accountType: p.accountType, ...extra }, "PATCH");
      setP(out);
      setMsg("Saved");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function photo(f?: File) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("Pick a photo.");
    try {
      setBusy(true);
      const up = await uploadFile(f);
      await save({ avatarPath: up.path });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="panel stack" id="profile">
      <h2>Edit profile</h2>
      <div className="row" style={{ gap: 14 }}>
        <Avatar p={p} size={64} />
        <div className="stack" style={{ marginTop: 0 }}>
          {uploads && (
            <label className="btn sm" style={{ margin: 0 }}>
              Change photo
              <input type="file" accept="image/*" hidden onChange={(e) => photo(e.target.files?.[0])} />
            </label>
          )}
          {p.avatarUrl && <button className="btn sm" onClick={() => save({ avatarPath: null })}>Remove photo</button>}
        </div>
      </div>
      <div className="field"><label htmlFor="ep-name">Name</label><input id="ep-name" value={p.name} onChange={set("name")} maxLength={60} /></div>
      <div className="field"><label htmlFor="ep-user">Username</label><input id="ep-user" value={p.username} onChange={set("username")} maxLength={24} autoCapitalize="none" /></div>
      <div className="field"><label htmlFor="ep-bio">Bio</label><textarea id="ep-bio" value={p.bio} onChange={set("bio")} maxLength={300} placeholder="What are you into, or trying next?" /></div>
      <div className="field"><label htmlFor="ep-web">Website</label><input id="ep-web" type="url" inputMode="url" value={p.website ?? ""} onChange={set("website")} placeholder="https://" /></div>
      <div className="field">
        <label htmlFor="ep-type">Account type</label>
        <select id="ep-type" value={p.accountType} onChange={set("accountType")}>
          <option value="person">Personal</option>
          <option value="creator">Creator</option>
          <option value="business">Business, club or organizer</option>
        </select>
      </div>
      {err && <p className="error">{err}</p>}
      {msg && <p className="small" style={{ color: "var(--good)" }}>{msg}</p>}
      <div className="row">
        <button className="btn dark" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save profile"}</button>
        <a className="btn" href={`/u/${p.username}`}>View profile</a>
      </div>
      <p className="muted small">{p.accountType === "person"
        ? "Your profile and posts are visible to everyone signed in to Lively. Your Life Board, journey and reflections stay private."
        : "Creator and business profiles and posts are public: anyone with the link can see them, signed in or not, so you can share your page in your bio. Your Life Board, journey and reflections stay private."}</p>
    </div>
  );
}
