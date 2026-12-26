"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import type { Profile } from "@/lib/types";
import { CATEGORIES } from "@/lib/profileStyle";
import Avatar from "./Avatar";
import Icon from "./Icon";
import PhotoCrop, { pickPhoto } from "./PhotoCrop";
import { BannerArt, BannerEditor } from "./ProfileBanner";

export default function EditProfile({ initial, uploads }: { initial: Profile; uploads: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [savedName, setSavedName] = useState(initial.username);
  const [free, setFree] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [crop, setCrop] = useState<File | null>(null);
  const [editBanner, setEditBanner] = useState(false);
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });

  const typed = p.username.trim().toLowerCase().replace(/^@/, "");
  const renaming = typed !== savedName;
  // Say whether a new username is free while it's typed, once they pause.
  useEffect(() => {
    setFree(null);
    if (!renaming) return;
    let old = false;
    const t = setTimeout(() => {
      if (!typed) return setFree({ ok: false, message: "Type a username." });
      call<{ ok: boolean; message: string }>(`/api/me/username?name=${encodeURIComponent(typed)}`, undefined, "GET").then((r) => { if (!old) setFree(r); }, () => {});
    }, 350);
    return () => { old = true; clearTimeout(t); };
  }, [typed, renaming]);

  async function save(extra: Record<string, unknown> = {}) {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const out = await call<Profile>("/api/me/profile", { username: "avatarPath" in extra ? undefined : p.username, name: p.name, bio: p.bio, website: p.website ?? "", accountType: p.accountType, pronouns: p.pronouns ?? "", category: p.category ?? "", ...extra }, "PATCH");
      // A new photo saves by itself: a username still being typed waits for Save.
      setP("avatarPath" in extra ? { ...out, username: p.username } : out);
      setSavedName(out.username);
      setMsg("Saved");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function photo(f: File) {
    setCrop(null);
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
      <div className={`pbanner in-panel ${p.banner ? "" : "empty"}`}>
        {p.banner
          ? <><BannerArt banner={p.banner} /><button className="pbanner-edit" onClick={() => setEditBanner(true)} aria-label="Change banner"><Icon name="camera" size={18} /></button></>
          : <button className="pbanner-add" onClick={() => setEditBanner(true)}><Icon name="image" size={20} /><span><b>Add a banner</b><small>The wide picture behind your photo</small></span></button>}
      </div>
      <div className="row" style={{ gap: 14 }}>
        <Avatar p={p} size={64} />
        <div className="stack" style={{ marginTop: 0 }}>
          {uploads && (
            <label className="btn sm" style={{ margin: 0 }}>
              Change photo
              <input type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e, setCrop, setErr)} />
            </label>
          )}
          {p.avatarUrl && <button className="btn sm" onClick={() => save({ avatarPath: null })}>Remove photo</button>}
        </div>
      </div>
      <div className="field"><label htmlFor="ep-name">Name</label><input id="ep-name" value={p.name} onChange={set("name")} maxLength={60} /></div>
      <div className="field"><label htmlFor="ep-pro">Pronouns (optional)</label><input id="ep-pro" value={p.pronouns ?? ""} onChange={set("pronouns")} maxLength={30} autoCapitalize="none" placeholder="Shown next to your name" /></div>
      <div className="field"><label htmlFor="ep-user">Username</label><input id="ep-user" style={{ scrollMarginTop: "calc(var(--top-h, 64px) + 44px)" }} value={p.username} onChange={set("username")} maxLength={25} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} aria-describedby="ep-user-note" />
        <p id="ep-user-note" role="status" className={renaming && free && !free.ok ? "error small" : "muted small"} style={{ margin: "6px 0 0", ...(renaming && free?.ok && { color: "var(--good)" }) }}>
          {!renaming ? "Change it any time to one nobody else has." : !free ? "Checking" : free.ok ? `${free.message} Links to @${savedName} will lead to you until someone else takes it.` : free.message}
        </p></div>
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
      {p.accountType !== "person" && (
        <div className="field">
          <label htmlFor="ep-cat">What you're about</label>
          <select id="ep-cat" value={p.category ?? ""} onChange={set("category")}>
            <option value="">Don't show one</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      )}
      {err && <p className="error">{err}</p>}
      {msg && <p className="small" style={{ color: "var(--good)" }}>{msg}</p>}
      <div className="row">
        <button className="btn dark" disabled={busy || (renaming && free?.ok === false)} onClick={() => save()}>{busy ? "Saving…" : "Save profile"}</button>
        <a className="btn" href={`/u/${savedName}`}>View profile</a>
      </div>
      <p className="muted small">{p.accountType === "person"
        ? "Your profile and posts are visible to everyone signed in to Lively. Your journey and reflections stay private, and so does your Life Board unless you share it."
        : "Creator and business profiles and posts are public: anyone with the link can see them, signed in or not, so you can share your page in your bio. Your journey and reflections stay private, and so does your Life Board unless you share it."}</p>
      <p className="muted small">Pin posts, arrange your grid and add highlights on <a className="linkish" href={`/u/${savedName}`}>your profile</a>.</p>
      {crop && <PhotoCrop file={crop} ratio={1} width={640} round title="Your photo" onClose={() => setCrop(null)} onDone={photo} />}
      {editBanner && <BannerEditor banner={p.banner} uploads={uploads} onClose={() => setEditBanner(false)} onSaved={(out) => { setP({ ...p, banner: out.banner }); setEditBanner(false); setMsg("Saved"); router.refresh(); }} />}
    </div>
  );
}
