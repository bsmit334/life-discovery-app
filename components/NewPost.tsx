"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import Icon from "./Icon";

/** Pick a photo or video, add a caption, optionally tie it to an idea, share. */
export default function NewPost({ ideas, username, enabled }: { ideas: { id: string; title: string }[]; username: string; enabled: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [idea, setIdea] = useState("");
  const [rights, setRights] = useState(false);
  const [sponsored, setSponsored] = useState(false);
  const [placeQ, setPlaceQ] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(f: File | undefined) {
    setErr("");
    if (!f) return;
    if (!/^(image|video)\//.test(f.type)) return setErr("Pick a photo or a video.");
    if (f.size > 50 * 1024 * 1024) return setErr("That file is over 50 MB. Try a shorter clip.");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function share() {
    if (!file) return;
    setErr("");
    try {
      setProgress(0);
      const up = await uploadFile(file, setProgress);
      const post = await call<{ id: string }>("/api/posts", { path: up.path, caption, activityId: idea || undefined, rightsConfirmed: rights, sponsored });
      router.push(`/p/${post.id}`);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setProgress(null);
    }
  }

  if (!enabled) {
    return (
      <div className="panel center stack">
        <h2>Posting is almost ready</h2>
        <p className="muted">Photo and video uploads switch on once the site's storage keys are added. Until then you can still browse Reels and profiles.</p>
      </div>
    );
  }

  return (
    <div className="new-post">
      <label className={`drop ${preview ? "has" : ""}`}>
        <input type="file" accept="image/*,video/*" onChange={(e) => pick(e.target.files?.[0])} hidden />
        {!preview && <><Icon name="camera" size={44} /><b>Choose a photo or video</b><span className="muted small">Up to 50 MB. Vertical videos look best in Reels.</span></>}
        {preview && file?.type.startsWith("video/") && <video src={preview} muted loop autoPlay playsInline />}
        {preview && file?.type.startsWith("image/") && <img src={preview} alt="" />}
      </label>
      <div className="stack">
        {preview && <button className="btn sm" onClick={() => { setFile(null); setPreview(""); }}>Choose a different file</button>}
        <div className="field">
          <label>Caption</label>
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} placeholder="What is this? Where? Would you recommend it to a first-timer?" />
        </div>
        <div className="field">
          <label>Tag the place or idea (optional)</label>
          {idea ? (
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <span className="chip" style={{ flex: 1 }}>{ideas.find((i) => i.id === idea)?.title}</span>
              <button className="btn sm" onClick={() => setIdea("")}>Change</button>
            </div>
          ) : (
            <>
              <input placeholder="Search places and ideas, e.g. Covent Garden Market" value={placeQ} onChange={(e) => setPlaceQ(e.target.value)} />
              {placeQ.trim().length >= 2 && (
                <div className="stack" style={{ marginTop: 6 }}>
                  {ideas.filter((i) => i.title.toLowerCase().includes(placeQ.trim().toLowerCase())).slice(0, 8).map((i) => (
                    <button key={i.id} className="btn sm block" style={{ justifyContent: "flex-start" }} onClick={() => { setIdea(i.id); setPlaceQ(""); }}>{i.title}</button>
                  ))}
                </div>
              )}
              <p className="muted small" style={{ margin: "6px 0 0 4px" }}>Tagged posts show on that place's page, so people can see what it's really like.</p>
            </>
          )}
        </div>
        <label className="row" style={{ flexWrap: "nowrap", fontWeight: 400, alignItems: "flex-start" }}>
          <input type="checkbox" checked={sponsored} onChange={(e) => setSponsored(e.target.checked)} style={{ width: 20, marginTop: 2 }} />
          <span className="small">Paid partnership: I was paid, gifted something or got a discount for this. We'll label it, as Canadian advertising rules require.</span>
        </label>
        <label className="row" style={{ flexWrap: "nowrap", fontWeight: 400, alignItems: "flex-start" }}>
          <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} style={{ width: 20, marginTop: 2 }} />
          <span className="small">I made this or have permission to post it, including any music or audio, and anyone shown is OK with it being shared.</span>
        </label>
        {err && <p className="error">{err}</p>}
        <button className="btn primary block" disabled={!file || !rights || progress !== null} onClick={share}>
          {progress === null ? "Share" : progress < 100 ? `Uploading… ${progress}%` : "Posting…"}
        </button>
        <p className="muted small">Posts are public to everyone signed in and appear on @{username} and in Reels. Anyone can report a post; curators can remove it.</p>
      </div>
    </div>
  );
}
