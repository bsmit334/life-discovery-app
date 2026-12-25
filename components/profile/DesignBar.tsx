"use client";
import { useState } from "react";
import { BOARD_FONTS, BOARD_THEMES, type BoardFontId, type ThemeMood } from "@/lib/boardTheme";
import { call } from "@/lib/client";
import {
  MAX_SECTIONS, MAX_SECTION_POSTS, MAX_SECTION_TITLE, PROFILE_LAYOUTS, PROFILE_LOOKS, PROFILE_SHAPES, SECTION_IDEAS, applyLook,
  type ProfileDesign, type ProfileLayoutId, type ProfileLookId, type ProfileSection, type ProfileShapeId,
} from "@/lib/profileDesign";
import type { PostView } from "@/lib/types";
import Icon from "../Icon";
import { SHAPE_CLIP } from "../board/Looks";
import { MoodRow, themesIn } from "../board/Swatches";
import { PostThumb } from "../PostThumb";
import DesignedPosts from "./DesignedPosts";

type Panel = null | "looks" | "colours";
const newSection = (kind: "picked" | "videos"): ProfileSection => kind === "videos"
  ? { id: "videos", kind, title: "Videos", layout: "strip", shape: "round" }
  : { id: `s${Math.random().toString(36).slice(2, 10)}`, kind, title: "", layout: "collage", shape: "rect", posts: [] };

/** Designing your profile: the page itself is the preview, and nobody else sees a change until Save. */
export default function DesignBar({ draft, setDraft, posts, onClose, onSaved }: {
  draft: ProfileDesign; setDraft: (d: ProfileDesign) => void; posts: PostView[]; onClose: () => void; onSaved: (d: ProfileDesign | null) => void;
}) {
  const [panel, setPanel] = useState<Panel>("looks");
  const [mood, setMood] = useState<ThemeMood | null>(null);
  const [sheet, setSheet] = useState<ProfileSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { sections } = draft;
  const full = sections.length >= MAX_SECTIONS;
  const change = (next: ProfileSection[]) => { setErr(""); setDraft({ ...draft, sections: next }); };
  const move = (i: number, by: number) => { const xs = [...sections]; const [s] = xs.splice(i, 1); xs.splice(i + by, 0, s); change(xs); };
  function put(s: ProfileSection) {
    change(sections.some((x) => x.id === s.id) ? sections.map((x) => (x.id === s.id ? s : x)) : [s, ...sections]);
    setSheet(null);
  }
  async function save() {
    setBusy(true);
    setErr("");
    try {
      const r = await call<{ design: ProfileDesign | null }>("/api/me/profile-design", draft, "PUT");
      onSaved(r.design);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const tab = (id: Exclude<Panel, null>, label: string) => <button className={`pill ${panel === id ? "on" : ""}`} aria-expanded={panel === id} onClick={() => setPanel(panel === id ? null : id)}>{label}</button>;
  return (
    <>
      <div className="arrange-bar pd-bar">
        <div className="pd-bar-row">
          <button className="btn sm" disabled={busy} onClick={onClose}>Cancel</button>
          <b>Design your profile</b>
          <button className="btn sm primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
        </div>
        <div className="pd-bar-row start">
          {tab("looks", "Looks")}
          {tab("colours", "Colours")}
          <button className="pill" disabled={full} onClick={() => setSheet(newSection("picked"))}><Icon name="plus" size={14} /> Section</button>
        </div>
        {panel === "looks" && (
          <div className="pd-picks">
            {(Object.keys(PROFILE_LOOKS) as ProfileLookId[]).map((id) => (
              <button key={id} className="pd-look" title={PROFILE_LOOKS[id].hint} onClick={() => { setErr(""); setDraft(applyLook(id, draft, posts)); }}><LookArt id={id} /><span>{PROFILE_LOOKS[id].label}</span></button>
            ))}
          </div>
        )}
        {panel === "colours" && (
          <>
            <MoodRow mood={mood} onMood={setMood} />
            <div className="pd-picks" key={mood ?? "all"}>
              {themesIn(mood).map((id) => {
                const t = BOARD_THEMES[id], on = !draft.bg && (draft.theme ?? "paper") === id;
                return <button key={id} className={`pd-swatch ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setDraft({ ...draft, theme: id === "paper" ? undefined : id, bg: undefined })}><i style={{ background: t.bg, color: t.ink }}>Aa</i><span>{t.label}</span></button>;
              })}
              <label className={`pd-swatch ${draft.bg ? "on" : ""}`}><i className="own" style={draft.bg ? { background: draft.bg } : undefined}><input type="color" aria-label="Your own colour" value={draft.bg ?? "#f1b5a0"} onChange={(e) => setDraft({ ...draft, bg: e.target.value, theme: undefined })} /></i><span>Your own</span></label>
            </div>
            <div className="pd-picks">
              {(Object.keys(BOARD_FONTS) as BoardFontId[]).map((id) => (
                <button key={id} className={`pill ${(draft.font ?? "clean") === id ? "on" : ""}`} style={{ fontFamily: BOARD_FONTS[id].family }} aria-pressed={(draft.font ?? "clean") === id} onClick={() => setDraft({ ...draft, font: id === "clean" ? undefined : id })}>{BOARD_FONTS[id].label}</button>
              ))}
            </div>
          </>
        )}
        {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>

      <DesignedPosts design={draft} posts={posts} tools={(s, i, count) => (
        <div className="pd-tools">
          <span className="small"><b>{s.kind === "picked" ? "Your section" : s.kind === "videos" ? "All videos" : "All posts"}</b>{count === 0 && <span className="muted"> {s.kind === "picked" ? "Empty. Nobody sees it until you add posts." : "Nothing to show here right now."}</span>}</span>
          <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
            <button className="icon-btn up" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="left" size={18} /></button>
            <button className="icon-btn down" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)}><Icon name="left" size={18} /></button>
            <button className="btn sm" onClick={() => setSheet(s)}>Edit</button>
          </span>
        </div>
      )} />
      {!full && posts.some((p) => p.mediaKind === "video") && !sections.some((s) => s.kind === "videos") && (
        <div className="center" style={{ padding: 16 }}><button className="btn sm" onClick={() => change([...sections, newSection("videos")])}><Icon name="plus" size={14} /> Add a row of all your videos</button></div>
      )}
      {sheet && <SectionSheet key={sheet.id} section={sheet} isNew={!sections.some((s) => s.id === sheet.id)} posts={posts} onClose={() => setSheet(null)} onDone={put}
        onRemove={sheet.kind === "posts" ? undefined : () => { change(sections.filter((s) => s.id !== sheet.id)); setSheet(null); }} />}
    </>
  );
}

function SectionSheet({ section, isNew, posts, onClose, onDone, onRemove }: { section: ProfileSection; isNew: boolean; posts: PostView[]; onClose: () => void; onDone: (s: ProfileSection) => void; onRemove?: () => void }) {
  const [s, setS] = useState(section);
  const picked = s.posts ?? [];
  const toggle = (id: string) => setS({ ...s, posts: picked.includes(id) ? picked.filter((x) => x !== id) : picked.length < MAX_SECTION_POSTS ? [...picked, id] : picked });
  const own = s.kind === "picked";
  return (
    <div className="modal-back" onClick={onClose} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="modal stack pd-sheet" role="dialog" aria-modal="true" aria-label={isNew ? "New section" : "Edit section"} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2 style={{ margin: 0 }}>{isNew ? "New section" : own ? "Edit section" : s.kind === "videos" ? "All videos" : "All posts"}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        <div>
          <label htmlFor="pd-name">{own ? "Name" : "Heading (optional)"}</label>
          <input id="pd-name" autoFocus={isNew} value={s.title} maxLength={MAX_SECTION_TITLE} placeholder={own ? "e.g. Trip 2027" : "No heading"} onChange={(e) => setS({ ...s, title: e.target.value })} />
          {isNew && !s.title && <div className="row" style={{ gap: 6, marginTop: 8 }}>{SECTION_IDEAS.map((t) => <button key={t} className="chip" onClick={() => setS({ ...s, title: t })}>{t}</button>)}</div>}
        </div>
        <div>
          <div className="pd-label">Layout</div>
          <div className="pd-picks">
            {(Object.keys(PROFILE_LAYOUTS) as ProfileLayoutId[]).map((id) => (
              <button key={id} className={`pd-look ${s.layout === id ? "on" : ""}`} aria-pressed={s.layout === id} title={PROFILE_LAYOUTS[id].hint} onClick={() => setS({ ...s, layout: id, ...(id === "cutouts" && s.shape === "rect" && { shape: "mix" as const }) })}><LayoutArt id={id} /><span>{PROFILE_LAYOUTS[id].label}</span></button>
            ))}
          </div>
          <p className="muted small" style={{ margin: "6px 0 0" }}>{PROFILE_LAYOUTS[s.layout].hint}.</p>
        </div>
        <div>
          <div className="pd-label">Photo shape</div>
          <div className="pd-picks">
            {(Object.keys(PROFILE_SHAPES) as ProfileShapeId[]).map((id) => (
              <button key={id} className={`pd-shape ${s.shape === id ? "on" : ""}`} aria-pressed={s.shape === id} onClick={() => setS({ ...s, shape: id })}>
                {id === "mix" ? <i className="mix"><b className="sh-circle" /><b className="sh-arch" /><b /></i> : <i className={`sh-${id}`} style={SHAPE_CLIP[id]} />}<span>{PROFILE_SHAPES[id]}</span>
              </button>
            ))}
          </div>
        </div>
        {s.kind === "posts" && (
          <label className="row" style={{ gap: 10, flexWrap: "nowrap", fontWeight: 500 }}><input type="checkbox" checked={!!s.rest} onChange={(e) => setS({ ...s, rest: e.target.checked })} style={{ width: 20, height: 20, flex: "none" }} /> Leave out posts my other sections already show</label>
        )}
        {own && (
          <div>
            <div className="pd-label">Posts <span className="muted" style={{ fontWeight: 400 }}>{picked.length ? `${picked.length} of up to ${MAX_SECTION_POSTS}, in the order you tap them` : "Tap the ones you want, in order"}</span></div>
            {posts.length === 0 ? <p className="muted small">Share a post first, then add it here.</p> : (
              <div className="hl-choices">
                {posts.map((p, i) => {
                  const n = picked.indexOf(p.id);
                  return <button key={p.id} className={`tile ${n >= 0 ? "picked" : ""}`} aria-pressed={n >= 0} aria-label={`Post ${i + 1}: ${p.caption.slice(0, 60)}`} onClick={() => toggle(p.id)}><PostThumb p={p} />{n >= 0 && <span className="hl-n">{n + 1}</span>}</button>;
                })}
              </div>
            )}
          </div>
        )}
        <div className="row pd-sheet-end">
          <button className="btn primary" disabled={own && (!s.title.trim() || !picked.length)} onClick={() => onDone({ ...s, title: s.title.trim() })}>{isNew ? "Add section" : "Done"}</button>
          {!isNew && onRemove && <button className="btn" onClick={onRemove}>Remove section</button>}
        </div>
      </div>
    </div>
  );
}

// Little drawings of each layout and look.
type Box = [x: number, y: number, w: number, h: number, r?: number];
const LAYOUT_BOXES: Record<ProfileLayoutId, Box[]> = {
  grid: [0, 1, 2].flatMap((y) => [0, 1, 2].map((x): Box => [4 + x * 14, 4 + y * 14, 12, 12])),
  collage: [[4, 4, 26, 26], [32, 4, 12, 12], [32, 18, 12, 12], [4, 32, 12, 12], [18, 32, 26, 12]],
  cutouts: [[4, 5, 24, 24, -5], [23, 9, 20, 22, 6], [8, 27, 28, 17, 2]],
  strip: [[4, 14, 15, 20], [21, 14, 15, 20], [38, 14, 10, 20]],
  big: [[4, 4, 19, 19], [25, 4, 19, 19], [4, 25, 19, 19], [25, 25, 19, 19]],
};
const LayoutArt = ({ id, bg, ink }: { id: ProfileLayoutId; bg?: string; ink?: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden style={{ background: bg, color: ink }}>{LAYOUT_BOXES[id].map(([x, y, w, h, r], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={2} fill="currentColor" stroke={bg ?? "var(--soft)"} opacity={i % 2 ? 0.55 : 0.85} transform={r ? `rotate(${r} ${x + w / 2} ${y + h / 2})` : undefined} />)}</svg>
);
function LookArt({ id }: { id: ProfileLookId }) {
  if (id === "shapes") return <svg viewBox="0 0 48 48" aria-hidden style={{ background: BOARD_THEMES.lively.bg }}><path d="M5 43V18a10 10 0 0 1 20 0v25z" fill="#164a3a" /><circle cx="35" cy="14" r="9" fill="#e86a4a" /><rect x="28" y="27" width="15" height="16" rx="5" fill="#c5dc58" /></svg>;
  const t = id === "scrapbook" ? BOARD_THEMES.linen : id === "night" ? BOARD_THEMES.afterdark : null;
  return <LayoutArt id={id === "standard" ? "grid" : id === "scrapbook" ? "cutouts" : id === "night" ? "big" : "collage"} bg={t?.bg} ink={id === "night" ? BOARD_THEMES.afterdark.accent : t?.ink} />;
}
