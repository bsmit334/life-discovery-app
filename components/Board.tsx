"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import Icon from "./Icon";
import ReflectionForm from "./ReflectionForm";
import PhotoPicker from "./board/PhotoPicker";
import FreeBoard from "./board/FreeBoard";
import { TileMedia, photoOf, themeLabel, openHref, fmtDate, countdown, daysUntil, tilt, type Item } from "./board/media";
import type { JourneyPhoto } from "@/lib/journey";
import { BOARD_STATES, BOARD_STATE_LABELS, CATEGORY_LABELS, type BoardItem, type BoardState, type Reflection } from "@/lib/types";
import {
  BOARD_FONTS, BOARD_LAYOUTS, BOARD_THEMES, TILE_SIZES, TILE_SIZE_LABELS, arrange, autoSize, cleanStyle, isDark,
  type BoardFontId, type BoardLayoutId, type BoardStyle, type BoardThemeId, type TileSize,
} from "@/lib/boardTheme";

const LOCAL_KEY = "lively.boardStyle";
const STEPS: BoardState[] = ["curious", "want_to_try", "planning", "tried"];
const done = (s: BoardState) => s === "tried" || s === "ongoing";
type Tab = "board" | "moments" | "design";
type Picking = { kind: "item"; item: Item } | { kind: "cover" } | { kind: "draft" } | { kind: "bg" } | null;

function themeVars(id: BoardThemeId): CSSProperties {
  const t = BOARD_THEMES[id];
  return { "--b-bg": t.bg, "--b-ink": t.ink, "--b-sub": t.sub, "--b-accent": t.accent, "--b-card": t.card } as CSSProperties;
}

/** The theme, then your own colour, photo and font on top. */
function boardVars(s: BoardStyle): { vars: CSSProperties; dark: boolean } {
  const vars = { ...themeVars(s.theme), "--b-font": BOARD_FONTS[s.font].family } as Record<string, string>;
  let dark: boolean = BOARD_THEMES[s.theme].dark;
  if (s.bgColor) {
    dark = isDark(s.bgColor);
    vars["--b-bg"] = s.bgColor;
    vars["--b-ink"] = dark ? "#ffffff" : "#14211b";
    vars["--b-sub"] = dark ? "rgba(255,255,255,.72)" : "rgba(20,33,27,.66)";
    vars["--b-card"] = dark ? "rgba(255,255,255,.1)" : "#ffffff";
    vars["--b-accent"] = dark ? "#c5dc58" : "#164a3a";
  }
  if (s.bgPhoto) {
    vars.backgroundImage = `linear-gradient(color-mix(in srgb, var(--b-bg) 72%, transparent), color-mix(in srgb, var(--b-bg) 82%, transparent)), url("${s.bgPhoto.replace(/["\\\n]/g, "")}")`;
    vars.backgroundSize = "cover";
    vars.backgroundPosition = "center";
    vars.backgroundAttachment = "fixed";
  }
  return { vars: vars as CSSProperties, dark };
}

function Stamp({ date, small }: { date: string; small?: boolean }) {
  return (
    <span className={`stamp ${small ? "sm" : ""}`} aria-label={`Tried ${fmtDate(date)}`}>
      <b>Tried</b>
      <span>{fmtDate(date)}</span>
    </span>
  );
}

export default function Board({
  initial, name, style: savedStyle, styleSaved, reflections: initialReflections, journeyPhotos = {}, uploads, design,
}: {
  journeyPhotos?: Record<string, JourneyPhoto[]>;
  initial: Item[];
  name: string;
  style: BoardStyle;
  styleSaved: boolean;
  reflections: Reflection[];
  uploads: boolean;
  design?: ReactNode;
}) {
  const [items, setItems] = useState(initial);
  const [style, setStyle] = useState(savedStyle);
  const [reflections, setReflections] = useState(initialReflections);
  const [tab, setTab] = useState<Tab>("board");
  const [state, setState] = useState<BoardState | "all">("all");
  const [collection, setCollection] = useState<string | null>(null);
  const [arranging, setArranging] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [reflecting, setReflecting] = useState<Item | null>(null);
  const [celebrate, setCelebrate] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState<Picking>(null);
  const [draft, setDraft] = useState({ title: "", theme: "", notes: "", photo: "" });
  const [dragId, setDragId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Before the database table exists online, keep the look on this device.
  useEffect(() => {
    if (styleSaved) return;
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) setStyle(cleanStyle(JSON.parse(raw)));
    } catch {}
  }, [styleSaved]);

  function saveStyle(patch: Partial<BoardStyle>) {
    setStyle((cur) => {
      const next = cleanStyle(patch, cur);
      if (!styleSaved) {
        try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {}
      } else {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => call("/api/board/style", next, "PUT").catch(() => {}), 350);
      }
      return next;
    });
  }

  const ordered = useMemo(() => arrange(items, style.order), [items, style.order]);
  const firstName = name.trim().split(/\s+/)[0] || "My";
  const title = style.title || `${firstName === "My" ? "My" : `${firstName}'s`} Life Board`;
  const tagline = style.tagline || "Everything I want to try, plan and remember.";
  const triedAt = (i: Item) => reflections.find((r) => r.boardItemId === i.id)?.createdAt ?? i.updatedAt;

  const counts = Object.fromEntries(BOARD_STATES.map((s) => [s, items.filter((i) => i.state === s).length])) as Record<BoardState, number>;
  const triedCount = counts.tried + counts.ongoing;
  const pct = items.length ? Math.round((triedCount / items.length) * 100) : 0;

  const collections = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of ordered) m.set(i.theme, [...(m.get(i.theme) ?? []), i]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [ordered]);

  const shown = ordered.filter((i) => (state === "all" || i.state === state) && (!collection || i.theme === collection));
  const upNext = items.filter((i) => i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0).sort((a, b) => a.planDate!.localeCompare(b.planDate!)).slice(0, 8);
  const moments = ordered.filter((i) => done(i.state)).sort((a, b) => triedAt(b).localeCompare(triedAt(a)));

  const coverItem = items.find((i) => i.id === style.coverId);
  const coverUrl = style.photos.__cover || (coverItem ? photoOf(coverItem, style.photos, true) : null);
  const mosaic = ordered.map((i) => photoOf(i, style.photos)).filter((u): u is string => !!u).slice(0, 5);
  const boardPhotos = [...new Set(ordered.map((i) => photoOf(i, style.photos, true)).filter((u): u is string => !!u))].slice(0, 12);

  // ---------- item changes ----------
  async function patch(id: string, p: Partial<BoardItem>) {
    const updated = await call<BoardItem>(`/api/board/${id}`, p, "PATCH");
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...updated } : x)));
    setEditing((e) => (e && e.id === id ? { ...e, ...updated } : e));
  }
  async function remove(id: string) {
    await call(`/api/board/${id}`, undefined, "DELETE");
    setItems((xs) => xs.filter((x) => x.id !== id));
    setEditing(null);
  }
  async function addCustom() {
    if (!draft.title.trim()) return;
    const item = await call<BoardItem>("/api/board", { title: draft.title, theme: draft.theme.trim() || "my ideas", notes: draft.notes });
    setItems((xs) => [{ ...item, activity: null }, ...xs]);
    if (draft.photo) saveStyle({ photos: { ...style.photos, [item.id]: draft.photo } });
    setDraft({ title: "", theme: "", notes: "", photo: "" });
    setAdding(false);
  }

  // ---------- arranging ----------
  function move(id: string, to: number) {
    const ids = ordered.map((i) => i.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    saveStyle({ order: ids });
  }
  function nudge(id: string, by: number) {
    const all = ordered.map((i) => i.id);
    move(id, all.indexOf(id) + by);
  }
  function sizeOf(i: Item, n: number): TileSize {
    return style.sizes[i.id] ?? autoSize(n);
  }
  function cycleSize(i: Item, n: number) {
    const cur = sizeOf(i, n);
    saveStyle({ sizes: { ...style.sizes, [i.id]: TILE_SIZES[(TILE_SIZES.indexOf(cur) + 1) % TILE_SIZES.length] } });
  }
  function setPhoto(key: string, url: string | null) {
    const photos = { ...style.photos };
    if (url) photos[key] = url;
    else delete photos[key];
    saveStyle({ photos });
  }

  // ---------- pieces ----------
  function tile(i: Item, n: number) {
    const size = sizeOf(i, n);
    const layout = style.layout;
    const label = BOARD_STATE_LABELS[i.state];
    const isNote = !photoOf(i, style.photos) && i.cover?.kind !== "video";
    const body = (
      <>
        <div className="bt-media">
          <TileMedia i={i} photos={style.photos} large={size === "l"} />
          {layout === "collage" && !isNote && <span className="bt-shade" />}
          {i.cover?.kind === "video" && !style.photos[i.id] && <span className="bt-video"><Icon name="reels" size={16} /></span>}
          {!done(i.state) && <span className="bt-state">{label}</span>}
          {done(i.state) && <Stamp date={triedAt(i)} small={size === "s" || layout === "grid"} />}
          {i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0 && <span className="bt-date"><Icon name="calendar" size={12} /> {countdown(i.planDate)}</span>}
          {layout === "collage" && !isNote && <span className="bt-title">{i.title}</span>}
        </div>
        {layout !== "collage" && !(isNote && layout === "pinned") && <span className="bt-caption">{i.title}</span>}

      </>
    );
    const cls = `btile sz-${size} ${isNote ? "is-note" : ""} ${done(i.state) ? "is-done" : ""} ${dragId === i.id ? "dragging" : ""}`;
    const rot = layout === "pinned" ? ({ "--tilt": `${tilt(i.id)}deg` } as CSSProperties) : undefined;
    if (!arranging) {
      return (
        <button key={i.id} className={cls} style={rot} onClick={() => setEditing(i)} aria-label={`${i.title}, ${label}`}>
          {layout === "pinned" && <span className="bt-pin" />}
          {body}
        </button>
      );
    }
    return (
      <div
        key={i.id}
        className={`${cls} arranging`}
        style={rot}
        draggable
        onDragStart={(e) => { setDragId(i.id); e.dataTransfer.effectAllowed = "move"; }}
        onDragEnd={() => setDragId(null)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== i.id) move(dragId, ordered.findIndex((x) => x.id === i.id)); setDragId(null); }}
      >
        {layout === "pinned" && <span className="bt-pin" />}
        {body}
        <div className="bt-tools">
          <button onClick={() => nudge(i.id, -1)} aria-label="Move earlier"><Icon name="left" size={16} /></button>
          {layout !== "grid" && <button onClick={() => cycleSize(i, n)} aria-label={`Size: ${TILE_SIZE_LABELS[size]}. Change size`}><Icon name="resize" size={15} /><span>{TILE_SIZE_LABELS[size]}</span></button>}
          <button onClick={() => setPicking({ kind: "item", item: i })} aria-label="Change photo"><Icon name="image" size={15} /></button>
          <button onClick={() => nudge(i.id, 1)} aria-label="Move later"><Icon name="right" size={16} /></button>
        </div>
      </div>
    );
  }

  const { vars, dark } = boardVars(style);

  return (
    <div className={`lboard theme-${style.theme} font-${style.font} ${dark ? "dark" : ""} ${style.bgColor || style.bgPhoto ? "custom-bg" : ""}`} style={vars}>
      {/* ---------- hero ---------- */}
      <section className="bhero">
        <div className="bhero-art">
          {coverUrl ? (
            <img src={coverUrl} alt="" referrerPolicy="no-referrer" />
          ) : mosaic.length >= 3 ? (
            <div className={`bhero-mosaic n${Math.min(mosaic.length, 5)}`}>{mosaic.map((u, n) => <img key={n} src={u} alt="" referrerPolicy="no-referrer" />)}</div>
          ) : (
            <div className="bhero-blank" />
          )}
          <span className="bhero-shade" />
        </div>
        <div className="bhero-body">
          <span className="bhero-lock"><Icon name="lock" size={12} /> Private to you</span>
          <h1>{title}</h1>
          <p>{tagline}</p>
          <div className="bhero-stats">
            <span><b>{items.length}</b> saved</span>
            <span><b>{counts.planning}</b> planning</span>
            <span><b>{triedCount}</b> tried</span>
          </div>
          {items.length > 0 && (
            <div className="bhero-progress" aria-label={`${pct}% tried`}>
              <div><i style={{ width: `${Math.max(pct, 3)}%` }} /></div>
              <span>{triedCount ? `You've tried ${triedCount} of ${items.length}` : "Your first one is waiting"}</span>
            </div>
          )}
          <div className="bhero-actions">
            <button className="btn lime" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add</button>
            <button className="btn glass" onClick={() => setCustomizing(true)}><Icon name="brush" size={16} /> Customize</button>
            {tab === "board" && items.length > 1 && (
              <button className={`btn glass ${arranging ? "on" : ""}`} onClick={() => setArranging(!arranging)}><Icon name="move" size={16} /> {arranging ? "Done" : "Arrange"}</button>
            )}
          </div>
        </div>
      </section>

      {/* ---------- tabs ---------- */}
      <div className="btabs" role="tablist">
        {([["board", "Board", items.length], ["moments", "Tried moments", moments.length], ["design", "Design your life", null]] as const).map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => { setTab(id); setArranging(false); }}>
            {label}{n !== null && <span>{n}</span>}
          </button>
        ))}
      </div>

      {tab === "design" && <div className="bdesign">{design}</div>}

      {/* ---------- moments ---------- */}
      {tab === "moments" && (
        <section>
          <div className="bsection-head">
            <h2>{moments.length ? `${moments.length} ${moments.length === 1 ? "first" : "firsts"} and counting` : "Your firsts will live here"}</h2>
            <p>{moments.length ? "Every new thing you've tried, with what you thought of it." : "When you try something on your board, tap I tried it. It lands here with your rating and a note to look back on."}</p>
          </div>
          <div className="moments">
            {moments.map((i) => {
              const r = reflections.find((x) => x.boardItemId === i.id);
              const own = r ? (journeyPhotos[r.id] ?? []) : [];
              const first = own.find((p) => p.kind === "image") ?? own[0];
              return (
                <article key={i.id} className="moment">
                  <button className="moment-photo" onClick={() => setEditing(i)} aria-label={i.title}>
                    {first ? (first.kind === "video" ? <video className="tm" src={first.url} muted playsInline preload="metadata" /> : <img className="tm" src={first.url} alt="" loading="lazy" />) : <TileMedia i={i} photos={style.photos} large />}
                    {own.length > 1 && <span className="moment-count"><Icon name="image" size={12} /> {own.length}</span>}
                    <Stamp date={triedAt(i)} />
                  </button>
                  <div className="moment-body">
                    <div className="moment-meta">{themeLabel(i.theme)} · {fmtDate(triedAt(i), { month: "long", day: "numeric", year: "numeric" })}</div>
                    <h3>{i.title}</h3>
                    {r ? (
                      <>
                        <div className="moment-rating" aria-label={`${r.enjoyment} of 5`}>
                          {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= r.enjoyment ? "on" : ""}><Icon name="star" size={15} /></span>)}
                          {r.wouldDoAgain && <em>Would do again</em>}
                        </div>
                        {r.text && <blockquote>{r.text}</blockquote>}
                        <Link href="/journey" className="moment-link">{own.length ? "See it on your Journey" : "Add your photos on your Journey"}</Link>
                      </>
                    ) : (
                      <button className="btn small-btn" onClick={() => setReflecting(i)}>Add how it went</button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------- board ---------- */}
      {tab === "board" && (
        <>
          {upNext.length > 0 && !arranging && (
            <section className="upnext">
              <h2 className="bh2">Up next</h2>
              <div className="upnext-row">
                {upNext.map((i) => (
                  <button key={i.id} className="upnext-card" onClick={() => setEditing(i)}>
                    <TileMedia i={i} photos={style.photos} />
                    <span className="upnext-when">{countdown(i.planDate!)}</span>
                    <span className="upnext-title">{i.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {collections.length > 1 && !arranging && (
            <section>
              <h2 className="bh2">Collections</h2>
              <div className="collections">
                <button className={`coll ${!collection ? "on" : ""}`} onClick={() => setCollection(null)}>
                  <div className={`coll-cover n${Math.min(3, ordered.length)}`}>{ordered.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />)}</div>
                  <b>Everything</b><span>{items.length} saved</span>
                </button>
                {collections.map(([t, xs]) => (
                  <button key={t} className={`coll ${collection === t ? "on" : ""}`} onClick={() => setCollection(collection === t ? null : t)}>
                    <div className={`coll-cover n${Math.min(3, xs.length)}`}>{xs.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />)}</div>
                    <b>{themeLabel(t)}</b><span>{xs.length} saved{xs.some((x) => done(x.state)) ? ` · ${xs.filter((x) => done(x.state)).length} tried` : ""}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {items.length > 0 && (
            <div className="bfilter">
              <div className="pills">
                <button className={`pill ${state === "all" ? "on" : ""}`} onClick={() => setState("all")}>All</button>
                {BOARD_STATES.map((s) => counts[s] > 0 && (
                  <button key={s} className={`pill ${state === s ? "on" : ""}`} onClick={() => setState(s)}>{BOARD_STATE_LABELS[s]} <span className="pill-n">{counts[s]}</span></button>
                ))}
              </div>
              {collection && <button className="chip" onClick={() => setCollection(null)}>{themeLabel(collection)} <Icon name="x" size={12} /></button>}
            </div>
          )}

          {arranging && (
            <div className="arrange-tip">
              <Icon name="move" size={16} /> {style.layout === "free"
                ? "Drag anything anywhere. Drag a corner to resize, and use the buttons to tilt or bring to the front."
                : "Drag photos to reorder, or use the arrows. Change a tile's size or photo with the buttons on it."}
              <button className="btn dark" onClick={() => setArranging(false)}>Done</button>
            </div>
          )}

          {items.length === 0 && (
            <div className="bempty">
              <h2>Start your board</h2>
              <p>Save anything that sparks something. A class, a trip, a place to eat, a goal. Your board fills up as you go, and it's only ever yours.</p>
              <div className="bempty-cards">
                <Link href="/discover" className="bempty-card"><b>Explore ideas</b><span>Hobbies, classes and firsts near you</span></Link>
                <Link href="/events" className="bempty-card"><b>What's on</b><span>Dated events worth planning around</span></Link>
                <button className="bempty-card" onClick={() => setAdding(true)}><b>Add my own</b><span>A dream trip, a goal, anything</span></button>
              </div>
            </div>
          )}

          {items.length > 0 && shown.length === 0 && <p className="bnone">Nothing here with that filter yet.</p>}

          {shown.length > 0 && style.layout === "free" && (
            <FreeBoard
              items={shown}
              free={style.free}
              arranging={arranging}
              onOpen={setEditing}
              onChange={(free) => saveStyle({ free })}
              media={(i) => (
                <>
                  <TileMedia i={i} photos={style.photos} large={(style.free[i.id]?.w ?? 0) > 30} />
                  {done(i.state) && <Stamp date={triedAt(i)} small />}
                  {i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0 && <span className="bt-date"><Icon name="calendar" size={12} /> {countdown(i.planDate)}</span>}
                </>
              )}
              caption={(i) => <span className="bt-caption">{i.title}</span>}
            />
          )}
          {shown.length > 0 && style.layout !== "free" && (
            <div className={`bcanvas layout-${style.layout}`}>
              {shown.map((i, n) => tile(i, n))}
            </div>
          )}
        </>
      )}

      {/* ---------- customize ---------- */}
      {customizing && (
        <div className="modal-back" onClick={() => setCustomizing(false)}>
          <div className="modal stack customize" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Make it yours</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setCustomizing(false)}><Icon name="x" size={18} /></button>
            </div>
            <div className="field"><label>Board name</label><input defaultValue={style.title} placeholder={title} maxLength={60} onBlur={(e) => saveStyle({ title: e.target.value })} /></div>
            <div className="field"><label>Tagline</label><input defaultValue={style.tagline} placeholder={tagline} maxLength={140} onBlur={(e) => saveStyle({ tagline: e.target.value })} /></div>
            <div className="field">
              <label>Cover</label>
              <div className="row">
                <button className="btn" onClick={() => setPicking({ kind: "cover" })}><Icon name="image" size={16} /> Choose a cover photo</button>
                {(style.coverId || style.photos.__cover) && <button className="btn" onClick={() => { setPhoto("__cover", null); saveStyle({ coverId: null }); }}>Use a collage of my board</button>}
              </div>
            </div>
            <div className="field">
              <label>Theme</label>
              <div className="theme-swatches">
                {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((t) => (
                  <button key={t} className={`swatch ${style.theme === t ? "on" : ""}`} style={themeVars(t)} onClick={() => saveStyle({ theme: t })} aria-pressed={style.theme === t}>
                    <span className="swatch-chip"><i /><i /></span>{BOARD_THEMES[t].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Layout</label>
              <div className="layout-opts">
                {(Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).map((l) => (
                  <button key={l} className={`layout-opt ${style.layout === l ? "on" : ""}`} onClick={() => saveStyle({ layout: l })} aria-pressed={style.layout === l}>
                    <span className={`layout-icon li-${l}`}><i /><i /><i /><i /></span>
                    <b>{BOARD_LAYOUTS[l].label}</b><span>{BOARD_LAYOUTS[l].hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Background</label>
              <div className="row">
                <label className="btn color-btn">
                  <span className="color-dot" style={{ background: style.bgColor ?? BOARD_THEMES[style.theme].bg }} /> Pick a colour
                  <input type="color" value={style.bgColor ?? BOARD_THEMES[style.theme].bg} onChange={(e) => saveStyle({ bgColor: e.target.value })} />
                </label>
                <button className="btn" onClick={() => setPicking({ kind: "bg" })}><Icon name="image" size={16} /> {style.bgPhoto ? "Change photo" : "Use a photo"}</button>
                {(style.bgColor || style.bgPhoto) && <button className="btn" onClick={() => saveStyle({ bgColor: null, bgPhoto: null })}>Use the theme</button>}
              </div>
            </div>
            <div className="field">
              <label>Title font</label>
              <div className="font-opts">
                {(Object.keys(BOARD_FONTS) as BoardFontId[]).map((f) => (
                  <button key={f} className={`font-opt ${style.font === f ? "on" : ""}`} style={{ fontFamily: BOARD_FONTS[f].family }} onClick={() => saveStyle({ font: f })} aria-pressed={style.font === f}>
                    <b>Aa</b><span>{BOARD_FONTS[f].label}</span>
                  </button>
                ))}
              </div>
            </div>
            {!styleSaved && <p className="muted small">Your look is saved on this device for now.</p>}
            <button className="btn primary block" onClick={() => setCustomizing(false)}>Done</button>
          </div>
        </div>
      )}

      {/* ---------- item sheet ---------- */}
      {editing && (
        <div className="modal-back" onClick={() => setEditing(null)}>
          <div className="modal isheet" onClick={(e) => e.stopPropagation()}>
            <div className="isheet-media">
              <TileMedia i={editing} photos={style.photos} large controls />
              {done(editing.state) && <Stamp date={triedAt(editing)} />}
              <button className="isheet-close icon-btn" aria-label="Close" onClick={() => setEditing(null)}><Icon name="x" size={18} /></button>
            </div>
            <div className="isheet-body stack">
              <div>
                <div className="muted small">{themeLabel(editing.theme)}</div>
                <h2 style={{ margin: "2px 0 0" }}>{editing.title}</h2>
              </div>
              <div className="steps" role="group" aria-label="Where you are with this">
                {STEPS.map((s, n) => {
                  const at = editing.state === "ongoing" ? 3 : STEPS.indexOf(editing.state);
                  return (
                    <button key={s} className={`step ${n <= at ? "on" : ""} ${n === at ? "cur" : ""}`} onClick={() => (s === "tried" && !done(editing.state) ? (setReflecting(editing), setEditing(null)) : patch(editing.id, { state: s }))}>
                      <i />{BOARD_STATE_LABELS[s]}
                    </button>
                  );
                })}
              </div>
              {done(editing.state) && (
                <label className="row small" style={{ gap: 8 }}>
                  <input type="checkbox" checked={editing.state === "ongoing"} onChange={(e) => patch(editing.id, { state: e.target.checked ? "ongoing" : "tried" })} />
                  I'm still doing this (ongoing)
                </label>
              )}
              <div className="row" style={{ flexWrap: "nowrap" }}>
                {editing.cover && <Link href={editing.cover.href} className="btn dark" style={{ flex: 1 }}>{editing.cover.kind === "video" ? "Watch the video" : "View the post"}</Link>}
                {editing.activityId && <Link href={`/activity/${editing.activityId}`} className={`btn ${editing.cover ? "" : "dark"}`} style={{ flex: 1 }}>Open the idea</Link>}
                {!openHref(editing) && !done(editing.state) && <button className="btn primary" style={{ flex: 1 }} onClick={() => { setReflecting(editing); setEditing(null); }}>I tried it</button>}
              </div>
              {editing.activity?.howToBegin && editing.activity.howToBegin.length > 0 && !done(editing.state) && (
                <div className="why-box"><b>Next steps:</b> {editing.activity.howToBegin.join(" → ")}</div>
              )}
              <div className="row isheet-tools">
                <button className="btn" onClick={() => setPicking({ kind: "item", item: editing })}><Icon name="image" size={16} /> Change photo</button>
                <button className="btn" onClick={() => { saveStyle({ coverId: editing.id }); setPhoto("__cover", null); }} disabled={style.coverId === editing.id}>
                  {style.coverId === editing.id ? "Board cover" : "Make board cover"}
                </button>
              </div>
              <div className="field"><label>Collection</label>
                <input list="board-collections" defaultValue={themeLabel(editing.theme)} onBlur={(e) => { const v = e.target.value.trim(); const key = Object.entries(CATEGORY_LABELS).find(([, l]) => l === v)?.[0] ?? v.toLowerCase(); if (key && key !== editing.theme) patch(editing.id, { theme: key }); }} />
              </div>
              <div className="field"><label>Plan date</label><input type="date" defaultValue={editing.planDate} onBlur={(e) => patch(editing.id, { planDate: e.target.value })} /></div>
              <div className="field"><label>Notes</label><textarea defaultValue={editing.notes} onBlur={(e) => patch(editing.id, { notes: e.target.value })} placeholder="Who to go with, what to bring, questions to ask…" /></div>
              <div className="field"><label>Links (one per line)</label><textarea style={{ minHeight: 60 }} defaultValue={editing.links.join("\n")} onBlur={(e) => patch(editing.id, { links: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} placeholder="https://…" /></div>
              <div className="row">
                {!done(editing.state) && openHref(editing) && <button className="btn primary" onClick={() => { setReflecting(editing); setEditing(null); }}>I tried it</button>}
                <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => remove(editing.id)}>Remove from board</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <datalist id="board-collections">{collections.map(([t]) => <option key={t} value={themeLabel(t)} />)}</datalist>

      {/* ---------- add ---------- */}
      {adding && (
        <div className="modal-back" onClick={() => setAdding(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Add to your board</h2>
            <p className="muted small">A dream trip, a goal, something a friend told you about. Only you can see it.</p>
            <button className="add-photo" onClick={() => setPicking({ kind: "draft" })} style={draft.photo ? { backgroundImage: `url("${draft.photo}")` } : undefined}>
              {!draft.photo && <><Icon name="image" size={22} /><span>Add a photo</span></>}
            </button>
            <input placeholder="e.g. See the northern lights" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <input list="board-collections" placeholder="Collection (e.g. Travel, Get fit, Style)" value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} />
            <textarea placeholder="Notes (optional)" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            <div className="row"><button className="btn primary" onClick={addCustom} disabled={!draft.title.trim()}>Add to board</button><button className="btn" onClick={() => setAdding(false)}>Cancel</button></div>
          </div>
        </div>
      )}

      {/* ---------- photo picker ---------- */}
      {picking && (
        <PhotoPicker
          title={picking.kind === "cover" ? "Choose a cover" : picking.kind === "bg" ? "Background photo" : picking.kind === "draft" ? "Pick a photo" : `Photo for "${picking.item.title}"`}
          suggested={picking.kind === "cover" || picking.kind === "bg" ? boardPhotos : []}
          category={picking.kind === "item" ? picking.item.activity?.category ?? picking.item.theme : undefined}
          uploads={uploads}
          onClose={() => setPicking(null)}
          onClear={picking.kind === "item" && style.photos[picking.item.id] ? () => { setPhoto(picking.item.id, null); setPicking(null); } : undefined}
          onPick={(url) => {
            if (picking.kind === "cover") { setPhoto("__cover", url); saveStyle({ coverId: null }); }
            else if (picking.kind === "bg") saveStyle({ bgPhoto: url });
            else if (picking.kind === "draft") setDraft((d) => ({ ...d, photo: url }));
            else setPhoto(picking.item.id, url);
            setPicking(null);
          }}
        />
      )}

      {/* ---------- tried it ---------- */}
      {reflecting && (
        <div className="modal-back" onClick={() => setReflecting(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>How did “{reflecting.title}” go?</h2>
            <p className="muted small">Only you can see this. It goes on your Tried moments and helps us suggest better things next time.</p>
            <ReflectionForm
              boardItemId={reflecting.id}
              onDone={() => {
                const it = reflecting;
                const at = new Date().toISOString();
                setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, state: x.state === "ongoing" ? "ongoing" : "tried", updatedAt: at } : x)));
                call<Reflection[]>("/api/reflections", undefined, "GET").then(setReflections).catch(() => {});
                setReflecting(null);
                setCelebrate({ ...it, state: "tried", updatedAt: at });
              }}
            />
          </div>
        </div>
      )}

      {celebrate && (
        <div className="modal-back" onClick={() => setCelebrate(null)}>
          <div className="celebrate" onClick={(e) => e.stopPropagation()}>
            <div className="celebrate-photo">
              <TileMedia i={celebrate} photos={style.photos} large />
              <Stamp date={celebrate.updatedAt} />
            </div>
            <div className="celebrate-body">
              <span className="muted small">A new first</span>
              <h2>{celebrate.title}</h2>
              <p className="muted">Added to your Tried moments. {triedCount > 1 ? `That's ${triedCount} things you've tried.` : "Your first of many."}</p>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <button className="btn primary" style={{ flex: 1 }} onClick={() => { setCelebrate(null); setTab("moments"); }}>See my moments</button>
                <button className="btn" style={{ flex: 1 }} onClick={() => setCelebrate(null)}>Back to board</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
