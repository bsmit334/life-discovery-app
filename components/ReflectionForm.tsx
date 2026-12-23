"use client";
import { useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import SupportCard from "./SupportCard";
import FirstCardMaker from "./FirstCardMaker";
import Icon from "./Icon";
import { defaultLabel } from "@/lib/firstLabel";

/** The entry being changed on My Journey. */
export interface EntryEdit { id: string; enjoyment: number; wouldDoAgain: boolean; text: string; day: string }

/**
 * How it went: a rating, the day, a note and your own photos. Used after a save on the board, to log
 * something that was never on it (`title` is what they typed), and to change an entry later (`entry`).
 */
export default function ReflectionForm({ boardItemId, title, needTitle, entry, photosOn, onDone }: {
  boardItemId?: string; title?: string; /** Don't save until they've said what it was. */ needTitle?: boolean; entry?: EntryEdit; photosOn?: boolean; onDone: (reflectionId?: string) => void;
}) {
  const [enjoyment, setEnjoyment] = useState(entry?.enjoyment ?? 0);
  const [again, setAgain] = useState<boolean | null>(entry?.wouldDoAgain ? true : null);
  const [text, setText] = useState(entry?.text ?? "");
  const [day, setDay] = useState(entry?.day ?? cityToday());
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [support, setSupport] = useState(false);
  const savedId = useRef<string | undefined>(entry?.id);
  const [first, setFirst] = useState<{ label: string; activityId?: string } | null>(null);

  async function submit() {
    if (needTitle && !title?.trim()) return setError("Say what you did first.");
    if (!enjoyment) return setError("Tap a rating first.");
    setError("");
    setBusy("Saving…");
    const body = { boardItemId, enjoyment, wouldDoAgain: !!again, text, title, date: day || undefined };
    try {
      const r = await call<{ showSupport: boolean; title?: string; reflection: { id?: string; activityId?: string } }>(entry ? `/api/reflections/${entry.id}` : "/api/reflections", body, entry ? "PATCH" : "POST");
      const id = (savedId.current = r.reflection?.id);
      let missed = 0;
      for (const [n, f] of files.entries()) {
        setBusy(`Adding photo ${n + 1} of ${files.length}…`);
        try {
          await call("/api/journey/photos", { reflectionId: id, path: (await uploadFile(f.file)).path });
        } catch { missed++; }
      }
      if (missed) window.alert(`Your entry is saved, but ${missed === 1 ? "a photo" : `${missed} photos`} didn't upload. You can add ${missed === 1 ? "it" : "them"} from My Journey.`);
      if (r.showSupport) setSupport(true);
      // Celebrate the ones that went well with a shareable "My first ___" card.
      else if (!entry && enjoyment >= 3 && (r.title || title)) setFirst({ label: defaultLabel(r.title || title || ""), activityId: r.reflection?.activityId });
      else onDone(savedId.current);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy("");
  }

  if (first) return <FirstCardMaker label={first.label} activityId={first.activityId} onClose={() => onDone(savedId.current)} />;

  if (support) {
    return (
      <div className="stack">
        <p>Saved. Thanks for writing that down.</p>
        <SupportCard />
        <button className="btn dark block" onClick={() => onDone(savedId.current)}>Close</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div>
        <span className="as-label" id="refl-how">How was it?</span>
        <div className="rate-stars" role="radiogroup" aria-labelledby="refl-how">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={n === enjoyment} aria-label={`${n} of 5`} className={n <= enjoyment ? "on" : ""} onClick={() => { setEnjoyment(n); setError(""); }}><Icon name="star" size={32} /></button>
          ))}
        </div>
      </div>
      <div>
        <span className="as-label" id="refl-again">Would you do it again?</span>
        <div className="row" role="group" aria-labelledby="refl-again">
          <button type="button" className={`pill ${again === true ? "on" : ""}`} aria-pressed={again === true} onClick={() => setAgain(true)}>Yes</button>
          <button type="button" className={`pill ${again === false ? "on" : ""}`} aria-pressed={again === false} onClick={() => setAgain(false)}>Probably not</button>
        </div>
      </div>
      <div><label htmlFor="refl-day">When was it?</label><input id="refl-day" type="date" max={cityToday()} value={day} onChange={(e) => setDay(e.target.value)} /></div>
      <div>
        <label htmlFor="refl">Anything you want to remember? (optional)</label>
        <textarea id="refl" value={text} maxLength={3800} onChange={(e) => setText(e.target.value)} placeholder="Where was it? Who were you with? What would you try next?" />
      </div>
      {photosOn && (
        <div className="refl-photos">
          {files.map((f, n) => (
            <span key={f.url}>
              {f.file.type.startsWith("video/") ? <video src={f.url} muted playsInline /> : <img src={f.url} alt={`Photo ${n + 1}`} />}
              <button type="button" aria-label={`Take off photo ${n + 1}`} onClick={() => setFiles((xs) => xs.filter((x) => x !== f))}><Icon name="x" size={14} /></button>
            </span>
          ))}
          <label className="btn">
            <Icon name="camera" size={16} /> {files.length ? "Add more" : "Add your photos"}
            <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple hidden onChange={(e) => {
              const picked = [...(e.target.files ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
              setFiles((xs) => [...xs, ...picked].slice(0, 12));
              e.target.value = "";
            }} />
          </label>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn primary block" disabled={!!busy} onClick={submit}>{busy || (entry ? "Save changes" : "Save to my Journey")}</button>
    </div>
  );
}
