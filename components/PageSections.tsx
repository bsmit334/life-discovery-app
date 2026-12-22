"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import { KIND_INFO, SECTION_KINDS, dayLabel, parseSchedule, splitDates, timeRange, whenLabel, type PageItem, type PageSection, type SectionKind } from "@/lib/pageKinds";
import FriendPicker from "./FriendPicker";
import Icon from "./Icon";
import SendTo from "./messages/SendTo";

type Owner = { username: string; name: string };
const itemHref = (o: { username: string }, id: string) => `/u/${o.username}/i/${id}`;
const signUp = () => { window.location.href = `/signup?next=${encodeURIComponent(location.pathname + location.search)}`; };

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2 style={{ margin: 0 }}>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

/** Asks once more before doing something that can't be undone. */
function SureButton({ label, sure, onYes, className = "btn sm" }: { label: string; sure: string; onYes: () => void; className?: string }) {
  const [asked, setAsked] = useState(false);
  useEffect(() => { if (asked) { const t = setTimeout(() => setAsked(false), 5000); return () => clearTimeout(t); } }, [asked]);
  return <button type="button" className={asked ? "btn sm danger" : className} onClick={() => (asked ? onYes() : setAsked(true))}>{asked ? sure : label}</button>;
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  return { busy, err, run, setErr };
}

// ---------- inviting friends and sending to chats ----------

/** Turn a game or event into a plan with friends. The day, time and place come from the schedule. */
function InviteSheet({ item, owner, onClose, onSend }: { item: PageItem; owner: Owner; onClose: () => void; onSend: () => void }) {
  const router = useRouter();
  const [invite, setInvite] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const { busy, err, run } = useBusy();
  return (
    <Modal title="Invite friends" onClose={onClose}>
      <div className="pi-summary"><b>{owner.name}: {item.title}</b><span className="muted small">{[whenLabel(item), item.venue].filter(Boolean).join(" · ")}</span></div>
      <FriendPicker value={invite} onChange={setInvite} />
      <div><label htmlFor="inv-note">Note (optional)</label><input id="inv-note" placeholder="e.g. Meet at the front doors at 7" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} /></div>
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <button className="btn primary block" disabled={busy} onClick={() => run(async () => {
        const p = await call<{ id: string }>("/api/plans", { pageItemId: item.id, note, invite });
        router.push(`/plan/${p.id}`);
      })}>{busy ? "Making the plan..." : invite.length ? `Invite ${invite.length} ${invite.length === 1 ? "friend" : "friends"}` : "Make a plan and invite later"}</button>
      <button className="btn block" onClick={onSend}>Just send it to a chat</button>
      <p className="muted small" style={{ margin: 0 }}>A plan shows who&apos;s in, and gives you a link for anyone who isn&apos;t on Lively yet.</p>
    </Modal>
  );
}

/** The buttons under a single game, event, product or featured item. */
export function ItemActions({ item, owner, guest, over, isMe, admin, linkLabel }: { item: PageItem; owner: Owner; guest: boolean; over: boolean; isMe: boolean; admin: boolean; linkLabel: string }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<null | "invite" | "send" | "report">(null);
  const [toast, setToast] = useState("");
  const [why, setWhy] = useState("");
  const { busy, err, run } = useBusy();
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2400); };
  const canGo = !!item.date && !over && item.status === "published";
  return (
    <div className="stack">
      <div className="pi-buttons">
        {canGo && <button className="btn primary" onClick={() => (guest ? signUp() : setSheet("invite"))}>Invite friends</button>}
        {item.url && <a className={`btn ${canGo ? "" : "primary"}`} href={item.url} target="_blank" rel="noopener noreferrer nofollow">{linkLabel} ↗︎</a>}
        <button className="btn" onClick={() => (guest ? signUp() : setSheet("send"))}><Icon name="share" size={16} /> Send to a chat</button>
        {canGo && <a className="btn" href={`/api/page-items/${item.id}/calendar`}><Icon name="calendar" size={16} /> Add to calendar</a>}
      </div>
      {isMe && <p className="muted small" style={{ margin: 0 }}><Link className="linkish" href={`/u/${owner.username}/s/${item.sectionId}`}>Edit this on your page</Link></p>}
      {!isMe && !guest && <button className="linkish small muted" style={{ alignSelf: "flex-start" }} onClick={() => setSheet("report")}>Report</button>}
      {admin && <SureButton label={item.status === "hidden" ? "Put it back" : "Take this down"} sure="Yes, do it" onYes={() => run(async () => { await call(`/api/page-items/${item.id}`, { hidden: item.status !== "hidden" }, "PATCH"); router.refresh(); })} />}
      {err && <p className="error">{err}</p>}
      {sheet === "invite" && <InviteSheet item={item} owner={owner} onClose={() => setSheet(null)} onSend={() => setSheet("send")} />}
      {sheet === "send" && <SendTo share={{ kind: "event", id: item.id }} link={itemHref(owner, item.id)} onClose={() => setSheet(null)} onDone={flash} />}
      {sheet === "report" && (
        <Modal title="Report this" onClose={() => setSheet(null)}>
          <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} maxLength={600} placeholder="What's wrong with it?" aria-label="What's wrong with it?" />
          <button className="btn danger" disabled={busy || !why.trim()} onClick={() => run(async () => {
            await call(`/api/users/${owner.username}/report`, { kind: "other", reason: `About "${item.title}" (${itemHref(owner, item.id)}): ${why}` });
            setSheet(null);
            flash("Thanks. Our team will look at it.");
          })}>Send report</button>
        </Modal>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// ---------- the owner's forms ----------

const BLANK = { title: "", detail: "", url: "", priceText: "", date: "", startTime: "", endTime: "", venue: "", side: "", result: "" };

function ItemForm({ section, item, uploads, onClose, onSaved }: { section: PageSection; item?: PageItem; uploads: boolean; onClose: () => void; onSaved: (msg: string) => void }) {
  const info = KIND_INFO[section.kind];
  const [f, setF] = useState(() => (item ? { ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, (item as unknown as Record<string, string>)[k] ?? ""])) } : BLANK));
  const [photo, setPhoto] = useState<{ path?: string | null; url?: string }>({ url: item?.imageUrl });
  const [pct, setPct] = useState<number | null>(null);
  const { busy, err, run, setErr } = useBusy();
  const set = (k: keyof typeof BLANK) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const preview = useRef<string | null>(null);
  useEffect(() => () => { if (preview.current) URL.revokeObjectURL(preview.current); }, []);

  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErr("Pick a photo.");
    setErr("");
    setPct(0);
    try {
      const up = await uploadFile(file, setPct);
      if (preview.current) URL.revokeObjectURL(preview.current);
      preview.current = URL.createObjectURL(file);
      setPhoto({ path: up.path, url: preview.current });
    } catch (e) {
      setErr((e as Error).message);
    }
    setPct(null);
  }
  const save = () => run(async () => {
    const data = { ...f, ...(photo.path !== undefined && { imagePath: photo.path }) };
    if (item) await call(`/api/page-items/${item.id}`, data, "PATCH");
    else await call(`/api/page-sections/${section.id}/items`, data);
    onSaved(item ? "Saved" : "Added");
  });

  return (
    <Modal title={item ? `Edit ${info.one}` : info.add} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div><label htmlFor="pf-title">Name</label><input id="pf-title" required maxLength={100} value={f.title} placeholder={info.titleHint} onChange={set("title")} /></div>
        {info.dated && (
          <>
            <div className="pf-three">
              <div><label htmlFor="pf-date">Date</label><input id="pf-date" type="date" required value={f.date} onChange={set("date")} /></div>
              <div><label htmlFor="pf-start">Starts</label><input id="pf-start" type="time" value={f.startTime} onChange={set("startTime")} /></div>
              <div><label htmlFor="pf-end">Ends</label><input id="pf-end" type="time" value={f.endTime} disabled={!f.startTime} onChange={set("endTime")} /></div>
            </div>
            <div><label htmlFor="pf-venue">Where</label><input id="pf-venue" maxLength={120} value={f.venue} placeholder="e.g. Thompson Arena" onChange={set("venue")} /></div>
          </>
        )}
        {section.kind === "schedule" && (
          <div className="pf-two">
            <div><label htmlFor="pf-side">Home or away</label><select id="pf-side" value={f.side} onChange={set("side")}><option value="">Doesn&apos;t apply</option><option value="home">Home</option><option value="away">Away</option></select></div>
            <div><label htmlFor="pf-result">Result</label><input id="pf-result" maxLength={40} value={f.result} placeholder="After it's played" onChange={set("result")} /></div>
          </div>
        )}
        {section.kind !== "schedule" && <div><label htmlFor="pf-price">Price (optional)</label><input id="pf-price" maxLength={40} value={f.priceText} placeholder="e.g. $25, or Free" onChange={set("priceText")} /></div>}
        <div><label htmlFor="pf-url">{section.kind === "schedule" ? "Ticket link (optional)" : section.kind === "products" ? "Link to buy it (optional)" : "Link (optional)"}</label><input id="pf-url" inputMode="url" maxLength={500} value={f.url} placeholder="yourwebsite.ca/..." onChange={set("url")} /></div>
        <div><label htmlFor="pf-detail">Details (optional)</label><textarea id="pf-detail" rows={3} maxLength={600} value={f.detail} onChange={set("detail")} /></div>
        {uploads && (
          <div className="pf-photo">
            {photo.url && <img src={photo.url} alt="" />}
            <label className="btn sm" style={{ margin: 0 }}>{pct !== null ? `Uploading ${pct}%` : photo.url ? "Change photo" : "Add a photo"}<input type="file" accept="image/*" hidden disabled={pct !== null} onChange={(e) => pick(e.target.files?.[0])} /></label>
            {photo.url && <button type="button" className="btn sm" onClick={() => setPhoto({ path: null })}>Remove photo</button>}
          </div>
        )}
        {uploads && <p className="muted small" style={{ margin: 0 }}>Only use photos you made or have permission to use.</p>}
        {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
        <button className="btn primary block" disabled={busy || pct !== null}>{busy ? "Saving..." : item ? "Save" : "Add"}</button>
      </form>
    </Modal>
  );
}

/** Paste a whole season from a website, email or spreadsheet, check what we read, then add it all. */
function PasteForm({ section, onClose, onSaved }: { section: PageSection; onClose: () => void; onSaved: (msg: string) => void }) {
  const [raw, setRaw] = useState("");
  const { busy, err, run } = useBusy();
  const lines = useMemo(() => parseSchedule(raw, cityToday()), [raw]);
  const good = lines.flatMap((l) => (l.item ? [l.item] : []));
  const bad = lines.length - good.length;
  return (
    <Modal title="Paste a schedule" onClose={onClose}>
      <p className="muted small" style={{ margin: 0 }}>One date per line, copied from your website, an email or a spreadsheet. Include the date, time, who or what, and where.</p>
      <textarea rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Schedule, one date per line" placeholder={"Sat Jan 9, 7:30 pm, vs Rangers, Thompson Arena, home\nFri Jan 15, 8 pm, at Wolves, Budweiser Gardens, away"} />
      {lines.length > 0 && (
        <>
          <b className="small">Check these before you add them</b>
          <div className="paste-list">
            {lines.map((l, n) => l.item ? (
              <div key={n} className="paste-row"><b>{l.item.title}</b><span className="muted small">{[dayLabel(l.item.date) + `, ${l.item.date.slice(0, 4)}`, timeRange(l.item) || "No time", l.item.venue || "No place", l.item.side && (l.item.side === "home" ? "Home" : "Away")].filter(Boolean).join(" · ")}</span></div>
            ) : (
              <div key={n} className="paste-row bad"><b className="ellipsis">{l.line}</b><span className="small">{l.problem}. This line will be skipped unless you fix it above.</span></div>
            ))}
          </div>
        </>
      )}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <button className="btn primary block" disabled={busy || !good.length} onClick={() => run(async () => {
        await call(`/api/page-sections/${section.id}/items`, { items: good });
        onSaved(`Added ${good.length} ${good.length === 1 ? "date" : "dates"}`);
      })}>{busy ? "Adding..." : good.length ? `Add ${good.length} ${good.length === 1 ? "date" : "dates"}${bad ? `, skip ${bad}` : ""}` : "Add"}</button>
    </Modal>
  );
}

/** "Add a section": pick a kind, name it. */
export function AddSection({ username, onClose }: { username: string; onClose: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<SectionKind | null>(null);
  const [title, setTitle] = useState("");
  const { busy, err, run } = useBusy();
  return (
    <Modal title="Add a section" onClose={onClose}>
      <div className="vis-options">
        {SECTION_KINDS.map((k) => (
          <button key={k} className={`vis-option ${kind === k ? "on" : ""}`} aria-pressed={kind === k} onClick={() => { setKind(k); setTitle(KIND_INFO[k].label); }}><b>{KIND_INFO[k].label}</b><span className="muted small">{KIND_INFO[k].hint}</span></button>
        ))}
      </div>
      {kind && <div><label htmlFor="sec-name">Name on your page</label><input id="sec-name" maxLength={30} value={title} onChange={(e) => setTitle(e.target.value)} /></div>}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <button className="btn primary block" disabled={!kind || busy} onClick={() => run(async () => {
        const s = await call<{ id: string }>("/api/page-sections", { kind, title });
        router.push(`/u/${username}?section=${s.id}`);
        router.refresh();
        onClose();
      })}>Add section</button>
    </Modal>
  );
}

// ---------- showing a section ----------

function DateBlock({ date }: { date: string }) {
  const d = new Date(`${date}T12:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-CA", { timeZone: "UTC", ...o });
  return <span className="ev-date"><span>{f({ month: "short" }).replace(".", "")}</span><b>{d.getUTCDate()}</b><i>{f({ weekday: "short" }).replace(".", "")}</i></span>;
}

/** The next game or event, near the top of a business page. */
export function NextUp({ item, owner }: { item: PageItem; owner: Owner }) {
  return (
    <Link href={itemHref(owner, item.id)} className="next-up">
      <DateBlock date={item.date!} />
      <span className="ev-main"><span className="muted small">Next up</span><b className="ellipsis">{item.title}</b><span className="muted small ellipsis">{[timeRange(item), item.venue].filter(Boolean).join(" · ")}</span></span>
      <span className="btn sm">View</span>
    </Link>
  );
}

export default function SectionView({ section, owner, isMe, guest, uploads, first, last, onMessage }: {
  section: PageSection; owner: Owner; isMe: boolean; guest: boolean; uploads: boolean; first: boolean; last: boolean; onMessage: (m: string) => void;
}) {
  const router = useRouter();
  const info = KIND_INFO[section.kind];
  const [sheet, setSheet] = useState<null | "send" | "calendar" | "add" | "paste" | "manage">(null);
  const [edit, setEdit] = useState<PageItem | null>(null);
  const [invite, setInvite] = useState<PageItem | null>(null);
  const [send, setSend] = useState<PageItem | null>(null);
  const [follow, setFollow] = useState({ on: section.following, n: section.followers });
  const [name, setName] = useState(section.title);
  const { busy, err, run } = useBusy();
  const today = cityToday();
  const { upcoming, past } = splitDates(section.items, today);
  const close = () => { setSheet(null); setEdit(null); };
  const saved = (m: string) => { close(); onMessage(m); router.refresh(); };
  const change = (id: string, data: unknown, msg: string) => run(async () => { await call(`/api/page-items/${id}`, data, "PATCH"); saved(msg); });
  const ask = (fn: () => void) => (guest ? signUp() : fn());

  const ownerRow = (i: PageItem, at: number, n: number) => (
    <span className="pi-own">
      <button className="linkish small" onClick={() => setEdit(i)}>Edit</button>
      {info.dated && i.date! >= today && i.status !== "hidden" && (i.status === "cancelled"
        ? <button className="linkish small" onClick={() => change(i.id, { cancelled: false }, "It's back on")}>Put it back on</button>
        : <SureButton className="linkish small" label="Cancel it" sure="Yes, cancel it" onYes={() => change(i.id, { cancelled: true }, "Marked as cancelled")} />)}
      {!info.dated && at > 0 && <button className="linkish small" onClick={() => change(i.id, { move: -1 }, "Moved")}>Move up</button>}
      {!info.dated && at < n - 1 && <button className="linkish small" onClick={() => change(i.id, { move: 1 }, "Moved")}>Move down</button>}
      <SureButton className="linkish small" label="Remove" sure="Yes, remove" onYes={() => run(async () => { await call(`/api/page-items/${i.id}`, undefined, "DELETE"); saved("Removed"); })} />
    </span>
  );
  const row = (i: PageItem, over: boolean) => (
    <li key={i.id} className={`sched-row ${i.status === "cancelled" ? "off" : ""}`}>
      <Link href={itemHref(owner, i.id)} className="sched-main">
        <DateBlock date={i.date!} />
        <span className="ev-main">
          <b>{i.title}</b>
          <span className="muted small">{[timeRange(i), i.venue].filter(Boolean).join(" · ")}</span>
          {(i.side || i.result || i.status !== "published") && (
            <span className="row pi-tags">
              {i.status === "cancelled" && <span className="pi-tag bad">Cancelled</span>}
              {i.status === "hidden" && <span className="pi-tag bad">Taken down</span>}
              {i.result && <span className="pi-tag on">{i.result}</span>}
              {i.side && <span className="pi-tag">{i.side === "home" ? "Home" : "Away"}</span>}
            </span>
          )}
        </span>
      </Link>
      {isMe ? ownerRow(i, 0, 0) : !over && i.status === "published" && (
        <span className="sched-act">
          <button className="btn sm" onClick={() => ask(() => setInvite(i))}>Invite<span className="wide-only"> friends</span></button>
          <button className="icon-btn" aria-label={`Send ${i.title} to a chat`} onClick={() => ask(() => setSend(i))}><Icon name="share" size={18} /></button>
        </span>
      )}
    </li>
  );
  const card = (i: PageItem, at: number, all: PageItem[]) => (
    <div key={i.id} className={`pi-card ${i.status === "cancelled" ? "off" : ""}`}>
      <Link href={itemHref(owner, i.id)}>
        {i.imageUrl ? <img src={i.imageUrl} alt="" loading="lazy" /> : <span className="pi-card-ph">{i.title}</span>}
        <b>{i.title}</b>
        {(i.date || i.priceText) && <span className="muted small">{[i.date && whenLabel(i), i.priceText].filter(Boolean).join(" · ")}</span>}
        {i.status !== "published" && <span className="pi-tag bad">{i.status === "cancelled" ? "Cancelled" : "Taken down"}</span>}
      </Link>
      {isMe && ownerRow(i, at, all.length)}
    </div>
  );

  // A schedule is a list by month; everything else is a grid of cards.
  const list = (items: PageItem[], over = false) => {
    if (section.kind !== "schedule") return <div className="pi-grid">{items.map(card)}</div>;
    const months = [...new Set(items.map((i) => i.date!.slice(0, 7)))];
    return months.map((m) => (
      <div key={m}>
        <h3 className="sched-month">{new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "long", year: "numeric" })}</h3>
        <ul className="sched">{items.filter((i) => i.date!.startsWith(m)).map((i) => row(i, over))}</ul>
      </div>
    ));
  };
  const shown = info.dated ? upcoming : section.items;

  return (
    <section className="psec" aria-label={section.title}>
      <div className="psec-bar">
        {info.dated && !isMe && (
          <button className={`btn sm ${follow.on ? "" : "primary"}`} disabled={busy} aria-pressed={follow.on} onClick={() => ask(() => run(async () => {
            const r = await call<{ following: boolean; followers: number }>(`/api/page-sections/${section.id}/follow`, { follow: !follow.on });
            setFollow({ on: r.following, n: r.followers });
            onMessage(r.following ? "Following. We'll remind you and tell you if a date changes." : "Unfollowed");
          }))}>{follow.on ? "Following" : section.kind === "schedule" ? "Follow schedule" : "Follow events"}</button>
        )}
        {isMe && <button className="btn sm primary" onClick={() => setSheet("add")}>{info.add}</button>}
        {isMe && section.kind === "schedule" && <button className="btn sm" onClick={() => setSheet("paste")}>Paste a schedule</button>}
        <button className="btn sm" onClick={() => ask(() => setSheet("send"))}><Icon name="share" size={14} /> Send to a chat</button>
        {info.dated && <button className="btn sm" onClick={() => setSheet("calendar")}><Icon name="calendar" size={14} /> Calendar</button>}
        {isMe && <button className="btn sm" onClick={() => setSheet("manage")}>Section settings</button>}
      </div>
      {isMe && info.dated && follow.n > 0 && <p className="muted small" style={{ margin: "0 0 8px" }}>{follow.n} {follow.n === 1 ? "person follows" : "people follow"} this. They get a reminder the day before, and hear about changes in the next two weeks.</p>}
      {err && <p className="error">{err}</p>}

      {shown.length > 0 ? list(shown) : (
        <p className="muted center" style={{ padding: "32px 16px" }}>{isMe ? info.hint : info.dated ? "Nothing coming up right now." : "Nothing here yet."}</p>
      )}
      {info.dated && past.length > 0 && <details className="psec-past"><summary>Past ({past.length})</summary>{list(past, true)}</details>}

      {(sheet === "add" || edit) && <ItemForm section={section} item={edit ?? undefined} uploads={uploads} onClose={close} onSaved={saved} />}
      {sheet === "paste" && <PasteForm section={section} onClose={close} onSaved={saved} />}
      {sheet === "send" && <SendTo share={{ kind: "schedule", id: section.id }} link={`/u/${owner.username}/s/${section.id}`} onClose={close} onDone={onMessage} />}
      {send && <SendTo share={{ kind: "event", id: send.id }} link={itemHref(owner, send.id)} onClose={() => setSend(null)} onDone={onMessage} />}
      {invite && <InviteSheet item={invite} owner={owner} onClose={() => setInvite(null)} onSend={() => { setSend(invite); setInvite(null); }} />}
      {sheet === "calendar" && <CalendarSheet sectionId={section.id} onClose={close} />}
      {sheet === "manage" && (
        <Modal title="Section settings" onClose={close}>
          <div><label htmlFor="sec-rename">Name</label><div className="row" style={{ flexWrap: "nowrap" }}><input id="sec-rename" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn primary" disabled={busy || !name.trim() || name.trim() === section.title} onClick={() => run(async () => { await call(`/api/page-sections/${section.id}`, { title: name }, "PATCH"); saved("Saved"); })}>Save</button></div></div>
          {(!first || !last) && (
            <div><label>Order on your page</label><div className="row">
              {!first && <button className="btn sm" disabled={busy} onClick={() => run(async () => { await call(`/api/page-sections/${section.id}`, { move: -1 }, "PATCH"); saved("Moved"); })}>Move earlier</button>}
              {!last && <button className="btn sm" disabled={busy} onClick={() => run(async () => { await call(`/api/page-sections/${section.id}`, { move: 1 }, "PATCH"); saved("Moved"); })}>Move later</button>}
            </div></div>
          )}
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          <SureButton label="Remove this section" sure={section.items.length ? `Yes, remove it and its ${section.items.length} ${section.items.length === 1 ? "item" : "items"}` : "Yes, remove it"} onYes={() => run(async () => {
            await call(`/api/page-sections/${section.id}`, undefined, "DELETE");
            router.push(`/u/${owner.username}`);
            router.refresh();
          })} />
        </Modal>
      )}
    </section>
  );
}

/** Calendars that subscribe pick up changes by themselves; a downloaded copy doesn't. */
function CalendarSheet({ sectionId, onClose }: { sectionId: string; onClose: () => void }) {
  const path = `/api/page-sections/${sectionId}/calendar`;
  const feed = `webcal://${typeof location === "undefined" ? "" : location.host}${path}`;
  return (
    <Modal title="Add to your calendar" onClose={onClose}>
      <a className="btn primary block" href={feed}>iPhone, iPad or Mac</a>
      <a className="btn block" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}`} target="_blank" rel="noopener noreferrer">Google Calendar</a>
      <a className="btn block" href={path} download="schedule.ics">Download a copy</a>
      <p className="muted small" style={{ margin: 0 }}>The first two keep themselves up to date when dates change, though it can take a day. A downloaded copy stays as it is today.</p>
    </Modal>
  );
}
