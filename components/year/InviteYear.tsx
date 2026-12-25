"use client";
// Invite people to a 2027 board: friends, whole group chats, anyone by name, a phone number, or a link.
import { useState } from "react";
import { call } from "@/lib/client";
import { shareLink } from "@/lib/share";
import { forServer, type Invitees } from "@/lib/textInvite";
import type { YearInvited } from "@/lib/yearBoards";
import { listNames, type YearBoard } from "@/lib/yearBoardKinds";
import Icon from "../Icon";
import { TextThem } from "../invite/InviteOutcome";
import WhoPicker, { NOBODY, whoCount, whoLabel } from "../invite/WhoPicker";

export default function InviteYear({ board, onSent, onClose }: { board: YearBoard; onSent: () => void; onClose: () => void }) {
  const [who, setWho] = useState<Invitees>(NOBODY);
  const [done, setDone] = useState<(YearInvited & { phones: string[] }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const url = board.link ? new URL(board.link, window.location.origin).href : null;
  const text = `Get on our board: ${board.name}. Add your goals and things you want to try, and we'll cheer each other on.`;
  async function invite() {
    setBusy(true);
    setErr("");
    try {
      const r = who.people.length + who.groups.length ? await call<YearInvited>(`/api/year-boards/${board.id}`, { action: "invite", ...forServer(who) }) : { invited: [], groups: [], messaged: [], failed: [] };
      setDone({ ...r, phones: who.phones ?? [] });
      setWho(NOBODY);
      onSent();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function byLink() {
    const r = await shareLink(url!, board.name, text);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 2500); }
    if (r === "failed") setErr(`Copy this link: ${url}`);
  }
  const said = done ? [
    done.invited.length && `${listNames(done.invited)} ${done.invited.length === 1 ? "is" : "are"} invited.`,
    done.groups.length && `The board is in ${listNames(done.groups)}.`,
    done.messaged.length && `${listNames(done.messaged)} ${done.messaged.length === 1 ? "has" : "have"} it as a message.`,
  ].filter(Boolean) as string[] : [];
  const link = url && <button type="button" className="btn block" onClick={byLink}><Icon name="share" size={16} /> {copied ? "Link copied" : "Share a link instead"}</button>;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal inv-sheet" role="dialog" aria-modal="true" aria-label="Invite friends" onClick={(e) => e.stopPropagation()}>
        <div className="inv-head">
          <div style={{ minWidth: 0 }}><h2>{done ? (said.length ? "Invites sent" : done.phones.length ? "Ready to text" : "Nobody new to invite") : "Invite friends"}</h2><span className="muted small ellipsis">{board.name}</span></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        {done ? (
          <>
            <div className="inv-done" role="status">
              {said.map((t) => <p key={t}><Icon name="check" size={18} /> <span>{t}</span></p>)}
              {done.failed.map((f) => <p key={f} className="error">{f}</p>)}
            </div>
            {done.phones.length > 0 && url && <TextThem phones={done.phones} plan={{ title: board.name }} url={url} says={`${text} ${url}`} />}
            <div className="inv-two">
              <button type="button" className="btn" onClick={() => setDone(null)}>Invite more</button>
              <button type="button" className="btn primary" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            <WhoPicker value={who} onChange={setWho} exclude={[...board.people, ...board.waiting].map((p) => p.username)} />
            {!url && <p className="muted small" style={{ margin: 0 }}>The invite link is off, so this only reaches friends. The person who made the board can turn it on.</p>}
            <div className="inv-go">
              <button type="button" className="btn primary block" disabled={busy || !whoCount(who) || (!url && !!who.phones?.length)} onClick={invite}>{busy ? "Sending..." : whoCount(who) ? `${who.phones?.length === whoCount(who) ? "Text" : "Invite"} ${whoLabel(who)}` : "Pick who to invite"}</button>
              {link}
            </div>
          </>
        )}
        {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
    </div>
  );
}
