"use client";
import { copyText } from "@/lib/share";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { CREATOR_PROGRAMS, MAX_LINKS, type EarningIds } from "@/lib/creatorEarn";
import type { ProfileLink } from "@/lib/types";

/** Studio: the creator's public page link, their link in bio, and their own referral IDs. */
export default function CreatorLinks({ username, initialLinks, initialIds, clicks, isCreator }: {
  username: string; initialLinks: ProfileLink[]; initialIds: EarningIds; clicks: number[]; isCreator: boolean;
}) {
  const [links, setLinks] = useState<ProfileLink[]>(initialLinks.length ? initialLinks : [{ label: "", url: "" }]);
  const [ids, setIds] = useState<EarningIds>(initialIds);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const pageUrl = `${origin}/u/${username}`;

  async function save() {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const out = await call<{ links: ProfileLink[]; earningIds: EarningIds }>("/api/me/creator-links", { links: links.filter((l) => l.url.trim() || l.label.trim()), earningIds: isCreator ? ids : {} }, "PATCH");
      setLinks(out.links.length ? out.links : [{ label: "", url: "" }]);
      setIds(out.earningIds);
      setMsg("Saved");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const setLink = (i: number, k: keyof ProfileLink) => (e: React.ChangeEvent<HTMLInputElement>) => setLinks(links.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= links.length) return;
    const next = [...links];
    [next[i], next[j]] = [next[j], next[i]];
    setLinks(next);
  };

  return (
    <>
      <div className="panel stack">
        <h2>Your page</h2>
        <p className="muted small" style={{ margin: 0 }}>Put this link in your Instagram or TikTok bio. Anyone can open it, signed in or not: your links, the spots you've posted and your posts.</p>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input readOnly value={pageUrl} onFocus={(e) => e.target.select()} style={{ flex: 1 }} />
          <button className="btn sm" onClick={async () => setMsg((await copyText(pageUrl)) ? "Link copied" : "Your browser didn't allow copying. Hold the link to copy it.")}>Copy</button>
          <a className="btn sm" href={`/u/${username}`}>View</a>
        </div>
      </div>

      <div className="panel stack">
        <h2>Link in bio</h2>
        <p className="muted small" style={{ margin: 0 }}>Up to {MAX_LINKS} links, shown as buttons on your page: your Instagram, TikTok, YouTube, a guide you sell, a tip jar or a booking link. Taps are counted for you below (never who).</p>
        {links.map((l, i) => (
          <div key={i} className="creator-links-row">
            <input value={l.label} onChange={setLink(i, "label")} placeholder="Label, e.g. My TikTok" maxLength={40} />
            <input value={l.url} onChange={setLink(i, "url")} placeholder="https://" inputMode="url" autoCapitalize="none" />
            <span className="row" style={{ flexWrap: "nowrap", gap: 2 }}>
              <span className="muted small" style={{ minWidth: 52, textAlign: "right" }}>{initialLinks[i]?.url === l.url ? `${clicks[i] ?? 0} taps` : ""}</span>
              <button className="icon-btn" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button className="icon-btn" aria-label="Remove" onClick={() => setLinks(links.filter((_, j) => j !== i))}>×</button>
            </span>
          </div>
        ))}
        {links.length < MAX_LINKS && <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setLinks([...links, { label: "", url: "" }])}>Add a link</button>}
        <p className="muted small" style={{ margin: 0 }}>Taps in the last 30 days.</p>
      </div>

      {isCreator && (
        <div className="panel stack">
          <h2>Earn from your links</h2>
          <p className="muted small" style={{ margin: 0 }}>
            Already with Viator, GetYourGuide, Booking.com or Amazon.ca? Paste your ID once. Booking links on your posts and any of
            those links on your page then carry your ID, so the program pays you directly. Lively takes nothing and never puts its own ID on your links.
            Lively shows a short &quot;may earn&quot; note next to those links, as Canada&apos;s advertising rules expect.
          </p>
          {CREATOR_PROGRAMS.map((p) => (
            <div key={p.id} className="field">
              <label>{p.name} <span className="muted small">· {p.hint} <a className="link" href={p.signup} target="_blank" rel="noopener noreferrer">Join</a></span></label>
              <input value={ids[p.id] ?? ""} onChange={(e) => setIds({ ...ids, [p.id]: e.target.value })} placeholder={p.example} autoCapitalize="none" spellCheck={false} />
            </div>
          ))}
        </div>
      )}

      {err && <p className="error">{err}</p>}
      {msg && <p className="small" style={{ color: "var(--good)", margin: 0 }}>{msg}</p>}
      <button className="btn dark" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save links"}</button>
    </>
  );
}
